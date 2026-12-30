// Carrega o jogo inteiro no Node, com um navegador de mentira: nada é desenhado, mas as regras são as reais.
// Os arquivos são os mesmos do index.html, na mesma ordem.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const RAIZ = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
const ARQUIVOS = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);

// Objeto que aceita qualquer chamada: serve de elemento da página e de contexto do canvas
function falso(base = {}) {
  const f = function () {};
  return new Proxy(f, {
    get(_, k) {
      if (k in base) return base[k];
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === Symbol.iterator) return function* () {};
      return base[k] = falso();
    },
    set(_, k, v) { base[k] = v; return true; },
    apply: () => falso(),
    construct: () => falso(),
  });
}
const elemento = () => falso({
  width: 800, height: 600, clientWidth: 800, clientHeight: 600, children: [], hidden: false, textContent: '', innerHTML: '',
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }), toDataURL: () => 'data:,',
  querySelector: () => elemento(), closest: () => null,
});

// semente: torna os sorteios do jogo iguais a cada execução. guardado: conteúdo inicial do localStorage
function carregar({ semente = 1, guardado = {} } = {}) {
  const els = {}, dados = new Map(Object.entries(guardado));
  const mundo = {
    console, performance, devicePixelRatio: 1,
    document: { hidden: false, getElementById: i => els[i] ??= elemento(), createElement: elemento },
    localStorage: { getItem: k => dados.get(k) ?? null, setItem: (k, v) => dados.set(k, String(v)), removeItem: k => dados.delete(k) },
    Path2D: falso(), ResizeObserver: class { observe() {} }, addEventListener() {},
    requestAnimationFrame() {}, setTimeout() {}, setInterval() {},
  };
  mundo.window = mundo;
  vm.createContext(mundo);
  let s = semente;
  vm.runInContext('Math', mundo).random = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (const a of ARQUIVOS) vm.runInContext(fs.readFileSync(path.join(RAIZ, a), 'utf8'), mundo, { filename: a });
  // roda um trecho de código dentro do jogo; o resultado volta como dado comum
  const no = codigo => { const r = vm.runInContext(codigo, mundo); return r === undefined ? r : JSON.parse(JSON.stringify(r)); };
  return { no, dados };
}
// Já com um herói novo na vila
function comHeroi(o) { const j = carregar(o); j.no("startGame(newState('Teste', {hair:0,hc:0,skin:0,eye:0}))"); return j; }
module.exports = { carregar, comHeroi, ARQUIVOS, RAIZ };
