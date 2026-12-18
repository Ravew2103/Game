// Atalhos para montar elementos sem biblioteca.

/**
 * Cria um elemento. `attrs` aceita atributos comuns, `class`, `text` e ouvintes
 * (`onclick`, …). Filhos nulos ou falsos são ignorados.
 * @returns {HTMLElement}
 */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'text') el.textContent = value;
    else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child);
  }
  return el;
}

export const $ = (id) => document.getElementById(id);

/** Primeira letra maiúscula. */
export const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1);
