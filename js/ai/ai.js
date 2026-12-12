/**
 * AI 三档难度
 * 新手：只看眼前收益，带随机噪声，会浪费元素反应与行动力
 * 熟练：枚举本回合序列，围绕连锁倍率与场面收益评分
 * 精算：更深搜索 + 斩杀线 + 敌方下回合爆发评估 + 留牌
 *
 * 同一个评分器也可用于测试时的玩家自动出牌
 */

export const DIFFICULTIES = {
  novice: {
    key: 'novice',
    name: '新手',
    tag: 'NOVICE',
    desc: '出牌随意，会浪费反应',
  },
  skilled: {
    key: 'skilled',
    name: '熟练',
    tag: 'SKILLED',
    desc: '会凑元素连锁，优先高倍率',
  },
  master: {
    key: 'master',
    name: '精算',
    tag: 'MASTER',
    desc: '算血量斩杀，留牌反制',
  },
};

export const DIFFICULTY_ORDER = ['novice', 'skilled', 'master'];
export const DEFAULT_DIFFICULTY = 'skilled';

const PROFILES = {
  skilled: {
    depth: 2,
    nodeBudget: 9000,
    damage: 12,
    block: 5.5,
    heal: 5,
    chainUnit: 30,
    chainBonus: 14,
    burn: 1.5,
    hand: 4,
    handFloor: 0,
    hp: 0,
    threat: 0,
  },
  master: {
    depth: 5,
    nodeBudget: 40000,
    damage: 12,
    block: 6,
    heal: 6,
    chainUnit: 34,
    chainBonus: 18,
    burn: 3,
    hand: 4.5,
    handFloor: 1,
    hp: 0.9,
    threat: 0.35,
  },
};

export function normalizeDifficulty(value) {
  return DIFFICULTIES[value] ? value : DEFAULT_DIFFICULTY;
}

function makeRng(seed) {
  let a = seed >>> 0 || 1;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 新手只看单张牌的即时收益，不看连锁与留牌 */
function immediateValue(card) {
  const fx = card.effect || {};
  return (
    (fx.damage || 0) * (fx.hits || 1) * 1.0 +
    (fx.bonusLowHp || 0) * 0.4 +
    (fx.block || 0) * 0.5 +
    (fx.heal || 0) * 0.6 +
    (fx.draw || 0) * 1.2 +
    (fx.ap || 0) * 1.8 +
    (fx.burn ? fx.burn.damage * 0.9 : 0) +
    (fx.thorns ? fx.thorns.damage * 0.4 : 0) +
    (fx.infusion ? 1.0 : 0)
  );
}

function novicePlan(battle, side, rng) {
  const sim = battle.clone();
  const plan = [];
  // 新手一回合常常只打 1 张，偶尔 2 张
  const maxCards = rng() < 0.45 ? 1 : 2;

  for (let i = 0; i < maxCards; i += 1) {
    const me = sim.players[side];
    if (sim.over) break;
    const affordable = me.hand.filter((card) => me.ap >= card.cost);
    if (!affordable.length) break;

    let pick = null;
    if (rng() < 0.32) {
      // 乱打：完全随机
      pick = affordable[Math.floor(rng() * affordable.length)];
    } else {
      let best = -Infinity;
      for (const card of affordable) {
        const value = immediateValue(card) + rng() * 4;
        if (value > best) {
          best = value;
          pick = card;
        }
      }
    }
    if (!pick) break;
    const result = sim.playCard(side, pick.uid);
    if (result.error) break;
    plan.push(pick.uid);
  }

  return plan;
}

/** 敌方下回合两张大牌的大致爆发 */
function estimateThreat(state, foeSide) {
  const foe = state.players[foeSide];
  const powers = foe.hand
    .map((card) => state.cardPower(card))
    .sort((a, b) => b - a);
  const top = powers.slice(0, 2).reduce((sum, value) => sum + value, 0);
  const chainThreat = state.chain.count >= 1 ? 3 : 0;
  return top * 0.85 + chainThreat;
}

export function chooseTurn(battle, side = 'ai', options = {}) {
  const difficulty = normalizeDifficulty(options.difficulty);
  if (difficulty === 'novice') {
    const seed = (battle.seed ^ (battle.turn * 0x9e3779b1) ^ (side === 'ai' ? 0x51ed : 0x2f14)) >>> 0;
    return novicePlan(battle, side, makeRng(seed));
  }

  const profile = PROFILES[difficulty];
  const foeSide = side === 'ai' ? 'player' : 'ai';
  const root = battle.clone();
  const actor = root.players[side];
  const startFoeHp = root.players[foeSide].hp;
  const startFoeBlock = root.players[foeSide].block;
  const startSelfHp = actor.hp;
  const startSelfBlock = actor.block;

  let best = { score: -Infinity, moves: [] };
  let nodes = 0;

  const evaluate = (state, moves) => {
    const self = state.players[side];
    const foe = state.players[foeSide];

    if (state.over) {
      return state.winner === side ? 1e9 - moves.length : -1e9;
    }

    const foeHpLost = startFoeHp - foe.hp;
    const selfHpGain = self.hp - startSelfHp;
    const selfBlockGain = Math.max(0, self.block - startSelfBlock);
    const foeBlockLost = Math.max(0, startFoeBlock - foe.block);
    const lowHp = self.hp <= 16;

    let score = 0;
    score += foeHpLost * profile.damage;
    score += foeBlockLost * 4;
    score += Math.max(0, selfHpGain) * (lowHp ? profile.heal * 1.6 : profile.heal);
    score += selfBlockGain * (lowHp ? profile.block * 1.5 : profile.block);
    score += state.chain.count * profile.chainUnit;
    score += state.chain.count >= 2 ? profile.chainBonus : 0;
    score += foe.burn ? foe.burn.damage * profile.burn : 0;
    score += self.infusion ? 5 : 0;
    score += state.handPower(side) * profile.hand;

    if (profile.handFloor) {
      score -= Math.max(0, profile.handFloor - self.hand.length) * 18;
    }
    if (profile.hp) {
      score += (self.hp + self.block) * profile.hp;
      const margin = self.hp + self.block - estimateThreat(state, foeSide);
      if (margin < 6) score -= (6 - margin) * 9 * profile.threat;
    }

    score -= moves.length * 0.4;
    return score;
  };

  const dfs = (state, moves, depth) => {
    if (nodes > profile.nodeBudget) return;

    const score = evaluate(state, moves);
    if (
      score > best.score + 1e-9 ||
      (Math.abs(score - best.score) <= 1e-9 && moves.length < best.moves.length)
    ) {
      best = { score, moves: moves.slice() };
    }

    if (state.over || depth >= profile.depth) return;

    const me = state.players[side];
    const hand = me.hand;
    for (const card of hand) {
      if (state.over) break;
      if (me.ap < card.cost) continue;
      const next = state.clone();
      const result = next.playCard(side, card.uid);
      if (result.error) continue;
      nodes += 1;
      dfs(next, [...moves, card.uid], depth + 1);
    }
  };

  dfs(root, [], 0);

  // 兜底：只要还有能打的牌，就不要空过（留牌只体现在牌与牌之间的取舍）
  if (!best.moves.length) {
    const me = root.players[side];
    const affordable = me.hand
      .filter((card) => me.ap >= card.cost)
      .sort((a, b) => root.cardPower(b) - root.cardPower(a));
    if (affordable.length) best.moves = [affordable[0].uid];
  }

  return best.moves;
}

export function planAiTurn(battle, difficulty = DEFAULT_DIFFICULTY) {
  return chooseTurn(battle, 'ai', { difficulty });
}
