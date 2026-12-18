// O que fica guardado neste navegador: a descida em curso, os registros e as preferências.
// O armazenamento pode faltar ou falhar; nesse caso tudo vale só até a página fechar.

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
    // sem armazenamento, ou conteúdo ilegível: vale o que estiver na memória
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
    // segue só na memória
  }
}

export const loadSave = () => read(KEYS.save);
export const storeSave = (data) => write(KEYS.save, data);
export const clearSave = () => write(KEYS.save, null);

export function loadRecords() {
  const list = read(KEYS.records);
  return Array.isArray(list) ? list : [];
}

/** Acrescenta o resumo de uma descida e devolve a lista, da maior pontuação para a menor. */
export function addRecord(summary) {
  const list = loadRecords();
  list.push({ ...summary, at: Date.now() });
  list.sort((a, b) => b.score - a.score);
  const top = list.slice(0, RECORD_LIMIT);
  write(KEYS.records, top);
  return top;
}

export function loadPrefs() {
  const prefs = read(KEYS.prefs);
  return prefs && typeof prefs === 'object' ? prefs : {};
}

export const storePrefs = (prefs) => write(KEYS.prefs, prefs);
