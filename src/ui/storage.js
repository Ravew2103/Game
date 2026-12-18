// What is kept in this browser: the crossing under way, the records and the preferences.
// Storage may be missing or fail; then everything lasts only until the page closes.
//
// The keys date from the game's first version, which was in Portuguese. They stay as they
// are so that what people already have saved under them is still found.

const KEYS = {
  save: 'sal-e-chumbo:descida',
  records: 'sal-e-chumbo:registros',
  prefs: 'sal-e-chumbo:preferencias',
};
const RECORD_LIMIT = 12;

const memory = new Map();

function read(key) {
  try {
    const raw = localStorage.getItem(key);
    if (raw !== null) return JSON.parse(raw);
  } catch {
    // no storage, or unreadable contents: what is in memory stands
  }
  return memory.has(key) ? memory.get(key) : null;
}

function write(key, value) {
  if (value === null) memory.delete(key);
  else memory.set(key, value);
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // carry on in memory only
  }
}

export const loadSave = () => read(KEYS.save);
export const storeSave = (data) => write(KEYS.save, data);
export const clearSave = () => write(KEYS.save, null);

/** Finished crossings, highest score first. */
export function loadRecords() {
  const list = read(KEYS.records);
  if (!Array.isArray(list)) return [];
  return list.filter((r) => r && typeof r === 'object').sort((a, b) => (b.score || 0) - (a.score || 0));
}

/** Adds the summary of a crossing and returns the list, highest score first. */
export function addRecord(summary) {
  const list = loadRecords();
  list.push({ ...summary, at: Date.now() });
  list.sort((a, b) => (b.score || 0) - (a.score || 0));
  const top = list.slice(0, RECORD_LIMIT);
  write(KEYS.records, top);
  return top;
}

export function loadPrefs() {
  const prefs = read(KEYS.prefs);
  return prefs && typeof prefs === 'object' ? prefs : {};
}

export const storePrefs = (prefs) => write(KEYS.prefs, prefs);
