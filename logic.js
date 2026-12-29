import { EX, LOADS, DAYS, OLD_DAYS } from './data.js';

export const ESFORCOS = ['facil', 'ponto', 'limite'];
export const round = n => Math.round(n * 100) / 100;
export const fmt = n => n == null ? '' : String(round(n)).replace('.', ',');
export const dataOk = d => /^\d{4}-\d{2}-\d{2}$/.test(d);
export const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function weekStart(d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - (x.getDay() + 6) % 7);
  return localDate(x);
}
export const temEx = id => typeof id === 'string' && Object.hasOwn(EX, id);
export const slotEx = (slot, swaps) => temEx(swaps[slot.id]) ? swaps[slot.id] : slot.ex;
// Ordem dos exercícios de um dia: a salva, sem id estranho ou repetido, mais os que faltarem no fim.
export function ordemDe(slots, ids) {
  const ok = [...new Set(Array.isArray(ids) ? ids : [])].map(id => slots.find(s => s.id === id)).filter(Boolean);
  return [...ok, ...slots.filter(s => !ok.includes(s))];
}
// Só peso do corpo e halteres podem ser feitos com carga zero.
export const aceitaZero = ex => ['corpo', 'halter'].includes(ex.carga);
const rirMin = exId => EX[exId].lombar ? 3 : 1;

// Quando a dor pede cuidado: 'hoje' (5 ou mais, ou 2 pontos acima do treino anterior),
// 'anterior' (subiu 2 ou mais durante o último treino) ou null.
export function painWorse(painNow, sessions) {
  const last = sessions.at(-1);
  if (painNow >= 5 || (last && painNow - last.painBefore >= 2)) return 'hoje';
  return last?.painAfter != null && last.painAfter - last.painBefore >= 2 ? 'anterior' : null;
}

// Há quantos treinos seguidos, com a mesma carga, o exercício não rende mais que antes.
// Não contam os treinos incompletos nem os de dor, em que a orientação era ir leve. Mudar a carga recomeça a conta.
const TRAVOU = 3;
function semAvanco(slot, exId, sessions) {
  const rendeu = [];
  for (let i = sessions.length - 1; i >= 0; i--) {
    const s = sessions[i], e = s.entries.find(e => e.slot === slot.id && e.ex === exId);
    if (!e || e.sets.length < slot.series || painWorse(s.painBefore, sessions.slice(0, i))) continue;
    const sets = e.sets.slice(0, slot.series), w = maior(sets);
    if (rendeu.length && w !== rendeu[0].w) break;
    rendeu.unshift({ w, total: sets.reduce((a, x) => a + (x.w + 1) * x.r, 0) }); // +1: sem carga, valem as repetições
  }
  const melhor = Math.max(...rendeu.map(x => x.total));
  return rendeu.length - 1 - rendeu.findIndex(x => x.total === melhor);
}
// Tira cerca de 10%, em passos do equipamento. Se um passo já tira mais de 20%, não há o que reduzir.
function aliviar(w, inc) {
  const to = round(w - inc * Math.max(1, Math.round(w * .1 / inc)));
  return to > 0 && to >= w * .8 ? to : null;
}

// Séries leves antes da primeira do treino: 40% e 80% da carga, no passo do equipamento. null se não há o que calcular.
const BARRA = 20;
export function aquecer(exId, w) {
  const ex = EX[exId], { inc } = LOADS[ex.carga];
  if (!w || ex.tempo || ex.carga === 'corpo') return null;
  const s = [.4, .8].map(p => round(Math.round(w * p / inc) * inc)).map(v => ex.carga === 'barra' && v < BARRA ? { w: BARRA, r: 6, barra: true } : { w: v, r: 6 })
    .filter((x, i, t) => x.w > 0 && x.w < w && t.findIndex(y => y.w === x.w) === i);
  return s.length ? s : null;
}

const maior = sets => Math.max(...sets.map(s => s.w)), menor = sets => Math.min(...sets.map(s => s.w));
// Progressão dupla: parte da maior carga da última vez, e só sobe quando todas as séries chegam ao topo com ela
// e com a reserva mínima. Em dia de dor, vale a menor carga.
export function suggest(slot, exId, sessions, { incs = {}, painNow = 0 } = {}) {
  const ex = EX[exId], load = LOADS[ex.carga], inc = incs[exId] || load.inc;
  let entry = null;
  for (let i = sessions.length - 1; i >= 0 && !entry; i--) {
    const e = sessions[i].entries.find(e => e.slot === slot.id && e.ex === exId);
    if (e && e.sets.length) entry = e;
  }
  if (!entry) { // mesmo exercício feito em outro dia: serve de referência, não de progressão
    for (let i = sessions.length - 1; i >= 0; i--) {
      const e = sessions[i].entries.find(e => e.ex === exId && e.sets.length);
      if (e) return painWorse(painNow, sessions) ? { kind: 'pain', w: menor(e.sets) } : { kind: 'ref', w: maior(e.sets) };
    }
    return { kind: 'first', w: null };
  }
  // r: repetições da primeira série feita com a carga sugerida, para preencher o campo.
  const sets = entry.sets, dor = painWorse(painNow, sessions), w = dor ? menor(sets) : maior(sets), r = sets.find(s => s.w === w).r;
  if (dor) return { kind: 'pain', w, r };
  // A carga maior não rendeu o mínimo de repetições, mas outra rendeu: volta para a que rendeu.
  const naFaixa = sets.filter(s => s.r >= slot.min);
  if (naFaixa.length && maior(naFaixa) < w) return { kind: 'down', w, to: maior(naFaixa) };
  if (sets.length - naFaixa.length > sets.length / 2) {
    const to = round(Math.max(0, w - inc));
    return w > 0 && (to > 0 || aceitaZero(ex)) ? { kind: 'down', w, to } : { kind: 'low', w };
  }
  const top = sets.length >= slot.series && sets.every(s => s.w === w && s.r >= slot.max);
  const n = semAvanco(slot, exId, sessions), travada = n >= TRAVOU && { kind: 'stall', w, to: aliviar(w, inc) ?? undefined, r, n };
  if (!top) return travada || { kind: 'hold', w, r };
  // Treinos novos guardam um esforço por exercício; os antigos, a reserva (rir) de cada série.
  const limite = entry.esforco ? entry.esforco === 'limite' : sets.some(s => s.rir === null || s.rir < rirMin(exId));
  if (!ex.tempo && limite) return travada || { kind: 'effort', w, r };
  // Saiu do "Como foi?" sem responder: na dúvida, a carga não sobe.
  if (!ex.tempo && !entry.esforco && sets.some(s => s.rir === undefined)) return { kind: 'unrated', w, r };
  if (ex.tempo && ex.carga === 'corpo') return { kind: 'timecap', w, r };
  const to = round(w + inc);
  if (load.max && to > load.max) return { kind: 'cap', w, r };
  return { kind: 'up', w, to };
}

const add = (acc, exId, n) => { for (const [m, k] of Object.entries(EX[exId].m)) acc[m] = (acc[m] || 0) + k * n; };
export function plannedVolume(swaps) {
  const v = {};
  DAYS.forEach(d => d.slots.forEach(s => add(v, slotEx(s, swaps), s.series)));
  return v;
}
export function doneVolume(sessions, since) {
  const v = {};
  sessions.filter(s => s.date >= since).forEach(s => s.entries.forEach(e => add(v, e.ex, e.sets.length)));
  return v;
}

export const num = (x, lo, hi) => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;
export const okUrl = u => { try { return new URL(u).protocol === 'https:'; } catch { return false; } };
// Reconstrói um backup só com campos conhecidos; lança erro se não for um backup válido.
export const NOTA_MAX = 200;
export const notasOk = o => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => temEx(k) && typeof v === 'string' && v.trim() && v.length <= NOTA_MAX));

export function readBackup(raw) {
  if (!raw || raw.app !== 'anilha' || !Array.isArray(raw.sessions)) throw new Error('formato');
  const slots = new Set(DAYS.flatMap(d => d.slots.map(s => s.id)));
  const pick = (o, ok) => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => ok(k, v)));
  const sessions = raw.sessions.map(s => {
    if (!dataOk(s.date) || !(DAYS.some(d => d.id === s.day) || Object.hasOwn(OLD_DAYS, s.day)) || !Array.isArray(s.entries)) throw new Error('treino');
    return {
      id: String(s.id), date: s.date, day: s.day,
      painBefore: num(s.painBefore, 0, 10) ? s.painBefore : 0, painAfter: num(s.painAfter, 0, 10) ? s.painAfter : null,
      entries: s.entries.filter(e => /^[A-Z]{2}\d{1,2}$/.test(e.slot) && temEx(e.ex) && Array.isArray(e.sets)).map(e => ({
        slot: e.slot, ex: e.ex,
        sets: e.sets.filter(x => num(x.w, 0, 2000) && num(x.r, 1, 1000)).map(x => ({ w: x.w, r: x.r, ...('rir' in x ? { rir: num(x.rir, 0, 4) ? x.rir : null } : {}) })),
        ...(ESFORCOS.includes(e.esforco) ? { esforco: e.esforco } : {}),
      })),
    };
  }).sort((a, b) => a.date.localeCompare(b.date));
  return {
    sessions,
    swaps: pick(raw.swaps, (k, v) => slots.has(k) && temEx(v)),
    ordem: Object.fromEntries(DAYS.filter(d => Array.isArray(raw.ordem?.[d.id])).map(d => [d.id, ordemDe(d.slots, raw.ordem[d.id]).map(s => s.id)])),
    links: pick(raw.links, (k, v) => temEx(k) && okUrl(v)),
    incs: pick(raw.incs, (k, v) => temEx(k) && num(v, .25, 50)),
    ...(raw.notas ? { notas: notasOk(raw.notas) } : {}), // backup de antes das anotações: ficam as que já existem
  };
}
