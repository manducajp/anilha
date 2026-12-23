// Semana, Evolução, Mais e Ciência.
import { esc, plural, dataCurta, marcaTxt, botao } from './ui.js';
import { corpo } from './figuras.js';
import { fmt } from './logic.js';
import { STUDIES } from './data.js';

/* ---------- Semana ---------- */
export function semana(s, abertos) {
  const quanto = m => m.previstas ? Math.min(1, m.feitas / m.previstas) : m.feitas ? 1 : 0;
  return `<h1 tabindex="-1">Sua semana</h1>
    <p class="miudo">Quanto mais azul, mais perto do previsto.</p>
    ${corpo(Object.fromEntries(s.musculos.map(m => [m.id, quanto(m)])))}
    <h2>Séries por músculo</h2>
    <ul class="volume">${s.musculos.map(m => `<li><a href="${esc(m.url)}" target="_blank" rel="noopener">${esc(m.nome)}</a><i aria-hidden="true" style="--v:${Math.round(quanto(m) * 100)}%"></i><span class="num">${fmt(m.feitas)} de ${fmt(m.previstas)}</span></li>`).join('')}</ul>
    <p class="miudo">Quando o músculo só ajuda no exercício, cada série conta meia.</p>
    <h2>Treinos da semana</h2>
    ${s.dias.map(d => `<details class="dia" data-dia="${esc(d.id)}" ${abertos.has(d.id) ? 'open' : ''}><summary><i class="disco ${esc(d.id)}" aria-hidden="true"></i><span><b>${esc(d.dia)}</b>${esc(d.nome)}</span></summary>
      <ul class="lista">${d.exercicios.map(e => `<li>${botao('trocaSemana', `<b>${esc(e.nome)}</b><span>${esc(e.faixa)}</span><em>Trocar</em>`, { v: e.slotId, id: `sem-${e.slotId}` })}</li>`).join('')}</ul></details>`).join('')}`;
}

/* ---------- Gráfico: uma série, um eixo, tabela ao lado ---------- */
function escala(lo, hi) {
  const bruto = Math.max(hi - lo, 1) / 3, pot = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 5, 10].map(k => k * pot).find(p => p >= bruto);
  const a = Math.max(0, Math.floor(lo / passo) * passo), b = Math.max(a + passo, Math.ceil(hi / passo) * passo);
  return Array.from({ length: Math.round((b - a) / passo) + 1 }, (_, i) => a + i * passo);
}
// pts: [{data, y, dito}] (dito = texto do ponto); cab: cabeçalhos e linhas da tabela
export function grafico(id, pts, rotulo, cab, linhas, marcas) {
  const W = 340, H = 190, L = 34, R = 12, T = 12, B = 28;
  const ticks = marcas || escala(Math.min(...pts.map(p => p.y)), Math.max(...pts.map(p => p.y)));
  const lo = ticks[0], hi = ticks.at(-1), t = pts.map(p => new Date(`${p.data.slice(0, 10)}T12:00`).getTime()), vao = t.at(-1) - t[0];
  const x = i => pts.length === 1 ? (L + W - R) / 2 : L + 6 + (vao ? (t[i] - t[0]) / vao : i / (pts.length - 1)) * (W - L - R - 12);
  const y = v => H - B - (v - lo) / (hi - lo) * (H - T - B), u = pts.at(-1);
  return `<figure class="grafico" data-pts="${esc(JSON.stringify(pts.map((p, i) => [x(i), y(p.y), p.dito])))}">
    <p class="ponto num" id="${id}">${esc(u.dito)}</p>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(rotulo)}. Valores na tabela abaixo.">
      ${ticks.map(v => `<line class="grade" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`).join('')}
      <line class="mira" y1="${T}" y2="${H - B}" x1="${x(pts.length - 1)}" x2="${x(pts.length - 1)}"/>
      <polyline points="${pts.map((p, i) => `${x(i)},${y(p.y)}`).join(' ')}"/>
      ${pts.length <= 20 ? pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.y)}" r="4"/>`).join('') : ''}
      <circle class="alvo" cx="${x(pts.length - 1)}" cy="${y(u.y)}" r="6"/>
      <text x="${pts.length === 1 ? x(0) : L}" y="${H - 6}" ${pts.length === 1 ? 'text-anchor="middle"' : ''}>${dataCurta(pts[0].data)}</text>${pts.length > 1 ? `<text x="${W - R}" y="${H - 6}" text-anchor="end">${dataCurta(u.data)}</text>` : ''}
    </svg>
    <details><summary>Ver em tabela</summary><table><thead><tr>${cab.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${linhas.slice().reverse().map(l => `<tr>${l.map(c => `<td class="num">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></details></figure>`;
}

/* ---------- Evolução ---------- */
// O traço do cartão: só a direção da carga. Os números estão no gráfico que o toque abre.
function traco(vs) {
  const u = vs.slice(-12), lo = Math.min(...u), vao = Math.max(...u) - lo;
  const xy = u.map((v, i) => [u.length === 1 ? 52 : 4 + i * 96 / (u.length - 1), vao ? 38 - (v - lo) / vao * 32 : 22]), p = xy.map(q => q.map(fmtP).join(' ')).join('L');
  return `<svg class="traco" viewBox="0 0 104 44" aria-hidden="true">${u.length > 1 ? `<path class="area" d="M4 44L${p}L100 44Z"/><path d="M${p}"/>` : ''}<circle cx="${xy.at(-1)[0]}" cy="${xy.at(-1)[1]}" r="4.5"/></svg>`;
}
const fmtP = n => Math.round(n * 10) / 10;
const classeDia = id => ['SA', 'IA', 'SB', 'SC'].includes(id) ? id : 'antigo';

function mural(m) {
  const n = m.semanas.flat().filter(Boolean).length;
  return `<div class="cartao"><p class="topo-cartao"><b>${plural(m.total, 'treino', 'treinos')} desde ${dataCurta(m.desde)}</b><span>últimas 12 semanas</span></p>
    <div class="mural" role="img" aria-label="${plural(n, 'treino', 'treinos')} nas últimas 12 semanas">${m.semanas.map(s => s.map(d => `<i class="${d ? `feito ${classeDia(d)}` : ''}"></i>`).join('')).join('')}</div></div>`;
}

export function folhaEvolucao(c, hist) {
  const un = { kg: ['Maior carga por treino, em kg', 'kg'], s: ['Maior tempo por treino, em segundos', 's'], reps: ['Mais repetições por treino', 'reps'] }[hist?.unidade] || ['Evolução', hist?.unidade ?? ''];
  const pts = hist.pontos.map(q => ({ data: q.data, y: q.valor, dito: `${dataCurta(q.data)}: ${fmt(q.valor)} ${un[1]}${un[1] === 'kg' ? ` × ${q.reps}` : ''}` }));
  const comReps = un[1] === 'kg';
  return `<div class="cabeca"><h2 id="folha-titulo" tabindex="-1" autofocus>${esc(c.nome)}</h2>${botao('fechar', 'Fechar', { classe: 'texto' })}</div>
    <p>Melhor marca: <b>${marcaTxt(c.melhor)}</b></p>
    <p class="miudo">${un[0]}</p>${grafico('g-carga', pts, un[0], comReps ? ['Dia', 'Carga', 'Repetições'] : ['Dia', un[1] === 's' ? 'Tempo' : 'Repetições'], hist.pontos.map(q => comReps ? [dataCurta(q.data), `${fmt(q.valor)} kg`, String(q.reps)] : [dataCurta(q.data), `${fmt(q.valor)}${un[1] === 's' ? ' s' : ''}`]))}`;
}

export function evolucao(p, cartoes, m, { todas, todosEx }) {
  if (!p.sessoes.length) return `<h1 tabindex="-1">Evolução</h1><p>Seus treinos e suas melhores marcas aparecem aqui depois do primeiro treino.</p>${botao('secao', 'Ir para o treino', { v: 'inicio', classe: 'contorno' })}`;
  const lista = todas ? p.sessoes : p.sessoes.slice(0, 5), exs = todosEx ? cartoes : cartoes.slice(0, 6);
  return `<h1 tabindex="-1">Evolução</h1>${mural(m)}
    <h2>Melhores marcas</h2>
    <div class="cartoes">${exs.map(c => botao('verEx', `<span>${esc(c.nome)}</span><strong>${marcaTxt(c.melhor)}</strong>${traco(c.valores)}`, { v: c.id, id: `evo-${c.id}`, classe: `cartao ${classeDia(c.day)}` })).join('')}</div>
    ${exs.length < cartoes.length ? botao('verTodosEx', `Ver os ${cartoes.length} exercícios`, { classe: 'contorno' }) : ''}
    ${p.dor.length ? `<h2>Dor na lombar antes do treino</h2><p class="miudo">0 é sem dor. 10 é a pior dor.</p>${grafico('g-dor', p.dor.map(d => ({ data: d.data, y: d.antes, dito: `${dataCurta(d.data)}: ${fmt(d.antes)} antes${d.depois == null ? '' : `, ${fmt(d.depois)} depois`}` })), 'Dor na lombar antes do treino, de 0 a 10', ['Dia', 'Antes', 'Depois'], p.dor.map(d => [dataCurta(d.data), fmt(d.antes), d.depois == null ? 'Sem registro' : fmt(d.depois)]), [0, 5, 10])}` : ''}
    <h2>Treinos feitos</h2>
    <ul class="linhas">${lista.map(s => `<li><div><b>${dataCurta(s.data)}, ${esc(s.nome)}</b><span>${plural(s.series, 'série', 'séries')}</span></div>${botao('apagarTreino', 'Apagar', { v: s.id, classe: 'texto', extra: `aria-label="Apagar treino de ${dataCurta(s.data)}"` })}</li>`).join('')}</ul>
    ${lista.length < p.sessoes.length ? botao('verTodos', `Ver todos os ${p.sessoes.length}`, { classe: 'contorno' }) : ''}`;
}

/* ---------- Mais ---------- */
export function mais(b, temTreinos, instalado) {
  const quando = b.dias == null ? 'Nenhum backup feito ainda.' : b.dias === 0 ? 'Último backup: hoje.' : `Último backup: há ${plural(b.dias, 'dia', 'dias')}.`;
  return `<h1 tabindex="-1">Mais</h1>
    <h2>Backup</h2><p>Os treinos ficam só neste celular. Guarde uma cópia para não perder nada.</p>
    <p class="${b.atrasado && temTreinos ? 'aviso' : 'miudo'}">${quando}</p>
    ${botao('exportar', 'Salvar backup', { classe: 'cheio neutro', id: 'exportar' })}
    <input id="arquivo" type="file" accept="application/json,.json" class="so-leitor"><label class="contorno" for="arquivo">Restaurar um backup</label>
    ${instalado ? '' : '<h2>Usar como aplicativo</h2><p>No menu do navegador, toque em “Adicionar à tela inicial”. Depois disso, abre até sem internet.</p>'}
    <h2>Por que este treino</h2>${botao('secao', 'Ver os estudos', { v: 'ciencia', classe: 'contorno' })}
    <h2>Quando procurar atendimento</h2><p>Pare de treinar e procure avaliação se a dor descer pela perna, formigar ou não passar.</p>
    <p><b>Vá ao pronto-socorro</b> se perder força na perna, sentir dormência na região genital ou tiver dificuldade para urinar ou evacuar.</p>
    <h2>Créditos</h2><p class="miudo creditos">Desenhos: <a href="https://github.com/everkinetic/data" target="_blank" rel="noopener">Everkinetic, de Greg Priday</a>, <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br" target="_blank" rel="noopener">CC BY-SA 4.0</a>, sem o fundo original. Mapa do corpo: <a href="https://github.com/HichamELBSI/react-native-body-highlighter" target="_blank" rel="noopener">react-native-body-highlighter</a>, MIT, © 2022 ELABBASSI Hicham. Ícones: <a href="https://phosphoricons.com" target="_blank" rel="noopener">Phosphor</a>, MIT. Letra: <a href="https://github.com/jpt/barlow" target="_blank" rel="noopener">Barlow</a>, OFL 1.1.</p>`;
}

export const ciencia = () => `<header class="barra">${botao('secao', 'Voltar', { v: 'mais', classe: 'texto' })}</header><h1 tabindex="-1">Ciência</h1>
  <p>De onde vem cada regra e até onde ela vai.</p>
  ${STUDIES.map(s => `<article class="estudo"><h2>${esc(s.regra)}</h2><p>${esc(s.base)}</p>${s.limite ? `<p class="miudo">Limite: ${esc(s.limite)}</p>` : ''}<a href="https://doi.org/${esc(s.doi)}" target="_blank" rel="noopener">${esc(s.ref)}</a></article>`).join('')}
  <article class="estudo"><h2>Regras práticas, sem estudo direto</h2><ul><li>Faixas de repetições e tempos de descanso.</li><li>Subir a carga quando todas as séries chegam ao topo da faixa.</li><li>Parar com 3 repetições sobrando no que exige a lombar.</li><li>Não subir carga quando a dor piora.</li></ul></article>
  <p class="miudo">Estudos localizados no PubMed. Divisão muscular baseada no MuscleWiki, sem vínculo com o site.</p>`;
