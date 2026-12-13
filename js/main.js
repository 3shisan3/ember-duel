import { Battle, MAX_HP } from './core/battle.js';
import { ELEMENTS, ELEMENT_ORDER, TYPES } from './data/cards.js';
import { getReaction, chainMultiplier, nextMultiplier, reactionCell } from './data/reactions.js';
import { DIFFICULTIES, DEFAULT_DIFFICULTY, chooseTurn } from './ai/ai.js';
import { elementEmblem, typeIcon } from './render/emblems.js';
import { fx } from './render/fx.js';
import { audio } from './audio.js';
import {
  loadRecords,
  recordBattle,
  loadDifficulty,
  saveDifficulty,
  guideSeen,
  markGuideSeen,
} from './core/storage.js';

const APP_VERSION = '1.0.0';

const $ = (selector) => document.querySelector(selector);

const dom = {};
let battle = null;
let busy = false;
let sessionToken = 0;
let resultShown = false;
let finishTimer = 0;
let toastTimer = 0;
let playedTimer = 0;
let rulesFrom = 'start';
let difficulty = DEFAULT_DIFFICULTY;
let paused = false;
let pauseWaiters = [];
let lastHitAt = 0;

const screenEls = {};

function cacheDom() {
  const ids = [
    'screen-start', 'screen-rules', 'screen-battle', 'screen-result',
    'btn-start', 'btn-rules', 'btn-rules-close', 'btn-rules-back', 'btn-rules-play',
    'btn-again', 'btn-home', 'btn-end', 'btn-quit', 'btn-sound', 'btn-sound-start',
    'btn-pause', 'btn-resume', 'btn-pause-rules', 'btn-pause-quit', 'btn-pause-sound',
    'pause-overlay', 'pause-stats', 'guide-overlay', 'btn-guide-skip', 'btn-guide-ok',
    'diff-picker', 'ai-diff', 'start-record', 'rules-matrix',
    'panel-ai', 'panel-player', 'ai-hp', 'player-hp', 'ai-hpbar', 'player-hpbar',
    'ai-hand', 'ai-deck', 'player-hand', 'ai-status', 'player-status', 'turn-count',
    'ap-list', 'ap-count', 'deck-count', 'discard-count',
    'chain-widget', 'chain-mult', 'chain-next', 'last-element', 'chain-track',
    'battle-log', 'turn-banner', 'reaction-banner', 'played-card', 'hand', 'hand-track', 'hand-hint',
    'arena', 'toast', 'result-title', 'result-kicker', 'result-sub',
    'result-icon', 'result-glow', 'result-stats', 'result-record', 'result-panel',
  ];
  ids.forEach((id) => {
    dom[id] = document.getElementById(id);
  });
  screenEls.start = $('#screen-start');
  screenEls.rules = $('#screen-rules');
  screenEls.battle = $('#screen-battle');
  screenEls.result = $('#screen-result');
}

/* ── 启动 ───────────────────────────────────────────────── */

function init() {
  cacheDom();
  const versionEl = document.getElementById('app-version');
  if (versionEl) versionEl.textContent = `v${APP_VERSION} · 原生 ES Modules`;
  difficulty = resolveDifficulty(loadDifficulty(DEFAULT_DIFFICULTY));
  renderRulesMatrix();
  bindEvents();
  updateSoundLabels();
  updateDifficultyUI();
  renderStartRecord();
  showScreen('start');

  fx.init(document.getElementById('fx'));
  fx.setTheme('start');

  document.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  document.addEventListener('keydown', onKeydown);
  document.addEventListener('visibilitychange', onVisibilityChange);

  exposeDebugApi();
}

function bindEvents() {
  dom['btn-start'].addEventListener('click', () => {
    audio.unlock();
    audio.play('confirm', { volume: 0.45 });
    startBattle();
  });

  dom['btn-rules'].addEventListener('click', () => {
    audio.play('click');
    openRules('start');
  });

  dom['btn-rules-close'].addEventListener('click', closeRules);
  dom['btn-rules-back'].addEventListener('click', closeRules);
  dom['btn-rules-play'].addEventListener('click', () => {
    audio.play('confirm', { volume: 0.45 });
    startBattle();
  });

  dom['btn-again'].addEventListener('click', () => {
    audio.play('confirm', { volume: 0.45 });
    startBattle();
  });

  dom['btn-home'].addEventListener('click', () => {
    audio.play('click');
    goHome();
  });

  dom['btn-end'].addEventListener('click', () => {
    onEndTurn();
  });

  dom['btn-quit'].addEventListener('click', () => {
    if (!battle || battle.over) {
      goHome();
      return;
    }
    if (window.confirm('退出当前对局？本局进度不会保存。')) goHome();
  });

  ['btn-sound', 'btn-sound-start'].forEach((id) => {
    dom[id].addEventListener('click', () => {
      const enabled = audio.toggle();
      updateSoundLabels();
      showToast(enabled ? '音效已开启' : '音效已关闭');
    });
  });

  dom.hand.addEventListener('click', (event) => {
    const cardEl = event.target.closest('.card');
    if (!cardEl) return;
    onCardPlay(cardEl.dataset.uid);
  });

  dom['diff-picker'].addEventListener('click', (event) => {
    const btn = event.target.closest('.diff-btn');
    if (!btn) return;
    setDifficulty(btn.dataset.diff, { feedback: true });
  });

  dom['btn-pause'].addEventListener('click', () => togglePause());

  dom['btn-resume'].addEventListener('click', () => {
    togglePause(false);
  });

  dom['btn-pause-rules'].addEventListener('click', () => {
    audio.play('click');
    openRules('battle');
  });

  dom['btn-pause-quit'].addEventListener('click', () => {
    if (window.confirm('放弃当前对局并返回标题？')) goHome();
  });

  dom['btn-guide-skip'].addEventListener('click', () => dismissGuide());
  dom['btn-guide-ok'].addEventListener('click', () => dismissGuide());
}

function showScreen(name) {
  Object.entries(screenEls).forEach(([key, el]) => {
    el.hidden = key !== name;
  });
  document.body.dataset.screen = name;
  if (name === 'start') fx.setTheme('start');
  if (name === 'battle') {
    fx.setTheme('battle');
    dom['pause-overlay'].hidden = !paused;
  } else {
    dom['pause-overlay'].hidden = true;
  }
  if (name === 'rules') fx.setTheme('rules');
}

function bestChainLabel(count) {
  return count > 0 ? `×${chainMultiplier(count).toFixed(1)}` : '×0';
}

function fastestWinLabel(records) {
  return records.fastestWin > 0 ? `${records.fastestWin} 回合` : '—';
}

function recordText(records, { withDifficulty = false } = {}) {
  const lines = [];
  lines.push(
    `${withDifficulty ? `${DIFFICULTIES[difficulty].name}难度 · ` : ''}战绩 ${records.wins} 胜 ${records.losses} 负 · ${records.games} 局`,
  );
  lines.push(`最高连锁 ${bestChainLabel(records.bestChain)} · 最快取胜 ${fastestWinLabel(records)}`);
  return lines;
}

function renderStartRecord() {
  const records = loadRecords();
  dom['start-record'].innerHTML = recordText(records)
    .map((line) => `<span>${line}</span>`)
    .join('');
}

function resolveDifficulty(value) {
  return DIFFICULTIES[value] ? value : DEFAULT_DIFFICULTY;
}

function setDifficulty(value, { feedback = false } = {}) {
  const next = resolveDifficulty(value);
  if (next === difficulty && feedback) {
    audio.play('click', { volume: 0.3 });
    return;
  }
  difficulty = next;
  saveDifficulty(next);
  updateDifficultyUI();
  if (feedback) audio.play('click', { volume: 0.3 });
}

function updateDifficultyUI() {
  document.querySelectorAll('.diff-btn').forEach((btn) => {
    const active = btn.dataset.diff === difficulty;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  if (dom['ai-diff']) dom['ai-diff'].textContent = DIFFICULTIES[difficulty].name;
}

function updateSoundLabels() {
  const text = audio.enabled ? '音效 开' : '音效 关';
  dom['btn-sound'].textContent = text;
  dom['btn-sound-start'].textContent = audio.enabled ? '音效：开' : '音效：关';
  if (dom['btn-pause-sound']) {
    dom['btn-pause-sound'].textContent = audio.enabled ? '音效：开' : '音效：关';
  }
}

/* ── 规则 ───────────────────────────────────────────────── */

function openRules(from = 'start') {
  rulesFrom = from;
  renderRulesMatrix();
  showScreen('rules');
}

function closeRules() {
  audio.play('click');
  if (rulesFrom === 'battle' && battle) {
    showScreen('battle');
    renderAll();
  } else {
    showScreen('start');
  }
}

function renderRulesMatrix() {
  const headCells = ELEMENT_ORDER.map((element) => {
    const info = ELEMENTS[element];
    return `<th><span class="matrix-dot dot-${element}"></span>${info.name}</th>`;
  }).join('');

  const rows = ELEMENT_ORDER.map((from) => {
    const fromInfo = ELEMENTS[from];
    const cells = ELEMENT_ORDER.map((to) => {
      const reaction = reactionCell(from, to);
      if (!reaction) return '<td>—</td>';
      const cls = from === to ? 'has self' : 'has';
      return `<td class="${cls}" title="${reaction.desc}">${reaction.name}</td>`;
    }).join('');
    return `<tr><th class="row-head"><span class="matrix-dot dot-${from}"></span>${fromInfo.name}</th>${cells}</tr>`;
  }).join('');

  dom['rules-matrix'].innerHTML = `
    <table class="reaction-table">
      <thead><tr><th class="row-head">先↓ 后→</th>${headCells}</tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <p class="rule-note" style="margin-top:7px">空白（—）= 无法反应，会中断连锁。同元素也能反应。</p>
  `;
}

/* ── 开局 / 结束 ────────────────────────────────────────── */

function startBattle(seed, { guide = true } = {}) {
  sessionToken += 1;
  clearFloats();
  if (finishTimer) clearTimeout(finishTimer);
  if (playedTimer) clearTimeout(playedTimer);
  resultShown = false;
  busy = false;
  paused = false;
  releasePauseWaiters();
  dom['pause-overlay'].hidden = true;
  dom['btn-pause'].textContent = '暂停';
  battle = new Battle({ seed: seed ?? ((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0) });
  battle.start();
  showScreen('battle');
  updateDifficultyUI();
  renderStartRecord();
  renderAll();
  showTurnBanner('你的回合');
  audio.unlock();
  audio.play('draw', { volume: 0.35 });
  if (guide && !guideSeen()) showGuide();
  else dismissGuide(false);
  requestAnimationFrame(() => {
    dom.hand.scrollLeft = 0;
    dom['battle-log'].scrollTop = 0;
  });
}

function showGuide() {
  dom['guide-overlay'].hidden = false;
}

function dismissGuide(mark = true) {
  dom['guide-overlay'].hidden = true;
  if (mark) markGuideSeen();
}

function togglePause(force) {
  if (!battle || battle.over) return;
  if (document.body.dataset.screen !== 'battle') return;
  const next = typeof force === 'boolean' ? force : !paused;
  if (next === paused) return;
  paused = next;
  dom['pause-overlay'].hidden = !paused;
  dom['btn-pause'].textContent = paused ? '继续' : '暂停';
  if (paused) {
    renderPauseStats();
    audio.play('click', { volume: 0.38 });
  } else {
    audio.play('switch', { volume: 0.3 });
    releasePauseWaiters();
  }
}

function releasePauseWaiters() {
  const waiters = pauseWaiters;
  pauseWaiters = [];
  waiters.forEach((resolve) => resolve());
}

function waitIfPaused() {
  if (!paused) return Promise.resolve();
  return new Promise((resolve) => pauseWaiters.push(resolve));
}

function renderPauseStats() {
  if (!battle) return;
  const player = battle.players.player;
  const ai = battle.players.ai;
  dom['pause-stats'].innerHTML = [
    { value: `${Math.max(0, player.hp)}/30`, label: '你的生命' },
    { value: `${Math.max(0, ai.hp)}/30`, label: '烬影生命' },
    { value: DIFFICULTIES[difficulty].name, label: '难度' },
  ].map((item) => `<div class="pause-stat"><b>${item.value}</b><span>${item.label}</span></div>`).join('');
}

function onVisibilityChange() {
  if (!document.hidden) return;
  if (!battle || battle.over || paused) return;
  if (document.body.dataset.screen !== 'battle') return;
  togglePause(true);
}

function scheduleFinish() {
  if (!battle || !battle.over || resultShown) return;
  const token = sessionToken;
  if (finishTimer) clearTimeout(finishTimer);
  finishTimer = setTimeout(() => {
    if (token !== sessionToken || !battle) return;
    finishBattle();
  }, 1000);
}

function finishBattle() {
  if (!battle || !battle.over || resultShown) return;
  clearFloats();
  resultShown = true;
  busy = false;
  const won = battle.winner === 'player';
  const records = recordBattle({
    won,
    bestChain: battle.stats.playerBestChain,
    turns: battle.stats.turns,
    damage: battle.stats.playerDamage,
  });

  const panel = dom['result-panel'];
  panel.classList.toggle('lose', !won);
  dom['result-kicker'].textContent = `${won ? 'VICTORY' : 'DEFEAT'} · ${DIFFICULTIES[difficulty].tag}`;
  dom['result-title'].textContent = won ? '胜利' : '败北';
  dom['result-sub'].textContent = won
    ? '烬影的生命归零，余烬归于你。'
    : '你被余烬吞没，但顺序还能再算一次。';
  dom['result-icon'].src = won ? 'assets/icons/trophy.png' : 'assets/icons/target.png';
  dom['result-record'].innerHTML = recordText(records, { withDifficulty: true })
    .map((line) => `<span>${line}</span>`)
    .join('');

  const best = bestChainLabel(battle.stats.playerBestChain);
  dom['result-stats'].innerHTML = [
    { value: battle.stats.turns, label: '回合数' },
    { value: battle.stats.playerDamage, label: '造成伤害' },
    { value: best, label: '最佳连锁' },
  ].map((item) => `<div class="result-stat"><b>${item.value}</b><span>${item.label}</span></div>`).join('');

  showScreen('result');
  fx.setTheme(won ? 'victory' : 'defeat');
  if (won) {
    audio.play('confirm', { volume: 0.6 });
    fx.celebrate(window.innerWidth / 2, window.innerHeight * 0.34);
  } else {
    audio.play('error', { volume: 0.45 });
  }
  renderStartRecord();
  updateEndButton();
}

function goHome() {
  sessionToken += 1;
  clearFloats();
  if (finishTimer) clearTimeout(finishTimer);
  if (playedTimer) clearTimeout(playedTimer);
  battle = null;
  busy = false;
  resultShown = false;
  paused = false;
  releasePauseWaiters();
  dom['pause-overlay'].hidden = true;
  dom['guide-overlay'].hidden = true;
  dom['btn-pause'].textContent = '暂停';
  dom['turn-banner'].classList.remove('show');
  dom['reaction-banner'].classList.remove('show');
  dom['played-card'].classList.remove('show');
  showScreen('start');
  fx.setTheme('start');
  renderStartRecord();
}

/* ── 渲染 ───────────────────────────────────────────────── */

function renderAll() {
  if (!battle) return;
  renderHud('ai');
  renderHud('player');
  renderHand();
  renderChain();
  renderLog();
  renderPiles();
  updateEndButton();
  dom['hand-hint'].textContent = handHintText();
}

function renderHud(side) {
  const p = battle.players[side];
  const prefix = side === 'player' ? 'player' : 'ai';
  dom[`${prefix}-hp`].textContent = Math.max(0, p.hp);
  const bar = dom[`${prefix}-hpbar`];
  bar.style.width = `${Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100))}%`;
  dom[`${prefix}-hand`].textContent = p.hand.length;
  const deckEl = dom[`${prefix}-deck`];
  if (deckEl) deckEl.textContent = p.deck.length;
  dom[`${prefix}-status`].innerHTML = statusChips(p);

  if (side === 'player') {
    dom['turn-count'].textContent = battle.stats.turns;
    dom['ap-count'].textContent = p.ap;
    const slots = Math.max(3, Math.min(6, p.ap));
    dom['ap-list'].innerHTML = Array.from({ length: slots }, (_, index) => {
      const on = index < p.ap;
      const extra = index >= 3 ? ' extra' : '';
      return `<span class="ap-pip${on ? ' on' : ''}${extra}" title="行动力"></span>`;
    }).join('');
  }
}

function statusChips(p) {
  const chips = [];
  if (p.infusion) {
    const label = p.infusion === 'random' ? '随机' : ELEMENTS[p.infusion]?.name || p.infusion;
    chips.push(`<span class="status-chip infusion">灌注 ${label}</span>`);
  }
  if (p.burn && p.burn.turns > 0) {
    chips.push(`<span class="status-chip burn">灼烧 ${p.burn.damage}·${p.burn.turns}</span>`);
  }
  if (p.thorns && p.thorns.turns > 0) {
    chips.push(`<span class="status-chip thorns">荆棘 ${p.thorns.damage}</span>`);
  }
  if (p.block > 0) {
    chips.push(`<span class="status-chip block">护甲 ${p.block}</span>`);
  }
  return chips.join('');
}

function cardFace(card) {
  const info = ELEMENTS[card.element];
  if (!info || !info.face) return '';
  return `<img class="card-face" src="${info.face}" alt="" aria-hidden="true">`;
}

function renderHand() {
  if (!battle) return;
  const player = battle.players.player;
  const scrollLeft = dom.hand.scrollLeft;
  const isPlayerTurn = battle.active === 'player' && !battle.over && !busy;

  if (player.hand.length === 0) {
    dom['hand-track'].innerHTML = '<p class="hand-empty">手牌已空，结束回合让牌堆继续。</p>';
    return;
  }

  const inf = player.infusion;
  const previewElement = inf && inf !== 'random' ? inf : null;
  const nextMult = nextMultiplier(battle.chain.count);

  dom['hand-track'].innerHTML = player.hand.map((card, index) => {
    const info = ELEMENTS[card.element];
    const effective = previewElement || card.element;
    const reaction = battle.chain.lastElement && effective !== 'neutral'
      ? getReaction(battle.chain.lastElement, effective)
      : null;
    const canAfford = player.ap >= card.cost;
    const locked = !isPlayerTurn || !canAfford;
    let badge = '';
    if (inf === 'random') badge = '灌注：随机';
    else if (reaction) badge = `→ ${reaction.name} ×${nextMult}`;
    else if (inf) badge = `灌注：${ELEMENTS[inf]?.name || ''}`;

    const classes = [
      'card',
      `el-${card.element}`,
      locked ? 'is-locked' : 'is-playable',
      reaction ? 'is-react' : '',
    ].filter(Boolean).join(' ');

    return `
      <button class="${classes}" type="button" data-uid="${card.uid}"
        aria-label="${card.name}，${card.cost} 行动力，${card.desc}${reaction ? `，将触发${reaction.name}` : ''}">
        ${cardFace(card)}
        <span class="card-cost${card.cost > 1 ? ' cost-high' : ''}">${card.cost}</span>
        <span class="card-emblem">${elementEmblem(card.element)}</span>
        <span class="card-name">${card.name}</span>
        <span class="card-type">${typeIcon(card.type)}${TYPES[card.type]?.name || ''}</span>
        <span class="card-desc">${card.desc}</span>
        <span class="card-react${badge ? '' : ' empty'}${inf ? ' infusion' : ''}">${badge || '—'}</span>
        <span class="card-key">${index + 1}</span>
      </button>
    `;
  }).join('');

  dom.hand.scrollLeft = scrollLeft;
}

function renderChain() {
  const { count, lastElement, history } = battle.chain;
  const mult = count > 0 ? chainMultiplier(count) : 1;
  dom['chain-mult'].textContent = `×${mult.toFixed(1)}`;
  dom['chain-widget'].classList.toggle('is-hot', count > 0);

  if (count === 0) {
    dom['chain-next'].textContent = '首张元素牌起链';
  } else if (count >= 3) {
    dom['chain-next'].textContent = '已到 ×3.0 上限';
  } else {
    dom['chain-next'].textContent = `再反应 ×${nextMultiplier(count).toFixed(1)}`;
  }

  if (lastElement) {
    const info = ELEMENTS[lastElement];
    dom['last-element'].innerHTML = `<span class="matrix-dot dot-${lastElement}"></span>上一张：${info?.name || ''}`;
    dom['last-element'].style.borderColor = info?.colorSoft || 'rgba(255,255,255,.09)';
  } else {
    dom['last-element'].innerHTML = '无余韵';
    dom['last-element'].style.borderColor = '';
  }

  const steps = [0, 1, 2].map((index) => {
    const entry = history[index];
    if (entry) {
      return `<span class="chain-step on"><b>×${entry.multiplier.toFixed(1)}</b>${entry.name}</span>`;
    }
    const base = [
      '<b>×1.5</b>第 1 环',
      '<b>×2.0</b>第 2 环',
      '<b>×3.0</b>第 3 环+',
    ][index];
    return `<span class="chain-step">${base}</span>`;
  });
  dom['chain-track'].innerHTML = steps.join('');
}

function renderLog() {
  if (!battle) return;
  const logEl = dom['battle-log'];
  const nearBottom = logEl.scrollHeight - logEl.scrollTop - logEl.clientHeight < 36;
  const entries = battle.log.slice(-70);
  logEl.innerHTML = entries.map((entry) => {
    return `<div class="log-entry ${entry.kind}">${escapeHtml(entry.text)}</div>`;
  }).join('');
  if (nearBottom || battle.log.length < 6) logEl.scrollTop = logEl.scrollHeight;
}

function renderPiles() {
  if (!battle) return;
  dom['deck-count'].textContent = battle.players.player.deck.length;
  dom['discard-count'].textContent = battle.players.player.discard.length;
  dom['player-hand'].textContent = battle.players.player.hand.length;
}

function updateEndButton() {
  const disabled = !battle || battle.over || busy || battle.active !== 'player';
  dom['btn-end'].disabled = disabled;
  if (battle && battle.active === 'ai' && !battle.over) {
    dom['btn-end'].textContent = '对手行动中';
  } else {
    dom['btn-end'].textContent = '结束回合';
  }
}

function handHintText() {
  if (!battle) return '';
  if (battle.over) return '对局结束';
  if (battle.active === 'ai') return '烬影正在计算元素顺序…';
  if (busy) return '结算中…';
  const inf = battle.players.player.infusion;
  if (inf) {
    const label = inf === 'random' ? '随机元素' : ELEMENTS[inf]?.name || '';
    return `灌注就绪：下一张牌视为${label} · 点击手牌打出`;
  }
  return '点击手牌打出 · 键盘 1–7 也可出牌 · 空格结束回合';
}

/* ── 玩家操作 ───────────────────────────────────────────── */

function onCardPlay(uid) {
  if (!battle || busy || battle.over || paused) return;
  if (battle.active !== 'player') {
    showToast('现在是烬影的回合');
    return;
  }
  const player = battle.players.player;
  const card = player.hand.find((item) => item.uid === uid);
  if (!card) return;
  if (card.cost > player.ap) {
    audio.play('error', { volume: 0.35 });
    showToast(`行动力不足，需要 ${card.cost} 点`);
    return;
  }

  const result = battle.playCard('player', uid);
  if (result.error) {
    showToast('这张牌暂时打不出去');
    return;
  }

  renderAll();
  animatePlay(result, 'player');

  if (battle.over) {
    scheduleFinish();
    return;
  }
  updateEndButton();
}

async function onEndTurn() {
  if (!battle || busy || battle.over || paused || battle.active !== 'player') return;
  sessionToken += 1;
  const token = sessionToken;
  busy = true;
  renderAll();
  audio.play('switch', { volume: 0.4 });

  battle.endTurn();
  renderAll();
  showTurnBanner('烬影的回合', 'ai');

  if (battle.over) {
    busy = false;
    updateEndButton();
    scheduleFinish();
    return;
  }

  await aiDelay(520, token);
  await runAiTurn(token);
}

async function runAiTurn(token) {
  if (!battle) return;
  const current = battle;

  await waitIfPaused();
  if (token !== sessionToken || battle !== current) return;

  let plan = [];
  try {
    plan = chooseTurn(current, 'ai', { difficulty });
  } catch {
    plan = [];
  }

  if (token !== sessionToken || battle !== current) return;

  if (!plan.length) {
    current.pushLog('烬影保留了手牌，结束回合', 'system', 'ai');
    renderLog();
    updateEndButton();
    await aiDelay(560, token);
    if (token !== sessionToken || battle !== current) return;
  }

  for (const uid of plan) {
    await waitIfPaused();
    if (token !== sessionToken || battle !== current || current.over) return;
    const card = current.players.ai.hand.find((item) => item.uid === uid);
    if (!card) continue;
    const result = current.playCard('ai', uid);
    if (result.error) continue;
    renderAll();
    animatePlay(result, 'ai');
    updateEndButton();
    await aiDelay(result.reaction ? 980 : 760, token);
    if (token !== sessionToken || battle !== current) return;
    if (current.over) {
      busy = false;
      renderAll();
      scheduleFinish();
      return;
    }
  }

  if (token !== sessionToken || battle !== current) return;
  await aiDelay(300, token);
  if (token !== sessionToken || battle !== current) return;

  current.endTurn();
  busy = false;
  renderAll();
  if (current.over) {
    scheduleFinish();
    return;
  }
  showTurnBanner('你的回合');
  audio.play('switch', { volume: 0.35 });
}

/* ── 动画 / 反馈 ────────────────────────────────────────── */

function animatePlay(result, side) {
  const events = battle.drainEvents();
  const effective = result.effectiveElement;
  const info = ELEMENTS[effective] || ELEMENTS.neutral;
  const reactionInfo = result.reaction ? ELEMENTS[result.reaction.to] : null;

  audio.play('place', {
    volume: side === 'player' ? 0.42 : 0.3,
    rate: side === 'player' ? 1 : 0.92,
  });

  if (result.reaction) {
    showReactionBanner(result.reaction, result.card);
    const arenaRect = dom.arena.getBoundingClientRect();
    const color = reactionInfo?.color || info.color;
    fx.burst(
      arenaRect.left + arenaRect.width / 2,
      arenaRect.top + arenaRect.height * 0.45,
      color,
      { count: result.reaction.multiplier >= 3 ? 44 : 28, power: 1 + result.reaction.multiplier * 0.18 },
    );
    const upgraded = result.reaction.count >= 2;
    audio.play(upgraded ? 'reactionBig' : 'reaction', { volume: upgraded ? 0.58 : 0.46 });
    if (upgraded) pulseChain();
    shakeScreen(upgraded ? 220 : 180);
  } else if (result.card.type !== 'attack') {
    audio.play('drop', { volume: 0.24, rate: 0.92 + Math.random() * 0.14 });
  }

  let floated = 0;
  for (const event of events) {
    if (event.type === 'damage' && event.amount > 0) {
      if (event.source !== 'reaction') {
        const now = performance.now();
        if (now - lastHitAt > 70) {
          lastHitAt = now;
          audio.play('hit', {
            volume: event.targetSide === 'player' ? 0.42 : 0.32,
            rate: 0.9 + Math.random() * 0.2,
          });
        }
      }
      if (floated >= 4 || event.source === 'reaction') continue;
      floated += 1;
      addFloat(`-${event.amount}`, event.targetSide, event.source === 'thorns' ? 'reaction' : '');
      if (event.targetSide === 'player' && event.amount >= 5) shakeScreen(220);
    } else if (event.type === 'heal' && event.amount > 0 && floated < 4) {
      floated += 1;
      addFloat(`+${event.amount}`, event.side, 'heal');
    } else if (event.type === 'block' && event.amount > 0 && floated < 4) {
      floated += 1;
      addFloat(`+${event.amount}`, event.side, 'block');
    } else if (event.type === 'draw' && event.side === 'player') {
      audio.play('draw', { volume: 0.22 });
    }
  }

  if (result.card.cost >= 2) shakeScreen(110);
}

function pulseChain() {
  const el = dom['chain-widget'];
  el.classList.remove('is-up');
  void el.offsetWidth;
  el.classList.add('is-up');
  setTimeout(() => el.classList.remove('is-up'), 460);
}

async function aiDelay(ms, token) {
  await waitIfPaused();
  if (token !== sessionToken) return;
  await delay(ms);
  await waitIfPaused();
}

function showReactionBanner(reaction, card) {
  dom['played-card'].classList.remove('show');
  dom['played-card'].style.visibility = 'hidden';
  const el = dom['reaction-banner'];
  const extras = [`连锁 ×${reaction.multiplier}`, `第 ${reaction.count} 环`];
  if (reaction.damage) extras.push(`−${Math.round(reaction.damage * reaction.multiplier)}`);
  if (reaction.heal) extras.push(`+${Math.round(reaction.heal * reaction.multiplier)}`);
  if (reaction.block) extras.push(`护甲 +${Math.round(reaction.block * reaction.multiplier)}`);
  el.innerHTML = `
    <span class="rx-name">${reaction.name}</span>
    <span class="rx-mult">${extras.join(' · ')}</span>
    <span class="rx-card">「${escapeHtml(card?.name || '')}」</span>
  `;
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
}

function clearFloats() {
  document.querySelectorAll('.float-text').forEach((el) => el.remove());
}

function addFloat(text, side, cls = '') {
  const panel = side === 'ai' ? dom['panel-ai'] : dom['panel-player'];
  if (!panel) return;
  const rect = panel.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = `float-text ${cls}`.trim();
  el.textContent = text;
  const x = rect.left + rect.width * 0.78 + (Math.random() * 16 - 8);
  const y = side === 'ai' ? rect.bottom + 12 : rect.top - 12;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1000);
}

function shakeScreen(duration = 200) {
  const el = screenEls.battle;
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
  setTimeout(() => el.classList.remove('shake'), duration);
}

function showTurnBanner(text, variant = '') {
  const el = dom['turn-banner'];
  el.textContent = text;
  el.classList.toggle('ai', variant === 'ai');
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
}

function showToast(text) {
  const el = dom.toast;
  el.textContent = text;
  el.hidden = false;
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
    el.classList.remove('show');
  }, 1650);
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/* ── 键盘 ───────────────────────────────────────────────── */

function onKeydown(event) {
  if (event.repeat) return;
  if (document.body.dataset.screen === 'rules') {
    if (event.key === 'Escape') closeRules();
    return;
  }
  if (document.body.dataset.screen !== 'battle' || !battle) return;
  if (event.key === 'p' || event.key === 'P') {
    event.preventDefault();
    togglePause();
    return;
  }
  if (event.key === 'Escape') {
    event.preventDefault();
    togglePause();
    return;
  }
  if (paused) return;
  if (event.key === ' ' || event.key === 'Enter') {
    if (document.activeElement?.tagName === 'BUTTON') return;
    event.preventDefault();
    onEndTurn();
    return;
  }
  const num = Number.parseInt(event.key, 10);
  if (Number.isFinite(num) && num >= 1 && num <= 7) {
    const card = battle.players.player.hand[num - 1];
    if (card) {
      event.preventDefault();
      onCardPlay(card.uid);
    }
  }
}

/* ── 调试 / 自动验收 ────────────────────────────────────── */

function exposeDebugApi() {
  window.__ember = {
    get battle() { return battle; },
    get busy() { return busy; },
    get paused() { return paused; },
    get difficulty() { return difficulty; },
    state: () => (battle ? battle.getState() : null),
    records: () => loadRecords(),
    startBattle: (seed, options) => startBattle(seed, options),
    showScreen,
    openRules,
    render: () => renderAll(),
    playCard: (uid) => onCardPlay(uid),
    endTurn: () => onEndTurn(),
    setDifficulty,
    togglePause: (value) => togglePause(value),
    dismissGuide,
    guideVisible: () => !dom['guide-overlay'].hidden,
    autoplay,
    scanSeeds,
    chooseTurn: (side = 'player', diff = difficulty) => (battle ? chooseTurn(battle, side, { difficulty: diff }) : []),
    fxBurst: (x, y, color, options) => fx.burst(x, y, color, options),
  };
}

/**
 * 自动打完整局：玩家和 AI 都用评分器（或玩家直接空过），用于本地验收
 * 走真实 Battle API，和 UI 点击是同一条逻辑链
 */
async function autoplay({ playerPolicy = 'best', maxTurns = 140, seed, difficulty: diff = difficulty } = {}) {
  if (!battle || seed !== undefined) startBattle(seed, { guide: false });
  const current = battle;
  const token = ++sessionToken;
  let guard = 0;
  if (paused) togglePause(false);

  while (battle === current && !current.over && guard < maxTurns) {
    guard += 1;
    const side = current.active;
    let plan = [];
    if (side === 'player') {
      plan = playerPolicy === 'pass' ? [] : chooseTurn(current, 'player', { difficulty: 'master' });
    } else {
      plan = chooseTurn(current, 'ai', { difficulty: diff });
    }

    for (const uid of plan) {
      if (battle !== current || current.over) break;
      const result = current.playCard(side, uid);
      if (result.error) continue;
      renderAll();
      animatePlay(result, side);
      await delay(0);
    }

    if (battle !== current || current.over) break;
    current.endTurn();
    renderAll();
    if (!current.over) showTurnBanner(current.active === 'ai' ? '烬影的回合' : '你的回合', current.active === 'ai' ? 'ai' : '');
    await delay(0);
  }

  if (battle !== current) return { interrupted: true };
  if (current.over) {
    if (token === sessionToken) finishBattle();
  }
  return {
    winner: current.winner,
    over: current.over,
    turns: current.stats.turns,
    playerHp: current.players.player.hp,
    aiHp: current.players.ai.hp,
    bestChain: current.stats.playerBestChain,
  };
}

function simulateGame(seed, playerPolicy = 'best', maxTurns = 160, diff = difficulty) {
  const sim = new Battle({ seed });
  sim.start();
  let guard = 0;
  while (!sim.over && guard < maxTurns) {
    guard += 1;
    const side = sim.active;
    let plan = [];
    if (side === 'player') {
      plan = playerPolicy === 'pass' ? [] : chooseTurn(sim, 'player', { difficulty: 'master' });
    } else {
      plan = chooseTurn(sim, 'ai', { difficulty: diff });
    }
    for (const uid of plan) {
      if (sim.over) break;
      sim.playCard(side, uid);
    }
    if (!sim.over) sim.endTurn();
  }
  return {
    seed,
    winner: sim.winner,
    over: sim.over,
    turns: sim.stats.turns,
    playerHp: sim.players.player.hp,
    aiHp: sim.players.ai.hp,
  };
}

function scanSeeds(count = 20, playerPolicy = 'best') {
  const results = [];
  for (let seed = 1; seed <= count; seed += 1) {
    results.push(simulateGame(seed, playerPolicy));
  }
  return results;
}

init();
