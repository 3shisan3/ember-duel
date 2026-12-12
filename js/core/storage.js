const RECORD_KEY = 'ember-duel:records:v1';

const DEFAULT_RECORDS = {
  wins: 0,
  losses: 0,
  bestChain: 0,
  bestTurns: 0,
  totalDamage: 0,
};

export function loadRecords() {
  try {
    const raw = localStorage.getItem(RECORD_KEY);
    if (!raw) return { ...DEFAULT_RECORDS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_RECORDS, ...parsed };
  } catch {
    return { ...DEFAULT_RECORDS };
  }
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
  if (won) records.wins += 1;
  else records.losses += 1;
  records.bestChain = Math.max(records.bestChain, bestChain || 0);
  records.bestTurns = Math.max(records.bestTurns, turns || 0);
  records.totalDamage += damage || 0;
  saveRecords(records);
  return records;
}

export function resetRecords() {
  saveRecords({ ...DEFAULT_RECORDS });
  return { ...DEFAULT_RECORDS };
}
