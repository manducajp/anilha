import { EX, LOADS, DAYS, OLD_DAYS } from './data.js';

export const round = n => Math.round(n * 100) / 100;
export const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function weekStart(d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - (x.getDay() + 6) % 7);
  return localDate(x);
}
export const slotEx = (slot, swaps) => EX[swaps[slot.id]] ? swaps[slot.id] : slot.ex;
export const rirMin = exId => EX[exId].lombar ? 3 : 1;

// Dor "piorou": 2 pontos ou mais acima do treino anterior, 2 ou mais durante o último, ou 5+ hoje.
export function painWorse(painNow, sessions) {
  const last = sessions[sessions.length - 1];
  if (painNow >= 5) return true;
  if (!last) return false;
  return painNow - last.painBefore >= 2 || (last.painAfter != null && last.painAfter - last.painBefore >= 2);
}

// Progressão dupla: só sobe a carga quando todas as séries chegam ao topo com a reserva mínima.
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
      if (e) { const w = Math.min(...e.sets.map(s => s.w)); return { kind: painWorse(painNow, sessions) ? 'pain' : 'ref', w }; }
    }
    return { kind: 'first', w: null };
  }
  const sets = entry.sets, w = Math.min(...sets.map(s => s.w));
  if (painWorse(painNow, sessions)) return { kind: 'pain', w };
  if (sets.filter(s => s.r < slot.min).length > sets.length / 2)
    return w > 0 ? { kind: 'down', w, to: round(Math.max(0, w - inc)) } : { kind: 'low', w };
  const top = sets.length >= slot.series && sets.every(s => s.r >= slot.max);
  if (!top) return { kind: 'hold', w };
  if (!ex.tempo && sets.some(s => s.rir < rirMin(exId))) return { kind: 'effort', w };
  if (ex.tempo && ex.carga === 'corpo') return { kind: 'timecap', w };
  const to = round(w + inc);
  if (load.max && to > load.max) return { kind: 'cap', w };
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

const num = (x, lo, hi) => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;
export const okUrl = u => { try { return new URL(u).protocol === 'https:'; } catch { return false; } };
// Reconstrói um backup só com campos conhecidos; lança erro se não for um backup válido.
export function readBackup(raw) {
  if (!raw || raw.app !== 'anilha' || !Array.isArray(raw.sessions)) throw new Error('formato');
  const slots = new Set(DAYS.flatMap(d => d.slots.map(s => s.id)));
  const pick = (o, ok) => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => ok(k, v)));
  const sessions = raw.sessions.map(s => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s.date) || !(DAYS.some(d => d.id === s.day) || Object.hasOwn(OLD_DAYS, s.day)) || !Array.isArray(s.entries)) throw new Error('treino');
    return {
      id: String(s.id), date: s.date, day: s.day,
      painBefore: num(s.painBefore, 0, 10) ? s.painBefore : 0, painAfter: num(s.painAfter, 0, 10) ? s.painAfter : null,
      entries: s.entries.filter(e => /^[A-Z]{2}\d{1,2}$/.test(e.slot) && EX[e.ex] && Array.isArray(e.sets)).map(e => ({
        slot: e.slot, ex: e.ex,
        sets: e.sets.filter(x => num(x.w, 0, 2000) && num(x.r, 1, 1000)).map(x => ({ w: x.w, r: x.r, rir: num(x.rir, 0, 4) ? x.rir : null })),
      })),
    };
  }).sort((a, b) => a.date.localeCompare(b.date));
  return {
    sessions,
    swaps: pick(raw.swaps, (k, v) => slots.has(k) && !!EX[v]),
    links: pick(raw.links, (k, v) => !!EX[k] && okUrl(v)),
    incs: pick(raw.incs, (k, v) => !!EX[k] && num(v, .25, 50)),
  };
}
