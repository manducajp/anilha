// Desenhos dos exercícios e mapa do corpo. Só HTML, sem estado.
import { EX, MUSCLES } from './data.js';
import { FRENTE, COSTAS } from './corpo-formas.js';

// Cada um tem duas poses em desenhos/. Ficam de fora os que contrariam a dica do exercício ou não mostram
// o movimento inteiro: crossover (tronco curvado), flexora (lombar arqueada) e subida no banco (sem a subida).
export const DESENHOS = ['agach_smith', 'barra_fixa', 'crucifixo', 'elev_lateral', 'extensora', 'leg_press', 'pant_leg', 'prancha_lateral',
  'puxada_supinada', 'remada_baixa', 'rosca_halteres', 'rosca_inclinada', 'rosca_polia', 'supino_halteres', 'supino_incl_halteres',
  'supino_incl_smith', 'supino_reto', 'supino_smith', 'triceps_polia', 'triceps_unilateral'];

const GRUPO = { chest: 'peito', 'upper-back': 'costas', quadriceps: 'quadriceps', hamstring: 'posteriores', gluteal: 'gluteos',
  biceps: 'biceps', triceps: 'triceps', calves: 'panturrilha', abs: 'abdomen', obliques: 'abdomen' };

const parte = (d, grupo, v, corte = '') => grupo
  ? `<path class="musculo" style="--v:${Math.round(Math.min(1, v[grupo] || 0) * 100)}%${corte}" d="${d}"/>` : `<path d="${d}"/>`;
const lado = (formas, vista, v) => `<svg viewBox="${vista}">${formas.map(([nome, ds]) => ds.map((d, i) => {
  if (nome !== 'deltoids') return parte(d, GRUPO[nome], v);
  if (formas === COSTAS) return parte(d, 'delt_post', v);
  // De frente, o ombro é uma forma só: a metade de fora é o deltoide lateral, a de dentro, o anterior.
  const [fora, dentro] = i ? ['0 0 0 50%', '0 50% 0 0'] : ['0 50% 0 0', '0 0 0 50%'];
  return parte(d, 'delt_lat', v, `;clip-path:inset(${fora})`) + parte(d, 'delt_ant', v, `;clip-path:inset(${dentro})`);
}).join('')).join('')}</svg>`;

// v: quanto pintar cada grupo, de 0 a 1.
export const corpo = v => `<div class="corpo" aria-hidden="true">${lado(FRENTE, '40 90 644 1300', v)}${lado(COSTAS, '764 90 644 1300', v)}</div>`;

const pose = (id, n) => { const u = `url(desenhos/${id}-${n}.svg)`; return `<i style="-webkit-mask-image:${u};mask-image:${u}"></i>`; };

// O movimento em duas poses ou, sem desenho, os músculos trabalhados.
export function figura(exId, classe = '') {
  const tem = DESENHOS.includes(exId), { nome, m } = EX[exId];
  const dito = tem ? `Desenho de ${nome.toLowerCase()}` : `Músculos trabalhados: ${Object.keys(m).map(k => MUSCLES[k].nome.toLowerCase()).join(', ')}`;
  return `<div class="figura ${classe}" role="img" aria-label="${dito}"><div class="${tem ? 'poses' : 'mapa'}">${tem ? pose(exId, 1) + pose(exId, 2) : corpo(m)}</div></div>`;
}
