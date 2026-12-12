/**
 * 简单 AI：枚举本回合可行的出牌序列，按「伤害 / 治疗 / 护甲 / 连锁 / 留牌」评分
 * 同一个评分器也可用于测试时的玩家自动出牌
 */

const MAX_DEPTH = 4;
const MAX_NODES = 14000;

export function chooseTurn(battle, side = 'ai') {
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
      return state.winner === side ? 1e9 : -1e9;
    }

    const foeHpLost = startFoeHp - foe.hp;
    const selfHpGain = self.hp - startSelfHp;
    const selfBlockGain = Math.max(0, self.block - startSelfBlock);
    const foeBlockLost = Math.max(0, startFoeBlock - foe.block);
    const lowHp = self.hp <= 16;

    let score = 0;
    score += foeHpLost * 12;
    score += foeBlockLost * 4;
    score += Math.max(0, selfHpGain) * (lowHp ? 10 : 5);
    score += selfBlockGain * (lowHp ? 10 : 5.5);
    score += state.chain.count * 22;
    score += state.chain.count >= 2 ? 14 : 0;
    score += (foe.burn ? foe.burn.damage * 1.5 : 0);
    score += self.infusion ? 5 : 0;
    score += state.handPower(side) * 5.5;
    score -= moves.length * 0.4;
    return score;
  };

  const dfs = (state, moves, depth) => {
    if (nodes > MAX_NODES) return;

    const score = evaluate(state, moves);
    if (
      score > best.score + 1e-9 ||
      (Math.abs(score - best.score) <= 1e-9 && moves.length < best.moves.length)
    ) {
      best = { score, moves: moves.slice() };
    }

    if (state.over || depth >= MAX_DEPTH) return;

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

  // 兜底：只要还有能打的牌，就不要空过（留牌策略只在多张牌之间取舍）
  if (!best.moves.length) {
    const me = root.players[side];
    const affordable = me.hand
      .filter((card) => me.ap >= card.cost)
      .sort((a, b) => root.cardPower(b) - root.cardPower(a));
    if (affordable.length) best.moves = [affordable[0].uid];
  }

  return best.moves;
}

export function planAiTurn(battle) {
  return chooseTurn(battle, 'ai');
}
