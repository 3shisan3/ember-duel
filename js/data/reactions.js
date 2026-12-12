/**
 * 元素反应链：带方向的「上一元素 → 当前元素」
 * 同回合内连续反应会叠加连锁倍率：第 1 次 ×1.5 / 第 2 次 ×2 / 第 3 次起 ×3
 */

import { ELEMENTS } from './cards.js';

export const REACTIONS = [
  {
    from: 'fire', to: 'thunder', name: '爆燃', tag: '爆发',
    desc: '烈焰引雷，追加伤害。', damage: 3,
  },
  {
    from: 'water', to: 'thunder', name: '传导', tag: '穿透',
    desc: '水导电弧，追加伤害并无视护甲。', damage: 2, pierce: 99,
  },
  {
    from: 'earth', to: 'fire', name: '熔岩', tag: '持续',
    desc: '岩浆喷发，追加伤害并附加灼烧。', damage: 3, burn: { damage: 2, turns: 2 },
  },
  {
    from: 'water', to: 'fire', name: '蒸发', tag: '破甲',
    desc: '蒸汽爆裂，追加伤害并摧毁护甲。', damage: 3, clearBlock: true,
  },
  {
    from: 'earth', to: 'thunder', name: '崩解', tag: '破甲',
    desc: '雷击裂隙，追加伤害并削减护甲。', damage: 2, breakBlock: 3,
  },
  {
    from: 'fire', to: 'fire', name: '助燃', tag: '同调',
    desc: '火焰叠加，追加伤害。', damage: 2,
  },
  {
    from: 'water', to: 'water', name: '浸润', tag: '同调',
    desc: '水流回环，恢复生命。', heal: 2,
  },
  {
    from: 'thunder', to: 'thunder', name: '过载', tag: '同调',
    desc: '雷能反噬，重创对手并自损 1 点。', damage: 4, selfDamage: 1,
  },
  {
    from: 'earth', to: 'earth', name: '坚壁', tag: '同调',
    desc: '大地共鸣，获得护甲。', block: 2,
  },
];

export const REACTION_MAP = new Map(
  REACTIONS.map((reaction) => [`${reaction.from}>${reaction.to}`, reaction]),
);

export function getReaction(prevElement, nextElement) {
  if (!prevElement || !nextElement) return null;
  if (prevElement === 'neutral' || nextElement === 'neutral') return null;
  return REACTION_MAP.get(`${prevElement}>${nextElement}`) || null;
}

const MULTIPLIERS = [1, 1.5, 2, 3];

export function chainMultiplier(count) {
  if (!count || count < 1) return 1;
  return MULTIPLIERS[Math.min(count, 3)];
}

export function nextMultiplier(count) {
  return chainMultiplier(count + 1);
}

export function reactionCell(from, to) {
  if (!from || !to) return null;
  if (from === 'neutral' || to === 'neutral') return null;
  return REACTION_MAP.get(`${from}>${to}`) || null;
}

export function reactionLabel(reaction) {
  if (!reaction) return '';
  const from = ELEMENTS[reaction.from];
  const to = ELEMENTS[reaction.to];
  return `${from.name} → ${to.name}`;
}

/** 规则页矩阵用：4×4，行 = 上一元素，列 = 下一元素 */
export const REACTION_MATRIX = [
  ['fire', 'water', 'thunder', 'earth'].map((from) =>
    ['fire', 'water', 'thunder', 'earth'].map((to) => {
      const reaction = reactionCell(from, to);
      return { from, to, reaction };
    })),
];

export const CHAIN_STEPS = [
  { index: 1, multiplier: 1.5, label: '第一反应' },
  { index: 2, multiplier: 2, label: '第二反应' },
  { index: 3, multiplier: 3, label: '第三反应起' },
];
