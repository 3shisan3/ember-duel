const RECORD_KEY = 'ember-duel:records:v2';
const LEGACY_KEY = 'ember-duel:records:v1';
const DIFF_KEY = 'ember-duel:difficulty:v1';
const GUIDE_KEY = 'ember-duel:guide:v1';

const DEFAULT_RECORDS = {
  games: 0,
  wins: 0,
  losses: 0,
  bestChain: 0,
  fastestWin: 0,
  totalDamage: 0,
};

export function loadRecords() {
  try {
    const raw = localStorage.getItem(RECORD_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_RECORDS, ...parsed };
    }
    // 从 P0 的 v1 迁移：旧记录只有 wins / losses / bestChain
    const legacyRaw = localStorage.getItem(LEGACY_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      const migrated = {
        ...DEFAULT_RECORDS,
        games: (legacy.wins || 0) + (legacy.losses || 0),
        wins: legacy.wins || 0,
        losses: legacy.losses || 0,
        bestChain: legacy.bestChain || 0,
        totalDamage: legacy.totalDamage || 0,
      };
      saveRecords(migrated);
      return migrated;
    }
  } catch {
    /* 隐私模式下退回默认值 */
  }
  return { ...DEFAULT_RECORDS };
}

export function saveRecords(records) {
  try {
    localStorage.setItem(RECORD_KEY, JSON.stringify(records));
  } catch {
    /* 隐私模式下忽略 */
  }
}

export function recordBattle({ won, bestChain, turns, damage }) {
  const records = loadRecords();
  records.games += 1;
  if (won) {
    records.wins += 1;
    if (turns > 0) {
      records.fastestWin = records.fastestWin > 0
        ? Math.min(records.fastestWin, turns)
        : turns;
    }
  } else {
    records.losses += 1;
  }
  records.bestChain = Math.max(records.bestChain, bestChain || 0);
  records.totalDamage += damage || 0;
  saveRecords(records);
  return records;
}

export function resetRecords() {
  saveRecords({ ...DEFAULT_RECORDS });
  return { ...DEFAULT_RECORDS };
}

export function loadDifficulty(fallback) {
  try {
    const value = localStorage.getItem(DIFF_KEY);
    return value || fallback;
  } catch {
    return fallback;
  }
}

export function saveDifficulty(difficulty) {
  try {
    localStorage.setItem(DIFF_KEY, difficulty);
  } catch {
    /* ignore */
  }
}

export function guideSeen() {
  try {
    return localStorage.getItem(GUIDE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markGuideSeen() {
  try {
    localStorage.setItem(GUIDE_KEY, '1');
  } catch {
    /* ignore */
  }
}
