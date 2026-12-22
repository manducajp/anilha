import { DAYS, OLD_DAYS, EX, LOADS, MUSCLES, STUDIES } from './data.js';
import { suggest, slotEx, rirMin, painWorse, plannedVolume, doneVolume, weekStart, localDate, readBackup, okUrl, round } from './logic.js';

const KEY = 'anilha';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => String(round(n)).replace('.', ',');
const parse = s => { const t = String(s).trim().replace(',', '.'); return t === '' ? NaN : Number(t); };
const br = d => d.split('-').reverse().slice(0, 2).join('/');

const blank = () => ({ sessions: [], swaps: {}, links: {}, incs: {}, draft: null, backup: null });
let loadError = false;
let st = blank();
try { st = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
catch { loadError = true; }
const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(st)); return true; }
  catch { alert('Não foi possível gravar no celular. Exporte um backup e libere espaço.'); return false; }
};

let tab = 'hoje', open = null, chosenDay = null, evoEx = null, timer = null, wake = null;
const dayOf = id => DAYS.find(d => d.id === id);
const dayName = id => dayOf(id)?.nome ?? OLD_DAYS[id] ?? 'Treino';
const today = () => DAYS.find(d => d.dow === new Date().getDay());
const nextDay = () => { const n = new Date().getDay(); return DAYS.find(d => d.dow > n) || DAYS[0]; };
const exOf = slot => st.draft?.entries[slot.id]?.sets.length ? st.draft.entries[slot.id].ex : slotEx(slot, st.swaps);
const setsOf = slot => st.draft?.entries[slot.id]?.sets || [];
const sug = slot => suggest(slot, exOf(slot), st.sessions, { incs: st.incs, painNow: st.draft?.painBefore ?? 0 });
const unit = ex => ex.tempo ? 's' : 'reps';
const range = (slot, ex) => `${slot.series} × ${slot.min}-${slot.max}${ex.tempo ? ' s' : ''}${ex.porLado ? ' por lado' : ''}`;
const mainMuscle = ex => MUSCLES[Object.keys(ex.m)[0]];
const linkOf = id => okUrl(st.links[id]) ? st.links[id] : mainMuscle(EX[id]).url;
const wTxt = (ex, w) => ex.carga === 'corpo' && !w ? 'peso do corpo' : `${fmt(w)} kg`;

/* ---------- Hoje ---------- */
function plates(sel) {
  const done = new Set(st.sessions.filter(s => s.date >= weekStart()).map(s => s.day));
  return `<div class="plates" role="group" aria-label="Escolher treino">${DAYS.map(d => `
    <button data-act="day" data-v="${d.id}" class="plate ${d.id}" aria-pressed="${d.id === sel}">
      <span class="disc" aria-hidden="true">${done.has(d.id) ? '✓' : ''}</span><b>${d.curto}</b><small>${d.nome}${done.has(d.id) ? ', feito' : ''}</small></button>`).join('')}</div>`;
}

function hoje() {
  if (st.draft) return treino();
  const t = today(), d = dayOf(chosenDay) || t || nextDay();
  const head = chosenDay && d !== t ? 'Fora do dia previsto' : t ? 'Treino de hoje' : `Hoje é descanso. Próximo: ${d.dia.toLowerCase()}`;
  const sets = d.slots.reduce((a, s) => a + s.series, 0);
  return `<header class="top ${d.id}"><p>${head}</p><h1>${d.nome}</h1><p>${d.slots.length} exercícios, ${sets} séries, até 60 min</p>${d.foco ? `<p>${d.foco}</p>` : ''}</header>
    ${loadError ? '<p class="alert">Os dados gravados neste celular não puderam ser lidos. Importe um backup em Evolução.</p>' : ''}
    ${plates(d.id)}
    <section class="card"><h2 id="pq">Como está a lombar agora?</h2><p class="muted">0 é sem dor, 10 é a pior dor possível.</p>
      ${scale('start')}<p class="muted">Toque no número para começar o treino.</p></section>
    <ol class="list">${d.slots.map(s => { const e = EX[slotEx(s, st.swaps)]; return `<li><span>${e.nome}</span><span class="num">${range(s, e)}</span></li>`; }).join('')}</ol>`;
}
const scale = act => `<div class="scale" role="group" aria-label="Dor de 0 a 10">${Array.from({ length: 11 }, (_, i) => `<button data-act="${act}" data-v="${i}">${i}</button>`).join('')}</div>`;

const SUG = {
  first: () => ['Primeira vez', 'Escolha uma carga que deixe 2 ou 3 repetições sobrando no fim da série.'],
  ref: (s, sl, ex) => ['Referência de outro dia', `Você já usou ${wTxt(ex, s.w)} neste exercício. Ajuste para ficar entre ${sl.min} e ${sl.max}${ex.tempo ? ' s' : ' repetições'}.`],
  up: s => ['Hora de subir', `Você completou todas as séries no topo da faixa com ${fmt(s.w)} kg.`],
  hold: (s, sl, ex) => ['Mantenha a carga', `Na última vez: ${wTxt(ex, s.w)}. Suba as repetições até ${sl.max}${ex.tempo ? ' s' : ''} em todas as séries.`],
  effort: s => ['Mantenha a carga', 'Você chegou ao topo, mas perto demais da falha. Repita com mais folga antes de subir.'],
  down: s => ['Vale reduzir', `Na última vez, a maioria das séries com ${fmt(s.w)} kg ficou abaixo da faixa.`],
  low: () => ['Ainda pesado', 'A maioria das séries ficou abaixo da faixa. Troque por uma versão mais leve.'],
  cap: s => ['Halteres no limite', `Você já domina ${fmt(s.w)} kg. Desça em 3 segundos ou troque o exercício.`],
  timecap: () => ['Tempo máximo atingido', 'Troque por uma variação mais difícil em vez de segurar por mais tempo.'],
  pain: s => ['Sem aumento hoje', `Sua dor lombar subiu. Use no máximo ${fmt(s.w)} kg e reduza se incomodar.`],
};

function treino() {
  const d = dayOf(st.draft.day);
  const total = d.slots.reduce((a, s) => a + s.series, 0), done = d.slots.reduce((a, s) => a + setsOf(s).length, 0);
  return `<header class="top ${d.id}"><p>Treino em andamento, dor inicial ${st.draft.painBefore}</p><h1>${d.nome}</h1>
      <div class="prog" role="progressbar" aria-label="Séries feitas" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${Math.min(done, total)}"><i style="width:${Math.min(100, done / total * 100)}%"></i></div><p class="num">${done} de ${total} séries</p></header>
    ${painWorse(st.draft.painBefore, st.sessions) ? '<p class="alert"><b>A dor lombar subiu.</b> Hoje não há aumento de carga. Nos exercícios marcados com “exige a lombar”, prefira a troca. Se a dor descer pela perna, ou vier com dormência ou fraqueza, não treine e procure avaliação.</p>' : ''}
    ${d.slots.map(card).join('')}
    <button class="primary" data-act="finish" ${done ? '' : 'disabled'}>Concluir treino</button>
    <button class="quiet" data-act="discard">Descartar treino</button>`;
}

function card(slot, i) {
  const id = exOf(slot), ex = EX[id], sets = setsOf(slot), isOpen = open === slot.id, full = sets.length >= slot.series;
  const head = `<button class="exhead" data-act="open" data-v="${slot.id}" aria-expanded="${isOpen}"><span><b>${ex.nome}</b><small>${range(slot, ex)}${ex.lombar ? ', exige a lombar' : ''}</small></span><span class="count ${full ? 'ok' : ''}">${full ? '✓ ' : ''}${sets.length}/${slot.series}</span></button>`;
  if (!isOpen) return `<section class="ex">${head}</section>`;
  const g = sug(slot), [t, msg] = SUG[g.kind](g, slot, ex), inp = st.draft.inputs[slot.id] || {};
  const w = inp.w ?? (g.w != null ? fmt(g.w) : ex.carga === 'corpo' ? '0' : ''), r = inp.r ?? (sets.at(-1)?.r ?? slot.min);
  const pick = g.to != null && !sets.length ? `<div class="row"><button data-act="setw" data-s="${slot.id}" data-v="${g.to}" aria-pressed="${parse(w) === g.to}">Usar ${fmt(g.to)} kg</button><button data-act="setw" data-s="${slot.id}" data-v="${g.w}" aria-pressed="${parse(w) === g.w}">Manter ${fmt(g.w)} kg</button></div>` : '';
  return `<section class="ex open">${head}<div class="body">
    ${sets.length && g.kind !== "pain" ? "" : `<div class="sug"><b>${t}.</b> ${msg}${pick}</div>`}
    <p>${ex.dica}</p>
    ${i === 0 && !sets.length ? '<p class="muted">Aquecimento: 2 séries leves deste exercício antes de começar a contar.</p>' : ''}
    ${slot.nota ? `<p class="muted">${slot.nota}</p>` : ''}
    ${sets.length ? `<ol class="sets">${sets.map((s, n) => `<li><span class="num">${wTxt(ex, s.w)} × ${s.r}${ex.tempo ? ' s' : ''}</span><span class="muted">${s.rir == null ? '' : `sobravam ${s.rir === 4 ? '4 ou mais' : s.rir}`}</span><button data-act="undo" data-s="${slot.id}" data-v="${n}" aria-label="Apagar série ${n + 1}">Apagar</button></li>`).join('')}</ol>` : ''}
    <h3>${full ? 'Série extra' : `Série ${sets.length + 1} de ${slot.series}`}</h3>
    <div class="inputs">${stepper(slot, 'w', w, `Carga em kg <small>${LOADS[ex.carga].label}</small>`)}${stepper(slot, 'r', r, ex.tempo ? 'Segundos' : 'Repetições')}</div>
    ${ex.tempo ? `<button class="primary" data-act="log" data-s="${slot.id}" data-v="">Registrar série</button>` : `
    <p id="q${slot.id}"><b>Quantas repetições ainda sairiam?</b> <span class="muted">Alvo: ${rirMin(id) === 3 ? '3 ou mais' : '1 a 3'}. O toque registra a série.</span></p>
    <div class="rir" role="group" aria-labelledby="q${slot.id}">${[0, 1, 2, 3, 4].map(n => `<button data-act="log" data-s="${slot.id}" data-v="${n}" class="${n >= rirMin(id) && (n <= 3 || rirMin(id) === 3) ? 'alvo' : ''}">${n === 4 ? '4+' : n}</button>`).join('')}</div>`}
    <div class="row"><button data-act="swap" data-s="${slot.id}" class="${g.kind === 'pain' && ex.lombar ? 'strong' : ''}">Trocar</button><a class="btn" href="${esc(linkOf(id))}" target="_blank" rel="noopener">Ver no MuscleWiki</a></div>
  </div></section>`;
}
const stepper = (slot, k, v, label) => `<div class="step"><label for="${k}${slot.id}">${label}</label><div><button data-act="step" data-s="${slot.id}" data-k="${k}" data-v="-1" aria-label="Diminuir">−</button><input id="${k}${slot.id}" data-s="${slot.id}" data-k="${k}" inputmode="decimal" autocomplete="off" value="${esc(v)}"><button data-act="step" data-s="${slot.id}" data-k="${k}" data-v="1" aria-label="Aumentar">+</button></div></div>`;

/* ---------- Semana ---------- */
function semana() {
  const plan = plannedVolume(st.swaps), done = doneVolume(st.sessions, weekStart()), max = Math.max(...Object.values(plan), ...Object.values(done));
  return `<header class="top"><h1>Semana</h1><p>Superiores em três dias e inferiores em um. Quarta e fim de semana livres.</p></header>
    <section class="card"><h2>Séries por músculo</h2>
      <p class="key"><i class="k1"></i>feitas nesta semana <i class="k2"></i>previstas</p>
      <ul class="vol">${Object.entries(MUSCLES).map(([k, m]) => { const p = plan[k] || 0, f = done[k] || 0; return `<li><a href="${m.url}" target="_blank" rel="noopener">${m.nome}</a><span class="num">${fmt(f)} de ${fmt(p)}</span>
        <div class="bar" aria-hidden="true"><i class="k2" style="width:${p / max * 100}%"></i><i class="k1" style="width:${f / max * 100}%"></i></div></li>`; }).join('')}</ul>
      <p class="muted">Séries indiretas contam 0,5. O nome do músculo abre o MuscleWiki.</p></section>
    ${DAYS.map(d => `<section class="card day ${d.id}"><h2>${d.dia}: ${d.nome}</h2><ul class="prog-list">${d.slots.map(s => { const id = slotEx(s, st.swaps), e = EX[id]; return `<li><div><b>${e.nome}</b><small>${mainMuscle(e).nome}, <span class="num">${range(s, e)}</span></small></div><button data-act="swap" data-s="${s.id}" aria-label="Trocar ${e.nome}">Trocar</button></li>`; }).join('')}</ul></section>`).join('')}`;
}

/* ---------- Evolução ---------- */
function lineChart(id, pts, u, zero) {
  const W = 340, H = 170, L = 38, R = 14, T = 14, B = 26;
  const ys = pts.map(p => p.y), t = pts.map(p => new Date(p.d + 'T12:00').getTime());
  let lo = zero ? 0 : Math.min(...ys), hi = zero ? 10 : Math.max(...ys);
  if (hi === lo) { lo = Math.max(0, lo - 5); hi += 5; }
  const t0 = Math.min(...t), t1 = Math.max(...t);
  const x = i => t1 === t0 ? L + (W - L - R) * (pts.length > 1 ? i / (pts.length - 1) : .5) : L + (t[i] - t0) / (t1 - t0) * (W - L - R);
  const y = v => H - B - (v - lo) / (hi - lo) * (H - T - B);
  const ticks = [lo, (lo + hi) / 2, hi];
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolução ao longo do tempo; valores na tabela abaixo">
    ${ticks.map(v => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${fmt(Math.round(v * 10) / 10)}</text>`).join('')}
    <polyline class="line" points="${pts.map((p, i) => `${x(i)},${y(p.y)}`).join(' ')}"/>
    ${pts.map((p, i) => `<circle class="dot" cx="${x(i)}" cy="${y(p.y)}" r="4.5"/><circle class="hit" data-tip="${id}" data-text="${esc(`${br(p.d)}: ${fmt(p.y)} ${u}${p.x ? `, ${p.x}` : ''}`)}" cx="${x(i)}" cy="${y(p.y)}" r="14" tabindex="0"/>`).join('')}
    <text x="${L}" y="${H - 6}">${br(pts[0].d)}</text>${pts.length > 1 ? `<text x="${W - R}" y="${H - 6}" text-anchor="end">${br(pts.at(-1).d)}</text>` : ''}
  </svg><p class="tip num" id="${id}" aria-live="polite">${br(pts.at(-1).d)}: ${fmt(pts.at(-1).y)} ${u}${pts.at(-1).x ? `, ${esc(pts.at(-1).x)}` : ''}</p>
  <details><summary>Ver tabela</summary><table><tbody>${pts.map(p => `<tr><td>${br(p.d)}</td><td class="num">${fmt(p.y)} ${u}</td><td>${esc(p.x || '')}</td></tr>`).join('')}</tbody></table></details></div>`;
}

function evolucao() {
  const ids = [...new Set(st.sessions.flatMap(s => s.entries.map(e => e.ex)))];
  if (!ids.includes(evoEx)) evoEx = ids[0] || null;
  let chart = '<p>Conclua o primeiro treino para ver a evolução aqui.</p>', pain = '';
  if (evoEx) {
    const ex = EX[evoEx], rows = st.sessions.flatMap(s => s.entries.filter(e => e.ex === evoEx && e.sets.length).map(e => ({ d: s.date, sets: e.sets })));
    const loaded = rows.some(r => r.sets.some(x => x.w > 0));
    const pts = rows.map(r => { const best = r.sets.reduce((a, b) => (loaded ? b.w - a.w || b.r - a.r : b.r - a.r) > 0 ? b : a); return { d: r.d, y: loaded ? best.w : best.r, x: loaded ? `${best.r} ${unit(ex)}` : '' }; });
    chart = `<label for="evo">Exercício</label><select id="evo">${ids.map(i => `<option value="${i}" ${i === evoEx ? 'selected' : ''}>${EX[i].nome}</option>`).join('')}</select>
      <h3>${loaded ? 'Maior carga por treino, em kg' : ex.tempo ? 'Maior tempo por treino, em segundos' : 'Mais repetições por treino'}</h3>${lineChart('tipA', pts, loaded ? 'kg' : unit(ex))}`;
    pain = `<section class="card"><h2>Dor lombar antes do treino</h2><p class="muted">Escala de 0 a 10.</p>${lineChart('tipB', st.sessions.map(s => ({ d: s.date, y: s.painBefore, x: s.painAfter == null ? '' : `${s.painAfter} depois` })), 'antes', true)}</section>`;
  }
  const days = st.backup ? Math.floor((Date.now() - st.backup) / 864e5) : null;
  return `<header class="top"><h1>Evolução</h1><p>${st.sessions.length} ${st.sessions.length === 1 ? 'treino registrado' : 'treinos registrados'}</p></header>
    <section class="card"><h2>Carga</h2>${chart}</section>${pain}
    ${st.sessions.length ? `<section class="card"><h2>Histórico</h2><ul class="prog-list">${st.sessions.slice().reverse().slice(0, 30).map(s => `<li><div><b>${br(s.date)}, ${dayName(s.day)}</b><small>${s.entries.reduce((a, e) => a + e.sets.length, 0)} séries, dor ${s.painBefore}${s.painAfter == null ? '' : ` → ${s.painAfter}`}</small></div><button data-act="delses" data-v="${esc(s.id)}" aria-label="Apagar treino de ${br(s.date)}">Apagar</button></li>`).join('')}</ul></section>` : ''}
    <section class="card"><h2>Backup</h2><p>Seus treinos ficam só neste celular. Sem backup, perder o aparelho ou limpar o navegador apaga tudo.</p>
      <p class="${st.sessions.length && (days == null || days > 14) ? 'alert' : 'muted'}">${days == null ? 'Nenhum backup feito ainda.' : days === 0 ? 'Último backup: hoje.' : `Último backup: há ${days} ${days === 1 ? 'dia' : 'dias'}.`}</p>
      <div class="row"><button class="strong" data-act="export">Exportar backup</button><label class="btn" for="imp">Importar backup</label><input id="imp" type="file" accept="application/json,.json" class="sr"></div></section>`;
}

/* ---------- Ciência ---------- */
const ciencia = () => `<header class="top"><h1>Ciência</h1><p>De onde vem cada regra e até onde ela vai.</p></header>
  ${STUDIES.map(s => `<section class="card"><h2>${s.regra}</h2><p>${s.base}</p>${s.limite ? `<p class="muted"><b>Limite:</b> ${s.limite}</p>` : ''}<a href="https://doi.org/${s.doi}" target="_blank" rel="noopener">${s.ref}</a></section>`).join('')}
  <section class="card"><h2>O que é regra prática, não resultado de estudo</h2><ul class="plain">
    <li>Faixas de 6-10 e 10-15 repetições e tempos de descanso.</li>
    <li>Subir a carga quando todas as séries chegam ao topo da faixa.</li>
    <li>Parar a 3 repetições da falha nos exercícios que exigem a lombar.</li>
    <li>Bloquear aumentos se a dor subir 2 pontos ou chegar a 5.</li></ul></section>
  <section class="card"><h2>Quando parar e procurar atendimento</h2><p>Dor que desce pela perna, formigamento ou piora que não passa: suspenda o treino e procure avaliação.</p><p><b>Vá ao pronto-socorro</b> se houver perda de força na perna, dormência na região genital ou alteração para urinar ou evacuar.</p></section>
  <p class="muted">Estudos localizados no PubMed. Divisão muscular baseada no MuscleWiki, sem vínculo com o site.</p>`;

/* ---------- Troca ---------- */
function swapSheet(slotId) {
  const slot = DAYS.flatMap(d => d.slots).find(s => s.id === slotId), cur = exOf(slot), locked = setsOf(slot).length > 0;
  const opts = [...new Set([slot.ex, ...EX[slot.ex].alt, ...EX[cur].alt])].filter(i => i !== cur);
  $('#sheet').innerHTML = `<h2>${EX[cur].nome}</h2>
    ${locked ? '<p class="alert">Apague as séries já registradas deste exercício para trocá-lo.</p>' : `<p class="muted">A troca vale até você mudar de novo. O histórico de cada exercício é separado.</p>
    <div class="opts">${opts.map(i => `<button data-act="doswap" data-s="${slotId}" data-v="${i}"><b>${EX[i].nome}</b><small>${mainMuscle(EX[i]).nome}${EX[i].lombar ? ', exige a lombar' : ', poupa a lombar'}${i === slot.ex ? ', original do treino' : ''}</small></button>`).join('')}</div>`}
    <form data-ex="${cur}"><h3>Ajustes de ${EX[cur].nome}</h3>
      <label for="inc">Menor aumento de carga disponível, em kg</label><input id="inc" inputmode="decimal" value="${fmt(st.incs[cur] || LOADS[EX[cur].carga].inc)}">
      <label for="lnk">Link exato no MuscleWiki (opcional)</label><input id="lnk" type="url" placeholder="https://musclewiki.com/..." value="${esc(st.links[cur] || '')}">
      <p class="err" role="alert"></p>
      <div class="row"><button class="strong">Salvar ajustes</button><button type="button" data-act="close">Fechar</button></div></form>`;
  $('#sheet').showModal();
}
function finishSheet() {
  const d = dayOf(st.draft.day), miss = d.slots.reduce((a, s) => a + Math.max(0, s.series - setsOf(s).length), 0);
  $('#sheet').innerHTML = `<h2>E a lombar agora?</h2><p>${miss ? `${miss === 1 ? 'Falta 1 série' : `Faltam ${miss} séries`} do previsto. ` : ''}Toque na dor atual para salvar o treino.</p>${scale('end')}<div class="row"><button data-act="close">Voltar ao treino</button></div>`;
  $('#sheet').showModal();
}

/* ---------- Descanso ---------- */
let audio;
function startRest(sec) {
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch { /* sem som */ }
  timer = { end: Date.now() + sec * 1000 }; tick();
}
function beep() {
  navigator.vibrate?.([200, 100, 200]);
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.frequency.value = 880; g.gain.value = .15; o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + .35);
}
function tick() {
  const el = $('#timer');
  if (!timer) { el.hidden = true; return; }
  const left = Math.ceil((timer.end - Date.now()) / 1000);
  if (el.hidden || !el.firstChild) { el.innerHTML = '<span>Descanso</span><b class="num"></b><button data-act="rest30">+30 s</button><button data-act="restx">Pular</button>'; el.hidden = false; }
  if (left <= 0) { timer = null; el.hidden = true; beep(); return; }
  el.querySelector('b').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}
setInterval(tick, 500);
async function keepAwake() { try { if (st.draft && document.visibilityState === 'visible') wake = await navigator.wakeLock?.request('screen'); } catch { /* opcional */ } }
document.addEventListener('visibilitychange', keepAwake);

/* ---------- Ações ---------- */
const TABS = { hoje: ['Hoje', hoje], semana: ['Semana', semana], evolucao: ['Evolução', evolucao], ciencia: ['Ciência', ciencia] };
function render(top) {
  $('#view').innerHTML = TABS[tab][1]();
  $('#nav').innerHTML = Object.entries(TABS).map(([k, [n]]) => `<button data-act="tab" data-v="${k}" ${k === tab ? 'aria-current="page"' : ''}>${n}</button>`).join('');
  if (top) scrollTo(0, 0);
}
const slotById = id => DAYS.flatMap(d => d.slots).find(s => s.id === id);
const setInput = (s, k, v) => { (st.draft.inputs[s] ||= {})[k] = v; save(); };

const ACT = {
  tab: v => { tab = v; render(true); },
  day: v => { chosenDay = v; render(); },
  start: v => {
    const d = dayOf(chosenDay) || today() || nextDay();
    st.draft = { id: String(Date.now()), date: localDate(), day: d.id, painBefore: +v, entries: {}, inputs: {} };
    open = d.slots[0].id; save(); keepAwake(); navigator.storage?.persist?.(); render(true);
  },
  open: v => { open = open === v ? null : v; render(); },
  setw: (v, b) => { setInput(b.dataset.s, 'w', fmt(+v)); render(); },
  step: (v, b) => {
    const { s, k } = b.dataset, slot = slotById(s), id = exOf(slot), el = $(`#${k}${s}`);
    const by = k === 'w' ? st.incs[id] || LOADS[EX[id].carga].inc : EX[id].tempo ? 5 : 1;
    el.value = fmt(Math.max(0, (parse(el.value) || 0) + by * v)); setInput(s, k, el.value);
  },
  log: (v, b) => {
    const s = b.dataset.s, slot = slotById(s), id = exOf(slot), wEl = $(`#w${s}`), rEl = $(`#r${s}`), w = parse(wEl.value), r = parse(rEl.value);
    const bad = !(w >= 0 && w <= 2000) || (w === 0 && !['corpo', 'halter'].includes(EX[id].carga)) ? wEl : !(Number.isInteger(r) && r >= 1 && r <= 1000) ? rEl : null;
    document.querySelectorAll('.bad').forEach(e => e.classList.remove('bad'));
    if (bad) { bad.classList.add('bad'); bad.setAttribute('aria-invalid', 'true'); bad.focus(); return; }
    const e = st.draft.entries[s]?.sets.length ? st.draft.entries[s] : (st.draft.entries[s] = { ex: id, sets: [] });
    e.sets.push({ w, r, rir: v === '' ? null : +v });
    st.draft.inputs[s] = { w: wEl.value, r: rEl.value }; save(); startRest(slot.descanso);
    if (e.sets.length === slot.series) open = dayOf(st.draft.day).slots.find(x => setsOf(x).length < x.series)?.id ?? null;
    render();
  },
  undo: (v, b) => { st.draft.entries[b.dataset.s].sets.splice(+v, 1); save(); render(); },
  swap: (_, b) => swapSheet(b.dataset.s),
  doswap: (v, b) => {
    const s = b.dataset.s; if (slotById(s).ex === v) delete st.swaps[s]; else st.swaps[s] = v;
    if (st.draft) delete st.draft.inputs[s]; save(); $('#sheet').close(); render();
  },
  close: () => $('#sheet').close(),
  finish: finishSheet,
  end: v => {
    const { id, date, day, painBefore, entries } = st.draft;
    const prev = { sessions: st.sessions, draft: st.draft };
    st.sessions = [...st.sessions, { id, date, day, painBefore, painAfter: +v, entries: Object.entries(entries).filter(([, e]) => e.sets.length).map(([slot, e]) => ({ slot, ...e })) }].sort((a, b) => a.date.localeCompare(b.date));
    st.draft = null;
    if (!save()) { Object.assign(st, prev); return; }
    timer = null; tick(); wake?.release?.(); chosenDay = null; $('#sheet').close(); tab = 'evolucao'; render(true);
  },
  discard: () => { if (confirm('Descartar este treino? As séries registradas serão apagadas.')) { st.draft = null; timer = null; tick(); save(); render(true); } },
  delses: v => { if (confirm('Apagar este treino do histórico? Não dá para desfazer.')) { st.sessions = st.sessions.filter(s => s.id !== v); save(); render(); } },
  rest30: () => { timer.end += 30000; tick(); },
  restx: () => { timer = null; tick(); },
  export: async () => {
    const { sessions, swaps, links, incs } = st, name = `anilha-${localDate()}.json`;
    const file = new File([JSON.stringify({ app: 'anilha', v: 1, sessions, swaps, links, incs })], name, { type: 'application/json' });
    try {
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
    } catch (e) { if (e.name !== 'AbortError') alert('Não foi possível exportar o backup. Tente de novo.'); return; }
    st.backup = Date.now(); save(); render();
  },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) ACT[b.dataset.act](b.dataset.v, b); });
document.addEventListener('input', e => { const { s, k } = e.target.dataset; if (s && k && st.draft) setInput(s, k, e.target.value); });
document.addEventListener('focusin', e => { if (e.target.dataset?.tip) $('#' + e.target.dataset.tip).textContent = e.target.dataset.text; });
document.addEventListener('pointerover', e => { if (e.target.dataset?.tip) $('#' + e.target.dataset.tip).textContent = e.target.dataset.text; });
document.addEventListener('change', async e => {
  if (e.target.id === 'evo') { evoEx = e.target.value; render(); }
  if (e.target.id === 'imp' && e.target.files[0]) {
    let data; try { data = readBackup(JSON.parse(await e.target.files[0].text())); } catch { alert('Este arquivo não é um backup válido do Anilha. Nada foi alterado.'); e.target.value = ''; return; }
    if (confirm(`O backup tem ${data.sessions.length} treinos e substitui os ${st.sessions.length} deste celular. Continuar?`)) { Object.assign(st, data); loadError = false; save(); }
    render();
  }
});
$('#sheet').addEventListener('submit', e => {
  e.preventDefault();
  const id = e.target.dataset.ex, inc = parse($('#inc').value), link = $('#lnk').value.trim(), err = e.target.querySelector('.err');
  if (!(inc >= .25 && inc <= 50)) { err.textContent = 'Informe um aumento entre 0,25 e 50 kg.'; return; }
  if (link && !okUrl(link)) { err.textContent = 'O link precisa começar com https://'; return; }
  st.incs[id] = inc; if (link) st.links[id] = link; else delete st.links[id];
  save(); $('#sheet').close(); render();
});

// Treino aberto de um dia que saiu do programa: guarda o que foi feito em vez de travar.
if (st.draft && !dayOf(st.draft.day)) {
  const { id, date, day, painBefore, entries } = st.draft, done = Object.entries(entries).filter(([, e]) => e.sets.length).map(([slot, e]) => ({ slot, ...e }));
  if (done.length) st.sessions.push({ id, date, day, painBefore, painAfter: null, entries: done });
  st.draft = null; save();
}
if (st.draft) open = dayOf(st.draft.day)?.slots.find(x => setsOf(x).length < x.series)?.id ?? null;
render(); keepAwake();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
