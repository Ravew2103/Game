// As janelas do jogo: páginas do diário que se abrem por cima do mapa.
import { ITEMS, BELT } from '../data/items.js';
import { PERKS, RELICS, xpToNext } from '../data/perks.js';
import { INTRO, BOTTLES, ENDINGS, HELP } from '../data/lore.js';
import { MAX_DEPTH } from '../data/biomes.js';
import { h, $, cap } from './dom.js';

const stack = [];
let serial = 0;

export function modalOpen() {
  return stack.length > 0;
}

function focusables(sheet) {
  return [...sheet.querySelectorAll('button, [href], input, [tabindex]:not([tabindex="-1"])')].filter((el) => !el.disabled);
}

/**
 * Abre uma janela.
 * @param {object} opts
 * @param {string} opts.title
 * @param {(Node|string)[]} [opts.body]
 * @param {{label:string, note?:string, key?:string, aside?:string, primary?:boolean, danger?:boolean,
 *          disabled?:boolean, keep?:boolean, pin?:boolean, run?:() => void}[]} [opts.actions]
 *        `keep` mantém a janela aberta depois de `run`; `pin` prende o botão no pé da janela.
 * @param {boolean} [opts.dismissible] Esc e o clique fora fecham (padrão: sim)
 * @param {() => void} [opts.onClose] chamado quando a janela fecha sem uma ação
 */
export function openModal({ title, body = [], actions = [], dismissible = true, onClose, wide = false, row = false, className = '' }) {
  const id = `janela-${++serial}`;
  const sheet = h('section', {
    class: `sheet ${wide ? 'sheet--wide' : ''} ${className}`.trim(),
    role: 'dialog',
    'aria-modal': 'true',
    'aria-labelledby': id,
    tabindex: '-1',
  });
  const veil = h('div', { class: 'veil' }, sheet);
  const modal = {
    veil,
    sheet,
    dismissible,
    keys: new Map(),
    restore: document.activeElement,
    closed: false,
    /** Fecha a janela. `silent` não avisa quem a abriu. */
    close(silent = false) {
      if (modal.closed) return;
      modal.closed = true;
      const k = stack.indexOf(modal);
      if (k >= 0) stack.splice(k, 1);
      veil.remove();
      if (modal.restore && document.contains(modal.restore)) modal.restore.focus({ preventScroll: true });
      if (!silent && onClose) onClose();
    },
    /** Troca o conteúdo sem fechar (a loja faz isso a cada compra). */
    render(next) {
      modal.keys.clear();
      const scroll = h('div', { class: 'sheet-scroll' });
      for (const node of next.body ?? body) scroll.append(typeof node === 'string' ? h('p', { text: node }) : node);
      const list = next.actions ?? actions;
      const inRow = next.row ?? row;
      // Poucos botões simples (ou os marcados com `pin`) ficam presos embaixo;
      // listas de escolha rolam junto com o texto.
      const allPinned = inRow || (list.length <= 2 && list.every((a) => !a.note));
      const foot = h('div', { class: `sheet-actions ${inRow ? 'sheet-actions--row' : ''}`.trim() });
      const inside = h('div', { class: 'sheet-actions' });
      for (const a of list) (allPinned || a.pin ? foot : inside).append(actionButton(modal, a));
      if (inside.childElementCount) scroll.append(inside);
      const top = modal.scroll ? modal.scroll.scrollTop : 0;
      sheet.replaceChildren(h('h2', { id, text: next.title ?? title }), scroll);
      if (foot.childElementCount) sheet.append(foot);
      modal.scroll = scroll;
      scroll.scrollTop = top;
    },
  };

  veil.addEventListener('pointerdown', (e) => {
    if (e.target === veil && dismissible) modal.close();
  });
  modal.render({});
  $('modals').append(veil);
  stack.push(modal);
  const first = sheet.querySelector('.btn--primary') || focusables(sheet)[0] || sheet;
  first.focus({ preventScroll: true });
  return modal;
}

function actionButton(modal, a) {
  const button = h(
    'button',
    {
      type: 'button',
      class: `btn ${a.primary ? 'btn--primary' : ''} ${a.danger ? 'btn--danger' : ''}`.trim(),
      'aria-disabled': a.disabled ? 'true' : null,
    },
    a.key ? h('kbd', { text: a.keyLabel || a.key }) : null,
    h('span', { class: 'btn-text' }, a.note ? [h('span', { class: 'btn-title', text: a.label }), h('span', { class: 'btn-note', text: a.note })] : a.label),
    a.aside ? h('span', { class: 'btn-aside', text: a.aside }) : null,
  );
  const run = () => {
    if (!a.keep) modal.close(true);
    if (a.run) a.run();
  };
  button.addEventListener('click', run);
  if (a.key) modal.keys.set(a.key.toLowerCase(), run);
  return button;
}

/** Tecla pressionada com uma janela aberta. Devolve true se a tecla foi consumida. */
export function handleKey(e) {
  const modal = stack[stack.length - 1];
  if (!modal) return false;
  if (e.key === 'Escape') {
    e.preventDefault();
    if (modal.dismissible) modal.close();
    return true;
  }
  if (e.key === 'Tab') {
    // O foco não sai da janela.
    const items = focusables(modal.sheet);
    if (!items.length) {
      e.preventDefault();
      return true;
    }
    const k = items.indexOf(document.activeElement);
    const next = e.shiftKey ? (k <= 0 ? items.length - 1 : k - 1) : k === items.length - 1 ? 0 : k + 1;
    e.preventDefault();
    items[next].focus();
    return true;
  }
  if (e.target instanceof HTMLInputElement) return true;
  const paging = { PageDown: 0.85, PageUp: -0.85, End: 1e6, Home: -1e6 }[e.key];
  if (paging && !document.activeElement?.classList.contains('diary')) {
    e.preventDefault();
    modal.scroll.scrollBy({ top: paging * modal.scroll.clientHeight });
    return true;
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    // Dentro de um texto com rolagem própria, as setas rolam esse texto.
    if (document.activeElement && document.activeElement.classList.contains('diary')) return true;
    const down = e.key === 'ArrowDown';
    const items = focusables(modal.sheet).filter((el) => el instanceof HTMLButtonElement);
    e.preventDefault();
    if (items.length >= 2) {
      // Setas passam de botão em botão.
      const k = items.indexOf(document.activeElement);
      const next = down ? (k + 1) % items.length : k <= 0 ? items.length - 1 : k - 1;
      items[next].focus();
    } else {
      // Um botão só (fechar): as setas rolam a página.
      modal.scroll.scrollBy({ top: down ? 64 : -64 });
    }
    return true;
  }
  const run = modal.keys.get(e.key.toLowerCase());
  if (run && !e.repeat) {
    // Enter e espaço sobre um botão em foco já disparam o próprio botão.
    const onButton = document.activeElement instanceof HTMLButtonElement && (e.key === 'Enter' || e.key === ' ');
    if (!onButton) {
      e.preventDefault();
      run();
    }
  }
  return true;
}

export function closeAll() {
  while (stack.length) stack[stack.length - 1].close(true);
}

// ---------------------------------------------------------------------------
// Janelas do jogo

export function showIntro(name, onDone) {
  return openModal({
    title: 'A última chama',
    body: [
      h('div', { class: 'prose' }, INTRO.map((text) => h('p', { text }))),
      h('p', { class: 'signature', text: `Do diário de ${name}` }),
    ],
    actions: [{ label: 'Descer', key: 'Enter', keyLabel: '↵', primary: true, run: onDone }],
    onClose: onDone,
  });
}

export function showLevelUp(game, choices, onPick) {
  return openModal({
    title: `Nível ${game.player.level}`,
    body: [h('p', { class: 'lead-in', text: 'O mar seco ensina. Escolha uma perícia.' })],
    actions: choices.map((id, k) => ({
      label: PERKS[id].name,
      note: PERKS[id].desc,
      key: String(k + 1),
      run: () => onPick(k),
    })),
    dismissible: false,
  });
}

export function showBottle(n, onClose) {
  const bottle = BOTTLES[n];
  return openModal({
    title: bottle.title,
    body: [
      h('p', { class: 'lead-in', text: 'Uma garrafa com mensagem. O papel ainda cheira a maresia.' }),
      h('div', { class: 'prose' }, h('p', { text: bottle.text })),
      h('p', { class: 'signature', text: `— ${bottle.sign}` }),
    ],
    actions: [{ label: 'Guardar a garrafa', key: 'Enter', keyLabel: '↵', primary: true, run: onClose }],
    onClose,
  });
}

export function showShop(game, { onBuy, onClose }) {
  let notice = '';
  const build = () => {
    const p = game.player;
    const offers = game.shop.stock.map((offer, k) => ({
      label: cap(game.offerLabel(offer)),
      note: game.offerDesc(offer),
      aside: `${offer.price} sal`,
      key: 'abcdefghijklmnop'[k],
      disabled: offer.price > p.sal,
      keep: true,
      run: () => {
        const before = game.messages.length;
        onBuy(k);
        const last = game.messages[game.messages.length - 1];
        notice = game.messages.length > before && last ? last.text : notice;
        modal.render(build());
        // O foco volta para a mesma posição da lista (ou para a última oferta que sobrou).
        const buttons = modal.sheet.querySelectorAll('.btn');
        buttons[Math.min(k, buttons.length - 1)]?.focus({ preventScroll: true });
      },
    }));
    return {
      body: [
        h('p', { class: 'lead-in', text: '"Sal na mão, amigo. Fiado, só para os afogados."' }),
        h('p', { class: 'purse' }, h('span', { text: 'Seu sal' }), h('b', { text: String(p.sal) })),
        h('p', { class: 'notice', role: 'status', text: notice }),
      ],
      actions: [...offers, { label: 'Seguir viagem', key: 'Escape', keyLabel: 'Esc', primary: !offers.length, pin: true, run: onClose }],
    };
  };
  const modal = openModal({ title: 'O Mascate', ...build(), onClose });
  return modal;
}

export function showEnding(onChoose) {
  return openModal({
    title: 'O Farol do Fundo',
    body: [h('div', { class: 'prose' }, h('p', { text: ENDINGS.prompt }))],
    actions: ENDINGS.options.map((o, k) => ({ label: o.label, note: o.hint, key: String(k + 1), run: () => onChoose(o.id) })),
    dismissible: false,
  });
}

export function showConfirm({ title, text, yes, no = 'Voltar', onYes }) {
  return openModal({
    title,
    body: [text],
    actions: [
      { label: yes, danger: true, run: onYes },
      { label: no, key: 'Escape', keyLabel: 'Esc', primary: true },
    ],
  });
}

function facts(pairs) {
  return h('dl', { class: 'facts' }, pairs.flatMap(([k, v]) => [h('dt', { text: k }), h('dd', { text: String(v) })]));
}

function listing(rows, empty) {
  if (!rows.length) return h('ul', { class: 'listing' }, h('li', { class: 'none', text: empty }));
  return h('ul', { class: 'listing' }, rows.map(([name, desc]) => h('li', {}, h('b', { text: name }), desc ? h('span', { text: desc }) : null)));
}

/** A ficha: tudo o que você carrega e sabe fazer. */
export function showSheet(game) {
  const p = game.player;
  const weapons = [];
  p.guns.forEach((gun, slot) => {
    if (!gun) return;
    const def = ITEMS[gun.kind];
    weapons.push([
      `${cap(def.name)}${slot === p.hand ? ' (em punho)' : ''}`,
      `${gun.loaded}/${game.gunCap(gun.kind)} balas, dano ${def.dmg[0]}–${def.dmg[1]}, alcance ${def.range}. ${def.desc}`,
    ]);
  });
  const blade = ITEMS[p.melee];
  const bonus = game.meleeBonus();
  weapons.push([`${cap(blade.name)}${p.hand < 0 ? ' (em punho)' : ''}`, `dano ${blade.dmg[0] + bonus}–${blade.dmg[1] + bonus}. ${blade.desc}`]);
  if (p.armor) weapons.push([cap(ITEMS[p.armor].name), ITEMS[p.armor].desc]);

  return openModal({
    title: p.name,
    wide: true,
    body: [
      facts([
        ['Lugar', `${game.biome.name}, ${game.fathoms} braças (descida ${game.depth} de ${MAX_DEPTH})`],
        ['Nível', `${p.level} (${p.xp}/${xpToNext(p.level)} de experiência)`],
        ['Vida', `${p.hp}/${p.hpMax}`],
        ['Proteção', `abate ${game.armorValue()} de cada golpe; ${game.dodge()}% de esquiva`],
        ['Chumbo', p.chumbo],
        ['Sal', p.sal],
      ]),
      h('h3', { text: 'Armas e proteção' }),
      listing(weapons),
      h('h3', { text: 'Cinto' }),
      listing(BELT.map((kind, k) => [`${k + 1}. ${cap(ITEMS[kind].name)} × ${p.belt[kind]}`, ITEMS[kind].desc])),
      h('h3', { text: 'Relíquias' }),
      listing(p.relics.map((id) => [cap(RELICS[id].name), RELICS[id].desc]), 'Nenhuma ainda.'),
      h('h3', { text: 'Perícias' }),
      listing(p.perks.map((id) => [PERKS[id].name, PERKS[id].desc]), 'Nenhuma ainda: vêm com a experiência.'),
      h('h3', { text: 'Esta descida' }),
      facts([
        ['Semente', game.seed],
        ['Turnos', game.turn],
        ['Criaturas abatidas', game.stats.kills],
        ['Garrafas lidas', `${game.stats.bottles.length} de ${BOTTLES.length}`],
      ]),
    ],
    actions: [{ label: 'Fechar', key: 'Escape', keyLabel: 'Esc', primary: true }],
  });
}

const KEYS = [
  ['setas, teclado numérico', 'andar; esbarrar num inimigo ataca com a lâmina'],
  ['w a s d + q e z c', 'andar, com diagonais (ou h j k l + y u b n)'],
  ['Shift + direção', 'rolar duas casas (1 de foco)'],
  ['f', 'mirar; f ou Enter de novo atira; Tab troca de alvo'],
  ['r', 'recarregar'],
  ['x', 'trocar de arma: armas de fogo e lâmina'],
  ['t', 'tiro certeiro: o próximo tiro não erra (1 de foco)'],
  ['v', 'leque: descarrega o revólver (2 de foco)'],
  ['p', 'riscar um círculo de sal'],
  ['1 a 5', 'usar o cinto: emplastro, rum, dinamite, sinalizador, óleo'],
  ['g ou ,', 'pegar o equipamento sob os pés'],
  ['Enter ou >', 'descer (sobre a descida) ou pegar'],
  ['. ou espaço', 'esperar um turno'],
  ['Tab', 'explorar sozinho; ao terminar, leva à descida'],
  ['o', 'abafar ou acender o lampião'],
  [';', 'olhar: descreve a casa apontada'],
  ['i  m  ?', 'ficha, diário, esta ajuda'],
  ['+ e -', 'aproximar ou ver o nível inteiro'],
  ['Esc', 'cancelar; menu'],
];

const LEGEND = [
  ['@', 'você'], ['>', 'descida'], ['M', 'o Mascate'], ['#', 'parede'], ['+', 'porta'], ['0', 'barril de pólvora'],
  ['"', 'alga alta (esconde)'], ['^', 'anêmona-urtiga (queima)'], ['_', 'crosta fina (cede)'], ['~', 'salmoura; maré'],
  ['=', 'chumbo'], ['$', 'sal'], ['%', 'emplastro'], ['!', 'óleo, rum'], ['/', 'dinamite'], ['\\', 'sinalizador'],
  ['?', 'garrafa com mensagem'], [')', 'arma de fogo'], ['(', 'lâmina'], ['[', 'proteção'], ['&', 'relíquia'], ['*', 'pérola'],
  ['z', 'ao lado de quem dorme'], ['a–z', 'criaturas'],
];

export function showHelp() {
  return openModal({
    title: 'Como jogar',
    wide: true,
    body: [
      ...HELP.flatMap((section) => [h('h3', { text: section.title }), ...section.lines.map((text) => h('p', { text }))]),
      h('h3', { text: 'Mouse e toque' }),
      h('p', { text: 'Toque numa casa para ir até ela; num inimigo, para atirar (ou golpear, com a lâmina em punho e ele ao lado); em você, para esperar, pegar ou descer. Segure o dedo, ou passe o mouse, para olhar. Casas em vermelho avisam onde um golpe anunciado vai cair: saia delas.' }),
      h('h3', { text: 'Teclas' }),
      h('dl', { class: 'keys' }, KEYS.flatMap(([k, v]) => [h('dt', { text: k }), h('dd', { text: v })])),
      h('h3', { text: 'Legenda' }),
      h('ul', { class: 'legend' }, LEGEND.map(([g, text]) => h('li', {}, h('b', { text: g }), text))),
    ],
    actions: [{ label: 'Fechar', key: 'Escape', keyLabel: 'Esc', primary: true }],
  });
}

export function showDiary(game) {
  const lines = h('div', { class: 'diary', tabindex: '0' }, game.messages.map((m) => h('p', { class: `msg msg--${m.cls}` }, h('span', { class: 'turn', text: String(m.turn) }), m.text)));
  const bottles = [...game.stats.bottles].sort((a, b) => a - b);
  const modal = openModal({
    title: 'Diário',
    wide: true,
    body: [
      lines,
      h('h3', { text: 'Garrafas guardadas' }),
      bottles.length
        ? h('div', { class: 'chips' }, bottles.map((n) => h('button', { type: 'button', class: 'btn', onclick: () => showBottle(n, () => {}) }, h('span', { class: 'btn-text', text: BOTTLES[n].title }))))
        : h('p', { class: 'lead-in', text: 'Nenhuma ainda. Há uma em cada descida.' }),
    ],
    actions: [{ label: 'Fechar', key: 'Escape', keyLabel: 'Esc', primary: true }],
  });
  lines.scrollTop = lines.scrollHeight;
  return modal;
}

export function showBelt(game, onUse) {
  const p = game.player;
  return openModal({
    title: 'Cinto',
    actions: [
      ...BELT.map((kind, k) => ({
        label: `${cap(ITEMS[kind].name)} × ${p.belt[kind]}`,
        note: ITEMS[kind].desc,
        key: String(k + 1),
        disabled: p.belt[kind] === 0,
        run: () => onUse(kind),
      })),
      { label: 'Fechar', key: 'Escape', keyLabel: 'Esc', pin: true },
    ],
  });
}

/** Lista de comandos (o botão "Mais" no toque e o menu do Esc). */
export function showCommands(title, commands) {
  return openModal({
    title,
    actions: commands.map((c) => ({ label: c.label, note: c.note, key: c.key, keyLabel: c.keyLabel, danger: c.danger, primary: c.primary, run: c.run })),
  });
}

export function showRecords(records) {
  const rows = records.map((r, k) =>
    h(
      'tr',
      { class: r.result === 'won' ? 'won' : null },
      h('td', { class: 'num', text: String(k + 1) }),
      h('td', { text: r.name }),
      h('td', { text: r.result === 'won' ? `chegou ao Ralo: ${ENDINGS[r.ending]?.title.toLowerCase() || 'venceu'}` : `${r.place}, por ${r.cause}` }),
      h('td', { class: 'num', text: String(r.fathoms) }),
      h('td', { class: 'num', text: String(r.score) }),
    ),
  );
  return openModal({
    title: 'Registros',
    wide: true,
    body: [
      records.length
        ? h('table', { class: 'records' }, h('thead', {}, h('tr', {}, h('th', { class: 'num', text: '#' }), h('th', { text: 'Quem' }), h('th', { text: 'Fim' }), h('th', { class: 'num', text: 'Braças' }), h('th', { class: 'num', text: 'Pontos' }))), h('tbody', {}, rows))
        : h('p', { class: 'lead-in', text: 'Ninguém desceu ainda neste navegador. As descidas terminadas ficam anotadas aqui.' }),
    ],
    actions: [{ label: 'Fechar', key: 'Escape', keyLabel: 'Esc', primary: true }],
  });
}

export function showGameOver(game, { onNew, onSame, onTitle }) {
  const s = game.summary();
  const won = s.result === 'won';
  const ending = won ? ENDINGS[s.ending] : null;
  const accuracy = s.shots ? `${s.hits} de ${s.shots} (${Math.round((s.hits / s.shots) * 100)}%)` : 'nenhum tiro';
  const head = won
    ? h('div', { class: 'epitaph' }, h('p', { class: 'glyph', text: '¤' }), h('div', { class: 'prose' }, ending.text.map((text) => h('p', { text }))))
    : h(
        'div',
        { class: 'epitaph dead' },
        h('p', { class: 'glyph', text: '@' }),
        h('p', { text: `${s.name} ficou em ${s.place}, a ${s.fathoms} braças. Causa: ${s.cause}.` }),
      );
  return openModal({
    title: won ? ending.title : 'A chama se apagou',
    body: [
      head,
      facts([
        ['Pontos', s.score],
        ['Descida', `${s.depth} de ${MAX_DEPTH}`],
        ['Nível', s.level],
        ['Turnos', s.turns],
        ['Criaturas abatidas', s.kills],
        ['Tiros certos', accuracy],
        ['Garrafas lidas', `${s.bottles} de ${BOTTLES.length}`],
        ['Semente', s.seed],
      ]),
    ],
    actions: [
      { label: 'Nova descida', key: 'Enter', keyLabel: '↵', primary: true, run: onNew },
      { label: 'Mesma semente', run: onSame },
      { label: 'Tela de título', run: onTitle },
    ],
    row: true,
    dismissible: false,
  });
}
