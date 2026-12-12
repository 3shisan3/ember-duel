/**
 * 战斗核心：牌堆 / 手牌 / 行动力 / 元素反应 / 连锁 / 状态 / 胜负
 * 纯逻辑，不碰 DOM，便于 AI 克隆推演与自动测试
 */

import { CARDS, ELEMENT_ORDER, cardById } from '../data/cards.js';
import { getReaction, chainMultiplier } from '../data/reactions.js';

export const MAX_HP = 30;
export const HAND_LIMIT = 7;
export const AP_PER_TURN = 3;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, rng) {
  const arr = list.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function makePlayer(side, name, subtitle) {
  return {
    side,
    name,
    subtitle,
    hp: MAX_HP,
    maxHp: MAX_HP,
    block: 0,
    ap: 0,
    burn: null,
    thorns: null,
    infusion: null,
    deck: [],
    hand: [],
    discard: [],
    turnsTaken: 0,
  };
}

function makeDeck(side) {
  return CARDS.map((definition, index) => {
    const card = {
      ...definition,
      effect: {
        ...definition.effect,
        burn: definition.effect.burn ? { ...definition.effect.burn } : undefined,
        thorns: definition.effect.thorns ? { ...definition.effect.thorns } : undefined,
      },
      uid: `${side}:${definition.id}`,
      order: index,
    };
    return card;
  });
}

export class Battle {
  constructor({ seed = Date.now() } = {}) {
    this.seed = seed >>> 0;
    this.rng = mulberry32(this.seed);
    this.players = {
      player: makePlayer('player', '你', '元素决斗者'),
      ai: makePlayer('ai', '烬影', '余烬镜像'),
    };
    this.active = 'player';
    this.turn = 0;
    this.chain = { count: 0, lastElement: null, history: [] };
    this.log = [];
    this.events = [];
    this.over = false;
    this.winner = null;
    this.silent = false;
    this.stats = {
      turns: 0,
      playerDamage: 0,
      aiDamage: 0,
      playerCards: 0,
      aiCards: 0,
      playerReactions: 0,
      aiReactions: 0,
      playerBestChain: 0,
      aiBestChain: 0,
      playerHealing: 0,
    };
  }

  start() {
    this.players.player.deck = shuffle(makeDeck('player'), this.rng);
    this.players.ai.deck = shuffle(makeDeck('ai'), this.rng);
    this.pushLog('对局开始 · 双方 30 点生命', 'system');
    this.pushLog('牌库已洗匀，抽 5 张起手牌', 'system');
    this.draw('player', 5, { opening: true });
    this.draw('ai', 5, { opening: true });
    this.emit('start');
    this.beginTurn('player');
    return this;
  }

  getState() {
    return {
      active: this.active,
      turn: this.turn,
      over: this.over,
      winner: this.winner,
      chain: { ...this.chain, history: this.chain.history.slice() },
      players: {
        player: this.publicPlayer('player'),
        ai: this.publicPlayer('ai'),
      },
      stats: { ...this.stats },
    };
  }

  publicPlayer(side) {
    const p = this.players[side];
    return {
      side: p.side,
      name: p.name,
      hp: p.hp,
      maxHp: p.maxHp,
      block: p.block,
      ap: p.ap,
      burn: p.burn ? { ...p.burn } : null,
      thorns: p.thorns ? { ...p.thorns } : null,
      infusion: p.infusion,
      hand: p.hand.map((card) => ({ ...card })),
      handCount: p.hand.length,
      deckCount: p.deck.length,
      discardCount: p.discard.length,
    };
  }

  other(side) {
    return side === 'player' ? 'ai' : 'player';
  }

  sideName(side) {
    return side === 'player' ? '你' : '烬影';
  }

  pushLog(text, kind = 'info', side = null) {
    if (this.silent) return;
    this.log.push({ text, kind, side, turn: this.turn });
    if (this.log.length > 140) this.log.shift();
  }

  emit(type, payload = {}) {
    if (this.silent) return;
    this.events.push({ type, ...payload });
  }

  drainEvents() {
    const events = this.events;
    this.events = [];
    return events;
  }

  beginTurn(side) {
    if (this.over) return;
    const p = this.players[side];
    const foeSide = this.other(side);

    this.active = side;
    this.turn += 1;
    this.chain = { count: 0, lastElement: null, history: [] };

    if (side === 'player') this.stats.turns += 1;

    // 灼烧：无视护甲的直接伤害
    if (p.burn && p.burn.turns > 0) {
      const damage = p.burn.damage;
      p.hp = Math.max(0, p.hp - damage);
      p.burn.turns -= 1;
      this.pushLog(`${this.sideName(side)} 受到 ${damage} 点灼烧伤害（无视护甲）`, 'burn', side);
      this.emit('damage', { targetSide: side, amount: damage, blocked: 0, source: 'burn' });
      if (p.burn.turns <= 0) p.burn = null;
      if (p.hp <= 0) {
        this.finish(foeSide, '灼烧');
        return;
      }
    }

    p.block = 0;
    if (p.thorns) {
      p.thorns.turns -= 1;
      if (p.thorns.turns <= 0) p.thorns = null;
    }
    p.ap = p.turnsTaken === 0 ? 2 : AP_PER_TURN;
    p.turnsTaken += 1;

    this.pushLog(
      side === 'player' ? `── 第 ${this.stats.turns} 回合 · 你的回合 ──` : '── 烬影的回合 ──',
      'turn',
      side,
    );

    if (p.turnsTaken > 1) this.draw(side, 1);
    this.emit('turn', { side });
  }

  endTurn() {
    if (this.over) return { over: true, active: this.active };
    const next = this.other(this.active);
    this.pushLog(`${this.sideName(this.active)} 结束回合`, 'turn-end', this.active);
    this.beginTurn(next);
    return { over: this.over, active: this.active };
  }

  draw(side, count, { opening = false } = {}) {
    const p = this.players[side];
    let drawn = 0;
    let burned = 0;
    for (let i = 0; i < count; i += 1) {
      if (p.deck.length === 0) {
        if (p.discard.length === 0) break;
        p.deck = shuffle(p.discard, this.rng);
        p.discard = [];
        this.pushLog(`${this.sideName(side)} 的弃牌堆洗回牌库`, 'system', side);
      }
      const card = p.deck.shift();
      if (!card) break;
      if (p.hand.length >= HAND_LIMIT) {
        p.discard.push(card);
        burned += 1;
        continue;
      }
      p.hand.push(card);
      drawn += 1;
    }
    if (drawn > 0) {
      this.pushLog(
        opening
          ? `${this.sideName(side)} 起手 ${drawn} 张牌`
          : `${this.sideName(side)} 抽了 ${drawn} 张牌`,
        'draw',
        side,
      );
      this.emit('draw', { side, count: drawn });
    }
    if (burned > 0) {
      this.pushLog(`${this.sideName(side)} 手牌已满，${burned} 张牌被弃置`, 'system', side);
    }
    return drawn;
  }

  canPlay(side, card) {
    if (this.over || this.active !== side) return false;
    const p = this.players[side];
    return p.ap >= card.cost;
  }

  /**
   * 打出一张牌。返回 { card, reaction, multiplier, effectiveElement, error }
   * reaction 为触发的反应（含本次倍率），用于 UI 展示。
   */
  playCard(side, uid) {
    if (this.over) return { error: 'over' };
    if (this.active !== side) return { error: 'not-turn' };
    const p = this.players[side];
    const foeSide = this.other(side);
    const foe = this.players[foeSide];
    const index = p.hand.findIndex((card) => card.uid === uid);
    if (index < 0) return { error: 'not-in-hand' };
    const card = p.hand[index];
    if (p.ap < card.cost) return { error: 'ap' };

    p.hand.splice(index, 1);
    p.ap -= card.cost;

    // 元素灌注：下一张牌视为指定元素
    let effectiveElement = card.element;
    if (p.infusion) {
      const infusion = p.infusion;
      p.infusion = null;
      effectiveElement = infusion === 'random'
        ? ELEMENT_ORDER[Math.floor(this.rng() * ELEMENT_ORDER.length)]
        : infusion;
      const fromName = card.element === 'neutral' ? '无属性' : `${card.element}`;
      this.pushLog(
        `「${card.name}」被灌注为 ${this.elementName(effectiveElement)} 元素（原 ${fromName}）`,
        'infusion',
        side,
      );
      this.emit('infusion', { side, element: effectiveElement, cardUid: card.uid });
    }

    this.pushLog(`${this.sideName(side)} 打出「${card.name}」`, 'play', side);

    const prevElement = this.chain.lastElement;
    const reaction = getReaction(prevElement, effectiveElement);
    let multiplier = 1;

    if (reaction) {
      this.chain.count += 1;
      multiplier = chainMultiplier(this.chain.count);
      this.chain.history.push({
        name: reaction.name,
        multiplier,
        count: this.chain.count,
      });
      this.stats[side === 'player' ? 'playerBestChain' : 'aiBestChain'] = Math.max(
        this.stats[side === 'player' ? 'playerBestChain' : 'aiBestChain'],
        this.chain.count,
      );
      this.stats[side === 'player' ? 'playerReactions' : 'aiReactions'] += 1;
      this.pushLog(
        `「${card.name}」触发【${reaction.name}】· 连锁 ×${multiplier}`,
        'reaction',
        side,
      );
      this.emit('reaction', {
        name: reaction.name,
        multiplier,
        count: this.chain.count,
        from: prevElement,
        to: effectiveElement,
        side,
      });
      this.applyReaction(side, reaction, multiplier);
      this.pushLog(
        `连锁 ×${multiplier} → ${this.describeReaction(reaction, multiplier)}`,
        'reaction-detail',
        side,
      );
    } else {
      if (this.chain.count > 0) {
        this.pushLog('元素未能接续，连锁中断', 'chain-break', side);
        this.emit('chain-break', { side });
      }
      this.chain.count = 0;
      this.chain.history = [];
    }

    this.chain.lastElement = effectiveElement === 'neutral' ? null : effectiveElement;

    if (!this.over) {
      this.applyCardEffect(side, card, effectiveElement);
    }

    card.playedAt = this.turn;
    p.discard.push(card);
    this.stats[side === 'player' ? 'playerCards' : 'aiCards'] += 1;

    return {
      card,
      reaction: reaction ? { ...reaction, multiplier, count: this.chain.count } : null,
      multiplier,
      effectiveElement,
      chainCount: this.chain.count,
      error: null,
    };
  }

  elementName(element) {
    return {
      fire: '火', water: '水', thunder: '雷', earth: '土', neutral: '无',
    }[element] || element;
  }

  describeReaction(reaction, multiplier) {
    const parts = [];
    if (reaction.damage) parts.push(`${Math.round(reaction.damage * multiplier)} 点反应伤害`);
    if (reaction.heal) parts.push(`恢复 ${Math.round(reaction.heal * multiplier)} 点生命`);
    if (reaction.block) parts.push(`获得 ${Math.round(reaction.block * multiplier)} 点护甲`);
    if (reaction.burn) parts.push(`灼烧 ${reaction.burn.damage}（${reaction.burn.turns} 回合）`);
    if (reaction.clearBlock) parts.push('摧毁护甲');
    if (reaction.breakBlock) parts.push(`削减 ${reaction.breakBlock} 点护甲`);
    if (reaction.selfDamage) parts.push(`自身承受 ${reaction.selfDamage} 点反噬`);
    return parts.join('，');
  }

  applyReaction(side, reaction, multiplier) {
    const foeSide = this.other(side);
    const foe = this.players[foeSide];
    const me = this.players[side];

    if (reaction.damage) {
      const amount = Math.max(1, Math.round(reaction.damage * multiplier));
      this.dealDamage(side, foeSide, amount, {
        pierce: reaction.pierce || 0,
        source: 'reaction',
      });
    }
    if (this.over) return;

    if (reaction.heal) {
      this.heal(side, Math.round(reaction.heal * multiplier));
    }
    if (reaction.block) {
      this.gainBlock(side, Math.round(reaction.block * multiplier));
    }
    if (reaction.burn) {
      this.applyBurn(foeSide, reaction.burn);
    }
    if (reaction.clearBlock) {
      const cleared = foe.block;
      foe.block = 0;
      if (cleared > 0) this.pushLog(`护甲被蒸发（${cleared} 点）`, 'status', foeSide);
    }
    if (reaction.breakBlock) {
      const before = foe.block;
      foe.block = Math.max(0, foe.block - reaction.breakBlock);
      if (before > foe.block) {
        this.pushLog(`护甲被崩解 ${before - foe.block} 点`, 'status', foeSide);
      }
    }
    if (reaction.selfDamage) {
      me.hp = Math.max(0, me.hp - reaction.selfDamage);
      this.pushLog(`${this.sideName(side)} 因过载反噬受到 ${reaction.selfDamage} 点伤害`, 'damage', side);
      this.emit('damage', { targetSide: side, amount: reaction.selfDamage, blocked: 0, source: 'self' });
      if (me.hp <= 0) this.finish(foeSide, '过载反噬');
    }
  }

  applyCardEffect(side, card, effectiveElement) {
    const fx = card.effect || {};
    const foeSide = this.other(side);
    const me = this.players[side];

    if (fx.breakBlock) {
      const before = this.players[foeSide].block;
      this.players[foeSide].block = Math.max(0, before - fx.breakBlock);
      if (before > this.players[foeSide].block) {
        this.pushLog(`「${card.name}」摧毁了 ${before - this.players[foeSide].block} 点护甲`, 'status', side);
      }
    }

    if (fx.damage) {
      const hits = fx.hits || 1;
      for (let i = 0; i < hits; i += 1) {
        if (this.over) return;
        this.dealDamage(side, foeSide, fx.damage, {
          pierce: fx.pierce || 0,
          source: 'card',
          cardName: card.name,
          hit: i + 1,
          totalHits: hits,
        });
      }
    }
    if (this.over) return;

    if (fx.bonusLowHp && me.hp <= 15) {
      this.pushLog(`背水一战生效，追加 ${fx.bonusLowHp} 点伤害`, 'damage', side);
      this.dealDamage(side, foeSide, fx.bonusLowHp, {
        pierce: 0, source: 'card', cardName: card.name,
      });
    }
    if (this.over) return;

    if (fx.heal) this.heal(side, fx.heal);
    if (fx.block) this.gainBlock(side, fx.block);
    if (fx.burn) this.applyBurn(foeSide, fx.burn);
    if (fx.thorns) this.applyThorns(side, fx.thorns);
    if (fx.ap) {
      me.ap += fx.ap;
      this.pushLog(`「${card.name}」为你补充 ${fx.ap} 点行动力`, 'status', side);
      this.emit('ap', { side, amount: fx.ap });
    }
    if (fx.infusion) {
      me.infusion = fx.infusion;
      const label = fx.infusion === 'random' ? '随机元素' : `${this.elementName(fx.infusion)}元素`;
      this.pushLog(`灌注：下一张牌视为${label}`, 'infusion', side);
      this.emit('infusion-pending', { side, element: fx.infusion });
    }
    if (fx.draw) this.draw(side, fx.draw);

    this.emit('card-effect', { side, cardUid: card.uid, element: effectiveElement });
  }

  dealDamage(attackerSide, targetSide, amount, opts = {}) {
    if (this.over || amount <= 0) return;
    const target = this.players[targetSide];
    const attacker = this.players[attackerSide];
    const pierce = opts.pierce || 0;
    const blockable = Math.max(0, amount - pierce);
    const blocked = Math.min(target.block, blockable);
    target.block -= blocked;
    const hpLoss = amount - blocked;
    target.hp = Math.max(0, target.hp - hpLoss);

    if (attackerSide === 'player') this.stats.playerDamage += hpLoss;
    else this.stats.aiDamage += hpLoss;

    const suffix = blocked > 0 ? `（护甲吸收 ${blocked}）` : '';
    const source = opts.source === 'reaction' ? '反应' : opts.source === 'self' ? '反噬' : '攻击';
    this.pushLog(
      `${this.sideName(targetSide)} 受到 ${hpLoss} 点${source}伤害${suffix}`,
      'damage',
      targetSide,
    );
    this.emit('damage', {
      targetSide,
      attackerSide,
      amount: hpLoss,
      raw: amount,
      blocked,
      source: opts.source || 'card',
    });

    if (target.hp <= 0) {
      this.finish(attackerSide, opts.source === 'reaction' ? '元素反应' : '伤害');
      return;
    }

    // 荆棘：仅反击卡牌攻击
    if (opts.source === 'card' && target.thorns && target.thorns.turns > 0) {
      const reflect = target.thorns.damage;
      attacker.hp = Math.max(0, attacker.hp - reflect);
      this.pushLog(`${this.sideName(attackerSide)} 被荆棘反弹 ${reflect} 点伤害`, 'damage', attackerSide);
      this.emit('damage', { targetSide: attackerSide, amount: reflect, blocked: 0, source: 'thorns' });
      if (attacker.hp <= 0) {
        this.finish(targetSide, '荆棘反弹');
      }
    }
  }

  heal(side, amount) {
    if (this.over || amount <= 0) return;
    const p = this.players[side];
    const before = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + amount);
    const gained = p.hp - before;
    if (gained > 0) {
      if (side === 'player') this.stats.playerHealing += gained;
      this.pushLog(`${this.sideName(side)} 恢复 ${gained} 点生命`, 'heal', side);
      this.emit('heal', { side, amount: gained });
    }
  }

  gainBlock(side, amount) {
    if (this.over || amount <= 0) return;
    const p = this.players[side];
    p.block += amount;
    this.pushLog(`${this.sideName(side)} 获得 ${amount} 点护甲`, 'block', side);
    this.emit('block', { side, amount });
  }

  applyBurn(side, burn) {
    const p = this.players[side];
    if (!p.burn) {
      p.burn = { damage: burn.damage, turns: burn.turns };
    } else {
      p.burn.damage = Math.max(p.burn.damage, burn.damage);
      p.burn.turns = Math.max(p.burn.turns, burn.turns);
    }
    this.pushLog(`${this.sideName(side)} 被点燃：灼烧 ${p.burn.damage}（${p.burn.turns} 回合）`, 'status', side);
    this.emit('status', { side, status: 'burn', value: p.burn });
  }

  applyThorns(side, thorns) {
    const p = this.players[side];
    if (!p.thorns) {
      p.thorns = { damage: thorns.damage, turns: thorns.turns };
    } else {
      p.thorns.damage = Math.max(p.thorns.damage, thorns.damage);
      p.thorns.turns = Math.max(p.thorns.turns, thorns.turns);
    }
    this.pushLog(`${this.sideName(side)} 获得荆棘 ${p.thorns.damage}（${p.thorns.turns} 回合）`, 'status', side);
    this.emit('status', { side, status: 'thorns', value: p.thorns });
  }

  finish(winner, reason = '') {
    if (this.over) return;
    this.over = true;
    this.winner = winner;
    this.pushLog(
      winner === 'player'
        ? `烬影生命归零 · 你赢了${reason ? `（${reason}）` : ''}`
        : `你倒下了 · 烬影获胜${reason ? `（${reason}）` : ''}`,
      'result',
      winner,
    );
    this.emit('finish', { winner, reason });
  }

  /** AI 推演用：深拷贝，且不污染主对局随机数与日志 */
  clone() {
    const copy = Object.create(Battle.prototype);
    copy.seed = this.seed;
    copy.rng = mulberry32((this.seed ^ 0xc2b2ae35) >>> 0);
    copy.players = JSON.parse(JSON.stringify(this.players));
    copy.active = this.active;
    copy.turn = this.turn;
    copy.chain = {
      count: this.chain.count,
      lastElement: this.chain.lastElement,
      history: this.chain.history.slice(),
    };
    copy.log = [];
    copy.events = [];
    copy.over = this.over;
    copy.winner = this.winner;
    copy.silent = true;
    copy.stats = { ...this.stats };
    return copy;
  }

  handPower(side) {
    const p = this.players[side];
    return p.hand.reduce((sum, card) => {
      const fx = card.effect || {};
      let value = 0;
      value += ((fx.damage || 0) * (fx.hits || 1)) * 1.0;
      value += (fx.block || 0) * 0.8;
      value += (fx.heal || 0) * 0.9;
      value += (fx.draw || 0) * 2.0;
      value += (fx.ap || 0) * 3.0;
      value += (fx.infusion ? 2.5 : 0);
      value += (fx.burn ? fx.burn.damage * 0.8 : 0);
      value += (fx.thorns ? fx.thorns.damage * 0.6 : 0);
      return sum + value;
    }, 0);
  }

  cardPower(card) {
    const fx = card.effect || {};
    let value = 0;
    value += ((fx.damage || 0) * (fx.hits || 1)) * 1.0;
    value += (fx.block || 0) * 0.8;
    value += (fx.heal || 0) * 0.9;
    value += (fx.draw || 0) * 2.0;
    value += (fx.ap || 0) * 3.0;
    value += (fx.infusion ? 2.5 : 0);
    value += (fx.burn ? fx.burn.damage * 0.8 : 0);
    value += (fx.thorns ? fx.thorns.damage * 0.6 : 0);
    return value;
  }
}
