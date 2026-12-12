/**
 * 卡牌数据：30 张起手牌组
 * 火 / 水 / 雷 / 土 各 6 张（攻击 / 防御 / 法术 / 元素转化 全覆盖）+ 6 张中性牌
 */

export const ELEMENTS = {
  fire: {
    key: 'fire',
    name: '火',
    title: '烈焰',
    color: '#ff6b3d',
    colorSoft: 'rgba(255, 107, 61, 0.22)',
    colorDeep: '#5a1a10',
    face: 'assets/boardgame/face_fire.png',
  },
  water: {
    key: 'water',
    name: '水',
    title: '潮汐',
    color: '#4da9ff',
    colorSoft: 'rgba(77, 169, 255, 0.22)',
    colorDeep: '#0d2a52',
    face: 'assets/boardgame/face_water.png',
  },
  thunder: {
    key: 'thunder',
    name: '雷',
    title: '雷霆',
    color: '#ffd24a',
    colorSoft: 'rgba(255, 210, 74, 0.22)',
    colorDeep: '#4a3808',
    face: 'assets/boardgame/face_thunder.png',
  },
  earth: {
    key: 'earth',
    name: '土',
    title: '岩土',
    color: '#7cd07a',
    colorSoft: 'rgba(124, 208, 122, 0.22)',
    colorDeep: '#14391a',
    face: 'assets/boardgame/face_earth.png',
  },
  neutral: {
    key: 'neutral',
    name: '无',
    title: '无属',
    color: '#c8ccdf',
    colorSoft: 'rgba(200, 204, 223, 0.16)',
    colorDeep: '#23252f',
    face: null,
  },
};

export const ELEMENT_ORDER = ['fire', 'water', 'thunder', 'earth'];

export const TYPES = {
  attack: { key: 'attack', name: '攻击', icon: 'sword' },
  defense: { key: 'defense', name: '防御', icon: 'shield' },
  spell: { key: 'spell', name: '法术', icon: 'spark' },
  transmute: { key: 'transmute', name: '转化', icon: 'cycle' },
};

/**
 * effect 字段约定：
 *  damage / hits / pierce       伤害、段数、无视护甲
 *  block / heal                护甲、治疗
 *  burn / thorns               { damage, turns } 灼烧、荆棘
 *  draw / ap                   抽牌、行动力
 *  breakBlock                  削减对手护甲
 *  bonusLowHp                  自身生命 ≤15 时的额外伤害
 *  infusion                    下一张牌视为该元素（random 为四元素随机）
 */
export const CARDS = [
  // ── 火 6 张 ────────────────────────────────────────────────
  {
    id: 'fire-blade', name: '焰刃', element: 'fire', type: 'attack', cost: 1,
    desc: '造成 4 点伤害。', effect: { damage: 4 },
    flavor: '刀锋过处，余烬未冷。',
  },
  {
    id: 'fire-burst', name: '炽炎爆裂', element: 'fire', type: 'attack', cost: 2,
    desc: '造成 7 点伤害。', effect: { damage: 7 },
    flavor: '把整片空气点燃。',
  },
  {
    id: 'fire-ward', name: '余烬护盾', element: 'fire', type: 'defense', cost: 1,
    desc: '获得 4 点护甲。', effect: { block: 4 },
    flavor: '灰烬之下仍有火种。',
  },
  {
    id: 'fire-sear', name: '灼烧', element: 'fire', type: 'spell', cost: 1,
    desc: '造成 2 点伤害，附加 2 点灼烧（2 回合）。',
    effect: { damage: 2, burn: { damage: 2, turns: 2 } },
    flavor: '火焰会记住猎物。',
  },
  {
    id: 'fire-spark', name: '火种转化', element: 'fire', type: 'transmute', cost: 1,
    desc: '下一张牌视为火元素，抽 1 张。',
    effect: { infusion: 'fire', draw: 1 },
    flavor: '把一点火，递到下一张牌上。',
  },
  {
    id: 'fire-phoenix', name: '凤凰之焰', element: 'fire', type: 'spell', cost: 2,
    desc: '恢复 4 点生命，抽 1 张。',
    effect: { heal: 4, draw: 1 },
    flavor: '从自己的灰里站起来。',
  },

  // ── 水 6 张 ────────────────────────────────────────────────
  {
    id: 'water-blade', name: '水刃', element: 'water', type: 'attack', cost: 1,
    desc: '造成 2 点伤害，抽 1 张。', effect: { damage: 2, draw: 1 },
    flavor: '水没有固定形状，所以更难挡。',
  },
  {
    id: 'water-tide', name: '潮涌', element: 'water', type: 'attack', cost: 2,
    desc: '造成 6 点伤害，恢复 2 点生命。', effect: { damage: 6, heal: 2 },
    flavor: '潮起时，伤口也被洗净。',
  },
  {
    id: 'water-veil', name: '水幕', element: 'water', type: 'defense', cost: 1,
    desc: '获得 5 点护甲。', effect: { block: 5 },
    flavor: '看似柔软，却能卸掉刀锋。',
  },
  {
    id: 'water-spring', name: '治愈之泉', element: 'water', type: 'spell', cost: 1,
    desc: '恢复 4 点生命。', effect: { heal: 4 },
    flavor: '一口泉水，换一次呼吸。',
  },
  {
    id: 'water-dew', name: '凝露转化', element: 'water', type: 'transmute', cost: 1,
    desc: '下一张牌视为水元素，恢复 2 点生命。',
    effect: { infusion: 'water', heal: 2 },
    flavor: '露水会替下一击选择形状。',
  },
  {
    id: 'water-abyss', name: '深渊回响', element: 'water', type: 'spell', cost: 2,
    desc: '造成 4 点伤害，抽 2 张。', effect: { damage: 4, draw: 2 },
    flavor: '深渊从不只回响一次。',
  },

  // ── 雷 6 张 ────────────────────────────────────────────────
  {
    id: 'thunder-jolt', name: '电击', element: 'thunder', type: 'attack', cost: 1,
    desc: '造成 3 点伤害。', effect: { damage: 3 },
    flavor: '先听见声音，才看见光。',
  },
  {
    id: 'thunder-storm', name: '雷霆万钧', element: 'thunder', type: 'attack', cost: 2,
    desc: '造成 6 点伤害，无视 2 点护甲。',
    effect: { damage: 6, pierce: 2 },
    flavor: '雷不敲门。',
  },
  {
    id: 'thunder-static', name: '静电屏障', element: 'thunder', type: 'defense', cost: 1,
    desc: '获得 4 点护甲。', effect: { block: 4 },
    flavor: '空气都在替它说话。',
  },
  {
    id: 'thunder-chain', name: '连锁闪电', element: 'thunder', type: 'spell', cost: 1,
    desc: '造成 2 点伤害，重复 2 次。', effect: { damage: 2, hits: 2 },
    flavor: '第一道只是开场。',
  },
  {
    id: 'thunder-charge', name: '蓄能转化', element: 'thunder', type: 'transmute', cost: 1,
    desc: '获得 1 点行动力，下一张牌视为雷元素。',
    effect: { ap: 1, infusion: 'thunder' },
    flavor: '把雷先存进下一张牌。',
  },
  {
    id: 'thunder-haste', name: '迅雷', element: 'thunder', type: 'spell', cost: 1,
    desc: '抽 2 张牌。', effect: { draw: 2 },
    flavor: '比思考更快。',
  },

  // ── 土 6 张 ────────────────────────────────────────────────
  {
    id: 'earth-shard', name: '碎石击', element: 'earth', type: 'attack', cost: 1,
    desc: '造成 4 点伤害。', effect: { damage: 4 },
    flavor: '石头不解释。',
  },
  {
    id: 'earth-hammer', name: '大地之锤', element: 'earth', type: 'attack', cost: 2,
    desc: '造成 8 点伤害。', effect: { damage: 8 },
    flavor: '整块大地都是锤柄。',
  },
  {
    id: 'earth-armor', name: '岩甲', element: 'earth', type: 'defense', cost: 1,
    desc: '获得 6 点护甲。', effect: { block: 6 },
    flavor: '山不在乎风。',
  },
  {
    id: 'earth-thorns', name: '荆棘之地', element: 'earth', type: 'spell', cost: 1,
    desc: '造成 2 点伤害，获得 3 点荆棘（2 回合）。',
    effect: { damage: 2, thorns: { damage: 3, turns: 2 } },
    flavor: '踩下去，才知道谁更疼。',
  },
  {
    id: 'earth-soil', name: '沃土转化', element: 'earth', type: 'transmute', cost: 1,
    desc: '下一张牌视为土元素，恢复 2 点生命。',
    effect: { infusion: 'earth', heal: 2 },
    flavor: '让下一击扎根。',
  },
  {
    id: 'earth-quake', name: '地震', element: 'earth', type: 'spell', cost: 2,
    desc: '造成 5 点伤害并摧毁对手护甲。', effect: { damage: 5, breakBlock: 99 },
    flavor: '站得越高，摔得越重。',
  },

  // ── 中性 6 张 ─────────────────────────────────────────────
  {
    id: 'neutral-kit', name: '急救包', element: 'neutral', type: 'spell', cost: 1,
    desc: '恢复 3 点生命，抽 1 张。', effect: { heal: 3, draw: 1 },
    flavor: '先活下来，再谈元素。',
  },
  {
    id: 'neutral-focus', name: '磨砺', element: 'neutral', type: 'spell', cost: 1,
    desc: '抽 2 张牌。', effect: { draw: 2 },
    flavor: '把下一步想清楚。',
  },
  {
    id: 'neutral-wall', name: '铁壁', element: 'neutral', type: 'defense', cost: 1,
    desc: '获得 3 点护甲。', effect: { block: 3 },
    flavor: '不华丽，但可靠。',
  },
  {
    id: 'neutral-dart', name: '飞刃', element: 'neutral', type: 'attack', cost: 1,
    desc: '造成 2 点伤害，抽 1 张。', effect: { damage: 2, draw: 1 },
    flavor: '轻，快，够用。',
  },
  {
    id: 'neutral-harmony', name: '元素调和', element: 'neutral', type: 'transmute', cost: 1,
    desc: '下一张牌视为随机元素，恢复 2 点生命。',
    effect: { infusion: 'random', heal: 2 },
    flavor: '四种力量，听凭当下。',
  },
  {
    id: 'neutral-last', name: '背水一战', element: 'neutral', type: 'spell', cost: 2,
    desc: '造成 3 点伤害；生命 ≤15 时额外造成 3 点。',
    effect: { damage: 3, bonusLowHp: 3 },
    flavor: '退路已经烧掉了。',
  },
];

export const CARD_MAP = new Map(CARDS.map((card) => [card.id, card]));

export function cardById(id) {
  return CARD_MAP.get(id) || null;
}

export function cardPower(card) {
  const fx = card.effect || {};
  let value = 0;
  value += (fx.damage || 0) * (fx.hits || 1);
  value += (fx.bonusLowHp || 0) * 0.5;
  value += (fx.block || 0) * 0.8;
  value += (fx.heal || 0) * 0.9;
  value += (fx.draw || 0) * 2;
  value += (fx.ap || 0) * 3;
  value += (fx.burn ? fx.burn.damage * 0.8 : 0);
  value += (fx.thorns ? fx.thorns.damage * 0.6 : 0);
  value += (fx.infusion ? 2.5 : 0);
  return value;
}

export function effectSummary(card) {
  const fx = card.effect || {};
  const parts = [];
  if (fx.damage) parts.push(`伤害 ${fx.damage}${fx.hits ? `×${fx.hits}` : ''}`);
  if (fx.pierce) parts.push(`穿甲 ${fx.pierce}`);
  if (fx.block) parts.push(`护甲 ${fx.block}`);
  if (fx.heal) parts.push(`治疗 ${fx.heal}`);
  if (fx.draw) parts.push(`抽牌 ${fx.draw}`);
  if (fx.burn) parts.push(`灼烧 ${fx.burn.damage}/${fx.burn.turns}`);
  if (fx.thorns) parts.push(`荆棘 ${fx.thorns.damage}/${fx.thorns.turns}`);
  if (fx.infusion) parts.push(`灌注 ${fx.infusion}`);
  if (fx.ap) parts.push(`行动力 +${fx.ap}`);
  return parts.join(' · ');
}
