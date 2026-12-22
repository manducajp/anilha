// Peças pequenas usadas por todas as telas. Só texto e HTML, sem estado.
import { fmt } from './logic.js';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const plural = (n, um, varios) => `${fmt(n)} ${n === 1 ? um : varios}`;
export const dataCurta = d => d.slice(0, 10).split('-').reverse().slice(0, 2).join('/');
export const relogio = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
export const serieTxt = (ex, s) => {
  const r = ex.tempo ? `${s.r} s` : plural(s.r, 'repetição', 'repetições');
  return s.w ? `${fmt(s.w)} kg, ${r}` : r;
};


export const botao = (act, texto, { v = '', classe = '', id = '', extra = '' } = {}) =>
  `<button type="button" data-act="${act}"${v !== '' ? ` data-v="${esc(v)}"` : ''}${id ? ` id="${id}"` : ''}${classe ? ` class="${classe}"` : ''} ${extra}>${texto}</button>`;

export const escolhas = (act, itens) => `<div class="escolhas">${itens.map(i =>
  botao(act, `<b>${esc(i.nome)}</b>${i.sub ? `<span>${esc(i.sub)}</span>` : ''}`, { v: i.id })).join('')}</div>`;

// Campo numérico com - e +. O mesmo desenho serve à tela de exercício e à correção.
export function campo({ id, act, rotulo, nota = '', valor, menos, mais }) {
  return `<div class="campo"><label for="${id}"><b>${rotulo}</b>${nota ? ` <span>${esc(nota)}</span>` : ''}</label>
    <div class="passo">
      ${botao(act, '−', { v: '-1', id: `${id}-menos`, extra: `aria-label="${menos}"` })}
      <input id="${id}" inputmode="decimal" autocomplete="off" enterkeyhint="done" placeholder="?" value="${esc(valor)}" aria-describedby="${id}-erro">
      ${botao(act, '+', { v: '1', id: `${id}-mais`, extra: `aria-label="${mais}"` })}
    </div><p class="erro" id="${id}-erro" role="alert"></p></div>`;
}
export function mostrarErro(id, msg) {
  const el = document.getElementById(id), p = document.getElementById(`${id}-erro`);
  if (!el) return;
  p.textContent = msg;
  if (msg) { el.setAttribute('aria-invalid', 'true'); el.focus(); el.select(); } else el.removeAttribute('aria-invalid');
}
