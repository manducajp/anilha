// Estado do Anilha: guarda tudo na chave "anilha" e aplica as regras. Sem DOM.
//
// Detalhes que o contrato do ESPEC.md deixa em aberto:
// - workout().indice, editSet(i) e removeSet(i) começam em 0; proximaSerie começa em 1.
// - Toda ação devolve {ok:true} ou {ok:false, msg}. Se a gravação falhar, a ação é desfeita,
//   e os assinantes são avisados.
// - setInput grava, mas só avisa os assinantes se falhar, para não redesenhar o campo durante a digitação.
// - setInput e editSet aceitam texto ("80,5") ou número. Campo vazio ou inválido vira null.
// - O treino começa no passo "lista" e volta a ele quando não há mais o que oferecer. Ele nunca encerra sozinho.
// - Depois da última série do exercício: esforco -> descanso (o que restar dele) -> próximo exercício.
//   Depois do último exercício não há descanso. O fim do descanso só avança com restDone() ou skipRest().
// - goTo() durante o descanso guarda a escolha e não corta o descanso, a menos que o exercício esteja completo.
// - Exercício completo sem resposta em "Como foi?" reabre na pergunta.
// - Só encerrar() leva ao passo "fim". Ele guarda de onde a pessoa saiu, e voltarAoTreino() desfaz isso.
// - draft.pulados são os deixados para depois, na ordem em que foram adiados; eles são oferecidos por último.
// - draft.par são dois exercícios que se alternam a cada série.
// - readBackupFile devolve uma Promise. progress().sessoes vem da mais recente para a mais antiga.
// - finish() com falha devolve {ok:false, msg} e mantém o treino aberto.
import { EX, LOADS, DAYS, OLD_DAYS, MUSCLES } from './data.js';
import { suggest, aquecer, slotEx, ordemDe, painWorse, plannedVolume, doneVolume, weekStart, localDate, readBackup, notasOk, NOTA_MAX, okUrl, round, fmt, num, dataOk, temEx, aceitaZero, ESFORCOS } from './logic.js';

export const DOR = [
  { id: 'sem', nome: 'Sem dor', valor: 0 }, { id: 'leve', nome: 'Leve', valor: 2 },
  { id: 'moderada', nome: 'Moderada', valor: 5 }, { id: 'forte', nome: 'Forte', valor: 8 },
];
const KEY = 'anilha';
const PASSOS = ['lista', 'exercicio', 'descanso', 'esforco', 'fim'];

const OK = { ok: true };
const nao = (msg, campo) => campo === undefined ? { ok: false, msg } : { ok: false, campo, msg };

const objeto = x => !!x && typeof x === 'object' && !Array.isArray(x);
const dayOf = id => DAYS.find(d => d.id === id);
const dayName = id => dayOf(id)?.nome ?? OLD_DAYS[id] ?? 'Treino';
const slotById = id => DAYS.flatMap(d => d.slots).find(s => s.id === id);
const musculo = ex => MUSCLES[Object.keys(ex.m)[0]];

const carga = w => w ? `${fmt(w)} kg` : 'só o peso do corpo';
const faixa = (slot, ex) => `${slot.series} × ${slot.min}-${slot.max}${ex.tempo ? ' s' : ''}${ex.porLado ? ' por lado' : ''}`;

export function parseNum(x) {
  if (typeof x === 'number') return Number.isFinite(x) && x >= 0 ? round(x) : null;
  const t = String(x ?? '').trim().replace(',', '.');
  return /^(\d+\.?\d*|\.\d+)$/.test(t) ? round(Number(t)) : null;
}

/* ---------- Leitura do que está gravado ---------- */
const vazio = () => ({ sessions: [], swaps: {}, ordem: {}, links: {}, incs: {}, notas: {}, draft: null, backup: null, aviso: false });
const entradaOk = e => objeto(e) && temEx(e.ex) && Array.isArray(e.sets) && e.sets.every(s => objeto(s) && num(s.w, 0, 2000) && num(s.r, 0, 1000));
const sessaoOk = s => objeto(s) && dataOk(s.date) && Array.isArray(s.entries) && s.entries.every(entradaOk);
const comSeries = entries => Object.entries(entries).filter(([, e]) => e.sets.length).map(([slot, e]) => ({ slot, ...e }));

// Aceita o formato antigo e o novo. "perda" avisa que algo gravado não pôde ser aproveitado.
function ler(raw) {
  const st = vazio();
  if (raw == null) return { st, perda: false };
  let j;
  try { j = JSON.parse(raw); } catch { return { st, perda: true }; }
  if (!objeto(j)) return { st, perda: true };
  let perda = false;
  for (const k of ['swaps', 'ordem', 'links', 'incs']) if (objeto(j[k])) st[k] = j[k]; else if (j[k] != null) perda = true;
  if (objeto(j.notas)) st.notas = notasOk(j.notas);
  st.aviso = j.aviso === true;
  if (num(j.backup, 0, Infinity)) st.backup = j.backup;
  const lidas = Array.isArray(j.sessions) ? j.sessions : [];
  if (j.sessions != null && !Array.isArray(j.sessions)) perda = true;
  const ids = new Set();
  st.sessions = lidas.filter(sessaoOk).map((s, i) => {
    let id = String(s.id ?? `s${i}`);
    while (ids.has(id)) id += '-2'; // ids repetidos fariam apagar dois treinos de uma vez
    ids.add(id);
    return { ...s, id, painBefore: num(s.painBefore, 0, 10) ? s.painBefore : 0, painAfter: num(s.painAfter, 0, 10) ? s.painAfter : null };
  });
  if (st.sessions.length < lidas.length) perda = true;
  if (j.draft != null) {
    const r = lerRascunho(j.draft);
    perda ||= r.perda;
    if (r.draft && dayOf(r.draft.day)) st.draft = r.draft;
    else if (r.draft) { // dia que saiu do programa: o que foi feito vai para o histórico
      const { id, date, day, painBefore, entries } = r.draft, feitas = comSeries(entries);
      if (feitas.length) st.sessions.push({ id: ids.has(id) ? `${id}-2` : id, date, day, painBefore, painAfter: null, entries: feitas });
    }
  }
  st.sessions.sort((a, b) => a.date.localeCompare(b.date));
  return { st, perda };
}

function lerRascunho(d) {
  if (!objeto(d) || !dataOk(d.date) || !objeto(d.entries)) return { draft: null, perda: true };
  const pares = Object.entries(d.entries), boas = pares.filter(([, e]) => entradaOk(e));
  const draft = {
    id: String(d.id), date: d.date, day: d.day, painBefore: num(d.painBefore, 0, 10) ? d.painBefore : 0,
    entries: Object.fromEntries(boas), inputs: {},
    pulados: Array.isArray(d.pulados) ? d.pulados : [], ultima: d.ultima ?? null, ordem: d.ordem ?? null,
    passo: d.passo, atual: d.atual, descanso: null, voltarPara: null, escolhido: null, par: null,
  };
  for (const [slot, i] of Object.entries(objeto(d.inputs) ? d.inputs : {})) {
    if (!objeto(i)) continue;
    draft.inputs[slot] = {};
    for (const k of ['w', 'r']) if (i[k] !== undefined) draft.inputs[slot][k] = parseNum(i[k]);
  }
  const slots = dayOf(d.day)?.slots;
  if (slots) {
    if (objeto(d.descanso) && num(d.descanso.fim, 0, Infinity) && num(d.descanso.total, 0, Infinity)) draft.descanso = d.descanso;
    const existe = id => slots.some(s => s.id === id);
    if (!PASSOS.includes(draft.passo) || !existe(draft.atual)) { // formato antigo
      const falta = slots.find(s => !completo(draft, s));
      draft.atual = (falta || slots.at(-1)).id;
      draft.passo = falta ? 'exercicio' : 'lista';
    }
    if (draft.passo === 'descanso' && !draft.descanso) draft.passo = 'exercicio';
    const v = d.voltarPara;
    if (objeto(v) && PASSOS.includes(v.passo) && existe(v.atual)) draft.voltarPara = v;
    if (draft.passo === 'fim' && !draft.voltarPara) draft.passo = 'lista'; // até a v4, o treino ia ao fim sozinho
    if (existe(d.escolhido)) draft.escolhido = d.escolhido;
    if (Array.isArray(d.par) && d.par.length === 2 && d.par.every(existe)) draft.par = d.par;
  }
  return { draft, perda: boas.length < pares.length };
}

/* ---------- Treino em andamento (funções puras sobre o rascunho) ---------- */
const feitas = (d, slot) => d.entries[slot.id]?.sets ?? [];
const completo = (d, slot) => feitas(d, slot).length >= slot.series;
const atual = d => slotById(d.atual);
const slotsDe = d => ordemDe(dayOf(d.day).slots, d.ordem);
// Falta responder "Como foi?". Séries antigas, com rir, já têm resposta; exercício de tempo não pergunta.
const semResposta = (d, slot) => {
  const e = d.entries[slot.id];
  return completo(d, slot) && !e.esforco && !EX[e.ex].tempo && e.sets.some(s => s.rir === undefined);
};

// Próximo exercício por fazer: os seguintes, os que ficaram para trás e, por último, os deixados para depois.
function proximo(d) {
  const slots = slotsDe(d), i = slots.findIndex(s => s.id === d.atual), falta = s => s && s.id !== d.atual && !completo(d, s);
  return [...slots.slice(i + 1), ...slots.slice(0, i)].find(s => falta(s) && !d.pulados.includes(s.id)) ?? d.pulados.map(slotById).find(falta) ?? null;
}
// Com quem o exercício se alterna, enquanto o outro ainda tiver série por fazer.
function parceiro(d, slot) {
  const outro = d.par?.includes(slot.id) && slotById(d.par.find(id => id !== slot.id));
  return outro && !completo(d, outro) ? outro : null;
}
// O que vem depois do descanso: o escolhido, o par, o próprio exercício ou o próximo.
function depoisDoDescanso(d) {
  const esc = d.escolhido && slotById(d.escolhido), slot = atual(d);
  if (esc && !completo(d, esc)) return esc;
  return parceiro(d, slot) ?? (completo(d, slot) ? proximo(d) : slot);
}
function irPara(d, slot) {
  d.descanso = d.voltarPara = d.escolhido = null;
  d.passo = !slot ? 'lista' : semResposta(d, slot) ? 'esforco' : 'exercicio';
  if (!slot) return;
  d.atual = slot.id;
  d.pulados = d.pulados.filter(x => x !== slot.id);
}
const avancar = d => irPara(d, depoisDoDescanso(d));

function tirarSerie(d, slot, i) {
  const e = d.entries[slot.id], [serie] = e.sets.splice(i, 1);
  if (e.sets.length < slot.series) delete e.esforco;
  if (!e.sets.length) delete d.entries[slot.id];
  return serie;
}

// Compara duas séries: vale mais a de maior carga; com a mesma carga, a de mais repetições (ou segundos).
const supera = (a, b) => a.w > b.w || (a.w === b.w && a.r > b.r);
const melhorSerie = sets => sets.reduce((a, b) => supera(b, a) ? b : a);

function validar(ex, w, r) {
  if (w === null) return nao('Informe a carga em kg para registrar a série.', 'w');
  if (w === 0 && !aceitaZero(ex)) return nao('A carga precisa ser maior que zero.', 'w');
  if (w > 2000) return nao('Confira a carga: o valor está alto demais.', 'w');
  if (!Number.isInteger(r) || r < 1 || r > 1000) return nao(`Informe ${ex.tempo ? 'os segundos' : 'as repetições'} em número inteiro, a partir de 1.`, 'r');
  return OK;
}

const TEXTO = {
  first: s => s.w === 0 ? 'Comece só com o peso do corpo' : 'Escolha uma carga leve para começar',
  ref: s => `Em outro dia você usou ${carga(s.w)}. Ajuste se precisar`,
  up: s => `Suba para ${carga(s.to)}`,
  hold: s => `Mantenha ${carga(s.w)}`,
  effort: s => `Mantenha ${carga(s.w)} e termine com mais folga`,
  unrated: s => `Na última vez você não disse se foi fácil ou difícil. Mantenha ${carga(s.w)}`,
  down: s => `Reduza para ${carga(s.to)}`,
  stall: s => `Há ${s.n} treinos sem avanço. ${s.to ? `Reduza para ${carga(s.to)} e volte a subir` : `${s.w ? `Mantenha ${carga(s.w)}` : 'Continue'} ou troque o exercício`}`,
  low: () => 'Ainda está pesado. Troque por uma versão mais leve',
  cap: s => `Mantenha ${carga(s.w)}, o maior halter, e desça em 3 segundos`,
  timecap: () => 'Tempo máximo atingido. Troque por uma variação mais difícil',
  pain: (s, quando) => `${quando === 'hoje' ? 'Com a dor de hoje' : 'A lombar piorou no treino anterior. Hoje'}, ${s.w ? `use no máximo ${carga(s.w)}` : 'fique só no peso do corpo'}`,
};

export function createStore({ storage, agora = () => Date.now(), aoIniciar = () => {} }) {
  let st = vazio(), gravado = null, original = null, loadError = false;
  const fns = new Set();
  const avisar = () => [...fns].forEach(fn => fn());
  const hoje = () => new Date(agora());

  function carregar(raw) {
    const r = ler(raw);
    st = r.st; gravado = raw;
    if (r.perda) { loadError = true; original = raw; }
  }
  // Outra aba pode ter gravado: sem isto, esta aba sobrescreveria os treinos dela.
  function sincronizar() {
    const raw = storage.getItem(KEY);
    if (raw !== null && raw !== gravado) carregar(raw);
  }
  try { carregar(storage.getItem(KEY)); } catch { loadError = true; }


  // Toda alteração passa por aqui: muda uma cópia e só troca o estado se a gravação der certo.
  function mudar(fn, { quieto = false } = {}) {
    let resp;
    try {
      sincronizar();
      const novo = structuredClone(st);
      resp = fn(novo) ?? OK;
      if (resp.ok === false) return resp;
      const raw = JSON.stringify(novo);
      if (original !== null) { // guarda os dados ilegíveis antes de gravar por cima
        storage.setItem(`${KEY}-corrompido-${agora()}`, original);
        original = null;
      }
      storage.setItem(KEY, raw);
      st = novo; gravado = raw;
    } catch (e) {
      if (e instanceof TypeError || e instanceof ReferenceError) throw e; // erro de programação, não de gravação
      resp = nao('Não foi possível gravar no celular, e a última ação não foi salva. Salve um backup e libere espaço.');
      quieto = false;
    }
    if (!quieto) avisar();
    return resp;
  }
  const noTreino = (fn, op) => mudar(novo => novo.draft ? fn(novo.draft, novo) : nao('Não há treino aberto.'), op);

  const fimDoDescanso = () => noTreino(d => { if (d.passo === 'descanso') avancar(d); });

  /* ---------- Consultas internas ---------- */
  const exDe = (e, slot) => e.draft && feitas(e.draft, slot).length ? e.draft.entries[slot.id].ex : slotEx(slot, e.swaps);
  const passoCarga = (e, exId) => e.incs[exId] || LOADS[EX[exId].carga].inc;
  const linkDe = exId => okUrl(st.links[exId]) ? st.links[exId] : musculo(EX[exId]).url;
  const feitosNaSemana = () => new Set(st.sessions.filter(s => s.date >= weekStart(hoje())).map(s => s.day));
  // O treino que vem depois do último feito, pulando os que já foram feitos nesta semana.
  function proximoTreino(feitos) {
    const ultimo = st.sessions.findLast(s => dayOf(s.day)), i = ultimo ? DAYS.indexOf(dayOf(ultimo.day)) + 1 : 0;
    const fila = [...DAYS.slice(i), ...DAYS.slice(0, i)];
    return fila.find(d => !feitos.has(d.id)) ?? fila[0];
  }
  const trocas = (slot, exId) => [...new Set([slot.ex, ...EX[slot.ex].alt, ...EX[exId].alt])].filter(i => i !== exId)
    .map(i => ({ id: i, nome: EX[i].nome, exigeLombar: !!EX[i].lombar, original: i === slot.ex }));

  const plano = (e, dia) => ordemDe(dia.slots, e.ordem[dia.id]);
  // Por que os dois não podem se alternar no treino aberto; '' se puderem.
  function semPar(e, a, b) {
    if (!a || !b || a === b) return 'Escolha dois exercícios diferentes deste treino.';
    const x = EX[exDe(e, a)], y = EX[exDe(e, b)];
    if (completo(e.draft, a) || completo(e.draft, b)) return 'Um dos exercícios já está completo.';
    if (Object.keys(x.m).some(m => m in y.m)) return 'Os dois usam o mesmo músculo, e ele ficaria sem descanso.';
    return x.lombar && y.lombar ? 'Os dois exigem a lombar.' : '';
  }

  // Maior carga da última vez em que o exercício foi feito, em qualquer dia; null se nunca foi.
  function ultimaCarga(exId) {
    const e = st.sessions.flatMap(s => s.entries).findLast(x => x.ex === exId && x.sets.length);
    return e ? Math.max(...e.sets.map(s => s.w)) : null;
  }

  // Por que o exercício não pode ser trocado agora; '' se puder.
  const semTroca = (e, slot) => {
    const n = e.draft ? feitas(e.draft, slot).length : 0;
    return n ? `Você já registrou ${n === 1 ? '1 série' : `${n} séries`} deste exercício no treino de agora. Para trocar, toque em cada série feita e apague.` : '';
  };
  // Dia em que o treino aberto começou; '' se foi hoje.
  function iniciado() {
    const x = hoje(), { date } = st.draft ?? {};
    if (!date || date === localDate(x)) return '';
    return date === localDate(new Date(x.getFullYear(), x.getMonth(), x.getDate() - 1)) ? 'ontem' : `em ${date.slice(8)}/${date.slice(5, 7)}`;
  }

  function sugestao(e, slot, exId) {
    const s = suggest(slot, exId, e.sessions, { incs: e.incs, painNow: e.draft.painBefore });
    if (s.kind === 'first' && EX[exId].carga === 'corpo') s.w = 0;
    return { kind: s.kind, texto: TEXTO[s.kind](s, painWorse(e.draft.painBefore, e.sessions)), w: s.to ?? s.w, r: s.r };
  }
  // Campos preenchidos: o que foi digitado, senão a última série de hoje, senão a sugestão.
  function entrada(e, slot, exId) {
    const dig = e.draft.inputs[slot.id] ?? {}, ult = feitas(e.draft, slot).at(-1), sug = ult ?? sugestao(e, slot, exId);
    return { w: dig.w !== undefined ? dig.w : sug.w, r: dig.r !== undefined ? dig.r : sug.r ?? slot.min };
  }

  function trocar(slotId, exId) {
    return mudar(novo => {
      const slot = slotById(slotId);
      if (!slot) return nao('Exercício não encontrado.');
      const motivo = semTroca(novo, slot);
      if (motivo) return nao(motivo);
      if (!trocas(slot, slotEx(slot, novo.swaps)).some(t => t.id === exId)) return nao('Essa troca não está disponível.');
      if (slot.ex === exId) delete novo.swaps[slotId]; else novo.swaps[slotId] = exId;
      if (novo.draft) delete novo.draft.inputs[slotId];
      return { ok: true, msg: `Trocado para ${EX[exId].nome}.` };
    });
  }

  return {
    subscribe(fn) { fns.add(fn); return () => fns.delete(fn); },
    // Relê o armazenamento depois de uma mudança feita em outra aba.
    recarregar() { try { sincronizar(); } catch { loadError = true; } avisar(); },

    /* ---------- Início ---------- */
    home() {
      const feitos = feitosNaSemana(), quantos = DAYS.filter(x => feitos.has(x.id)).length;
      const d = (st.draft && dayOf(st.draft.day)) || proximoTreino(feitos);
      return {
        day: { id: d.id, nome: d.nome, foco: d.foco ?? '', exercicios: d.slots.length, series: d.slots.reduce((a, s) => a + s.series, 0) },
        semana: { feitos: quantos, total: DAYS.length, completa: quantos === DAYS.length },
        feitoHoje: st.sessions.some(s => s.date === localDate(hoje())),
        emAndamento: !!st.draft, iniciado: iniciado(),
        dias: DAYS.map(x => ({ id: x.id, nome: x.nome, foco: x.foco ?? '', feito: feitos.has(x.id) })),
        loadError,
      };
    },
    start(dayId, dorId) {
      const d = dayOf(dayId), dor = DOR.find(x => x.id === dorId);
      const r = mudar(novo => {
        if (novo.draft) return nao('Já existe um treino em andamento.');
        if (!d || !dor) return nao('Escolha o treino e como está a lombar.');
        const ordem = plano(novo, d).map(s => s.id);
        novo.draft = { id: String(agora()), date: localDate(hoje()), day: d.id, painBefore: dor.valor, entries: {}, inputs: {}, pulados: [], ultima: null, passo: 'lista', atual: ordem[0], ordem, descanso: null, voltarPara: null, escolhido: null, par: null };
      });
      if (r.ok) aoIniciar();
      return r;
    },
    discard: () => mudar(novo => { novo.draft = null; }),

    /* ---------- Treino ---------- */
    workout() {
      const d = st.draft;
      if (!d) return null;
      const dia = dayOf(d.day), slot = atual(d), exId = exDe(st, slot), ex = EX[exId], series = feitas(d, slot);
      const { kind, texto, w } = sugestao(st, slot, exId), campos = entrada(st, slot, exId);
      const seg = depoisDoDescanso(d), slots = slotsDe(d), alterna = s => { const p = !completo(d, s) && parceiro(d, s); return p ? EX[exDe(st, p)].nome : null; };
      return {
        dayNome: dia.nome, passo: d.passo, encerrando: !!d.voltarPara, iniciado: iniciado(), indice: slots.indexOf(slot), total: slots.length,
        completos: slots.filter(s => completo(d, s)).length,
        dorPiorou: painWorse(d.painBefore, st.sessions),
        exercicio: {
          slotId: slot.id, exId, nome: ex.nome, nota: st.notas[exId] ?? '', dica: ex.dica, alterna: alterna(slot), link: linkDe(exId), musculo: musculo(ex).nome,
          exigeLombar: !!ex.lombar, tempo: !!ex.tempo, porLado: !!ex.porLado, cargaLabel: LOADS[ex.carga].label, ultimaCarga: ultimaCarga(exId), passoCarga: passoCarga(st, exId),
          series: slot.series, min: slot.min, max: slot.max, feitas: series.map(s => ({ w: s.w, r: s.r })), proximaSerie: series.length + 1,
          sugestao: { kind, texto, w }, entrada: campos, aquecer: comSeries(d.entries).length ? null : aquecer(exId, campos.w), trocas: trocas(slot, exId), semTroca: semTroca(st, slot),
        },
        descanso: d.passo === 'descanso' ? { ...d.descanso, aSeguir: seg ? `${EX[exDe(st, seg)].nome}, série ${feitas(d, seg).length + 1} de ${seg.series}` : 'Fim do treino' } : null,
        // O que vem depois do descanso, com a carga já sugerida (null se ainda não houver).
        seguinte: seg ? { nome: EX[exDe(st, seg)].nome, serie: feitas(d, seg).length + 1, series: seg.series, w: entrada(st, seg, exDe(st, seg)).w } : null,
        lista: slots.map(s => ({
          slotId: s.id, nome: EX[exDe(st, s)].nome, feitas: feitas(d, s).length, series: s.series, semResposta: semResposta(d, s),
          depois: d.pulados.includes(s.id) && !completo(d, s), alterna: alterna(s),
          estado: s === slot && !['lista', 'fim'].includes(d.passo) ? 'atual' : completo(d, s) ? 'feito' : 'pendente',
        })),
        podeDesfazer: d.ultima === d.atual, // só a série do exercício que está na tela
      };
    },
    setInput: v => noTreino(d => {
      const i = d.inputs[d.atual] ??= {};
      for (const k of ['w', 'r']) if (k in v) i[k] = parseNum(v[k]);
    }, { quieto: true }),
    bump: (k, n) => noTreino((d, novo) => {
      const slot = atual(d), exId = exDe(novo, slot), agoraEm = entrada(novo, slot, exId)[k] ?? 0;
      const passo = k === 'w' ? passoCarga(novo, exId) : EX[exId].tempo ? 5 : 1;
      (d.inputs[slot.id] ??= {})[k] = round(Math.min(k === 'w' ? 2000 : 1000, Math.max(k === 'w' ? 0 : passo, agoraEm + passo * n)));
    }),
    logSet: () => noTreino((d, novo) => {
      // Protege contra toque duplo: o primeiro toque já saiu do passo "exercicio".
      if (d.passo !== 'exercicio') return nao('Esta série já foi registrada.', null);
      const slot = atual(d), exId = exDe(novo, slot), ex = EX[exId], { w, r } = entrada(novo, slot, exId), v = validar(ex, w, r);
      if (!v.ok) return v;
      if (!feitas(d, slot).length) d.entries[slot.id] = { ex: exId, sets: [] };
      d.entries[slot.id].sets.push({ w, r });
      delete d.inputs[slot.id];
      d.ultima = slot.id;
      d.descanso = { fim: agora() + slot.descanso * 1000, total: slot.descanso };
      if (!completo(d, slot)) d.passo = 'descanso';
      else if (!ex.tempo) d.passo = 'esforco';
      else if (depoisDoDescanso(d)) d.passo = 'descanso';
      else irPara(d, null);
    }),
    undoLast: () => noTreino(d => {
      const slot = d.ultima && slotById(d.ultima);
      if (!slot || !feitas(d, slot).length) return nao('Não há série para desfazer.');
      const { w, r } = tirarSerie(d, slot, -1);
      d.inputs[slot.id] = { w, r };
      if (!feitas(d, slot).length) d.ultima = null;
      irPara(d, slot);
    }),
    editSet: (i, v) => noTreino(d => {
      const e = d.entries[d.atual], s = e?.sets[i];
      if (!s) return nao('Série não encontrada.');
      const w = 'w' in v ? parseNum(v.w) : s.w, r = 'r' in v ? parseNum(v.r) : s.r, ok = validar(EX[e.ex], w, r);
      if (!ok.ok) return ok;
      Object.assign(s, { w, r });
    }),
    removeSet: i => noTreino(d => {
      const slot = atual(d);
      if (!feitas(d, slot)[i]) return nao('Série não encontrada.');
      tirarSerie(d, slot, i);
      if (d.ultima === slot.id) d.ultima = null; // "desfazer" passaria a apagar outra série
      if (!completo(d, slot) && d.passo !== 'descanso') irPara(d, slot);
    }),
    skipRest: fimDoDescanso,
    restDone: fimDoDescanso,
    addRest: seg => noTreino(d => {
      if (d.passo !== 'descanso') return nao('Não há descanso em andamento.');
      d.descanso = { fim: Math.max(d.descanso.fim, agora()) + seg * 1000, total: d.descanso.total + seg };
    }),
    rate: v => noTreino(d => {
      if (d.passo !== 'esforco' || !ESFORCOS.includes(v)) return nao('Não há exercício para avaliar.');
      d.entries[d.atual].esforco = v;
      if (d.voltarPara) d.passo = 'fim'; // respondeu a partir do encerramento
      else if (depoisDoDescanso(d) && d.descanso?.fim > agora()) d.passo = 'descanso';
      else avancar(d);
    }),
    goTo: slotId => noTreino(d => {
      const slot = dayOf(d.day).slots.find(s => s.id === slotId);
      if (!slot) return nao('Exercício não encontrado.');
      if (d.passo === 'descanso' && !completo(d, slot)) { d.escolhido = slotId; return; }
      const volta = semResposta(d, slot) ? d.voltarPara : null;
      irPara(d, slot);
      d.voltarPara = volta;
    }),
    // Deixa o exercício para depois dos outros. Se ele era o único que faltava, volta para a lista.
    adiar: () => noTreino(d => {
      if (completo(d, atual(d))) return nao('Este exercício já está completo.');
      if (d.par?.includes(d.atual)) d.par = null;
      d.pulados = [...d.pulados.filter(x => x !== d.atual), d.atual];
      irPara(d, proximo(d));
    }),
    seguir: () => noTreino(d => { irPara(d, proximo(d)); }),
    alternar: (a, b) => noTreino((d, novo) => {
      const [x, y] = [a, b].map(id => dayOf(d.day).slots.find(s => s.id === id)), motivo = semPar(novo, x, y);
      if (motivo) return nao(motivo);
      d.par = [a, b];
      d.pulados = d.pulados.filter(id => !d.par.includes(id));
    }),
    pararDeAlternar: () => noTreino(d => { d.par = null; }),
    // Exercícios que ainda podem se alternar, cada um com os que combinam com ele, e o par sugerido pelo programa.
    pares() {
      if (!st.draft) return { itens: [], sugerido: null };
      const slots = slotsDe(st.draft), item = s => ({ slotId: s.id, nome: EX[exDe(st, s)].nome }), sug = slots.find(s => s.alterna);
      const outro = sug && slotById(sug.alterna);
      return {
        itens: slots.map(s => ({ ...item(s), com: slots.filter(x => !semPar(st, s, x)).map(item) })).filter(x => x.com.length),
        sugerido: sug && !semPar(st, sug, outro) ? [item(sug), item(outro)] : null,
      };
    },
    swap: exId => st.draft ? trocar(st.draft.atual, exId) : nao('Não há treino aberto.'),
    encerrar: () => noTreino(d => {
      if (d.passo === 'fim') return;
      d.voltarPara = { passo: d.passo, atual: d.atual };
      d.passo = 'fim';
    }),
    voltarAoTreino: () => noTreino(d => {
      if (!d.voltarPara) return nao('O treino não está sendo encerrado.');
      const { passo, atual: id } = d.voltarPara;
      d.atual = id;
      if (passo === 'descanso' && d.descanso) { d.passo = passo; d.voltarPara = null; }
      else if (passo === 'esforco' && semResposta(d, atual(d))) { d.passo = passo; d.voltarPara = null; }
      else if (passo === 'lista') irPara(d, null);
      else if (passo === 'exercicio') irPara(d, atual(d));
      else avancar(d);
    }),
    // Além do total feito, diz o que muda na próxima vez, pela mesma regra das sugestões.
    finish(dorId) {
      return noTreino((d, novo) => {
        const dor = DOR.find(x => x.id === dorId), entries = comSeries(d.entries), dia = dayOf(d.day);
        if (!dor) return nao('Diga como terminou a lombar.');
        if (!entries.length) return nao('Nenhuma série registrada. Para sair, descarte o treino.');
        const antes = novo.sessions.slice(), treinoLeve = !!painWorse(d.painBefore, antes);
        novo.sessions.push({ id: d.id, date: d.date, day: d.day, painBefore: d.painBefore, painAfter: dor.valor, entries });
        novo.sessions.sort((a, b) => a.date.localeCompare(b.date));
        novo.draft = null;
        const r = {
          ok: true, series: entries.reduce((a, e) => a + e.sets.length, 0), total: dia.slots.reduce((a, s) => a + s.series, 0),
          dor: painWorse(dor.valor, novo.sessions) ? dor.valor > d.painBefore ? 'subiu' : 'alta' : null,
          sobem: [], reduzem: [], trocar: [], travados: [], limite: [], buscarReps: false,
          day: d.day, primeiro: !antes.length, marcas: [],
        };
        if (r.dor) return r;
        // Marca nova: supera tudo o que já foi feito no exercício, com o mínimo de repetições da faixa.
        // Em dia de dor não há marcas, para não premiar carga quando a orientação era ir leve.
        if (!treinoLeve) for (const e of entries) {
          const slot = slotById(e.slot), velhas = antes.flatMap(s => s.entries.filter(x => x.ex === e.ex).flatMap(x => x.sets));
          const validas = e.sets.filter(s => slot && s.r >= slot.min);
          if (!velhas.length || !validas.length) continue;
          const m = melhorSerie(validas);
          if (supera(m, melhorSerie(velhas))) r.marcas.push({ nome: EX[e.ex].nome, tempo: !!EX[e.ex].tempo, w: m.w, r: m.r });
        }
        for (const e of entries) {
          const slot = slotById(e.slot), { nome } = EX[e.ex];
          if (!slot) continue; // saiu do programa
          const s = suggest(slot, e.ex, novo.sessions, { incs: novo.incs, painNow: dor.valor });
          if (s.kind === 'up') r.sobem.push({ nome, de: s.w, para: s.to });
          else if (s.kind === 'stall' && !s.to) r.travados.push(nome);
          else if (s.kind === 'down' || s.kind === 'stall') r.reduzem.push({ nome, de: s.w, para: s.to });
          else if (s.kind === 'low') r.trocar.push(nome);
          else if (s.kind === 'effort' || e.esforco === 'limite') r.limite.push(nome);
          else if (s.kind === 'hold') r.buscarReps = true;
        }
        return r;
      });
    },

    /* ---------- Semana ---------- */
    week() {
      const previsto = plannedVolume(st.swaps), feito = doneVolume(st.sessions, weekStart(hoje()));
      return {
        musculos: Object.entries(MUSCLES).map(([k, m]) => ({ id: k, nome: m.nome, url: m.url, feitas: feito[k] || 0, previstas: previsto[k] || 0 })),
        dias: DAYS.map(d => ({
          id: d.id, nome: d.nome, foco: d.foco ?? '', mudou: plano(st, d).some((s, i) => s !== d.slots[i]),
          exercicios: plano(st, d).map(s => { const id = slotEx(s, st.swaps), ex = EX[id]; return { slotId: s.id, exId: id, nome: ex.nome, musculo: musculo(ex).nome, faixa: faixa(s, ex), trocas: trocas(s, id), semTroca: semTroca(st, s) }; }),
        })),
      };
    },
    swapSlot: trocar,
    // Ordem dos exercícios do dia, para esta e as próximas semanas. Um treino já aberto segue na ordem em que começou.
    reordenar: (dayId, ids) => mudar(novo => {
      const d = dayOf(dayId);
      if (!d) return nao('Treino não encontrado.');
      const nova = ordemDe(d.slots, ids);
      if (nova.every((s, i) => s === d.slots[i])) delete novo.ordem[dayId]; else novo.ordem[dayId] = nova.map(s => s.id);
    }),
    ordemOriginal: dayId => mudar(novo => { delete novo.ordem[dayId]; }),

    /* ---------- Evolução ---------- */
    progress: () => ({
      exercicios: [...new Set(st.sessions.flatMap(s => s.entries.filter(e => e.sets.length).map(e => e.ex)))].map(id => ({ id, nome: EX[id].nome })),
      sessoes: st.sessions.map(s => ({ id: s.id, data: s.date, nome: dayName(s.day), series: s.entries.reduce((a, e) => a + e.sets.length, 0), dorAntes: s.painBefore, dorDepois: s.painAfter })).reverse(),
      dor: st.sessions.map(s => ({ data: s.date, antes: s.painBefore, depois: s.painAfter })),
    }),
    // Melhor série de cada treino: maior carga, ou mais repetições (ou segundos) se nunca houve carga.
    exerciseHistory(exId) {
      const linhas = st.sessions.flatMap(s => s.entries.filter(e => e.ex === exId && e.sets.length).map(e => ({ data: s.date, sets: e.sets })));
      const comCarga = linhas.some(l => l.sets.some(s => s.w > 0));
      return {
        unidade: comCarga ? 'kg' : EX[exId]?.tempo ? 's' : 'reps',
        pontos: linhas.map(({ data, sets }) => {
          const m = sets.reduce((a, b) => ((comCarga && b.w - a.w) || b.r - a.r) > 0 ? b : a);
          return { data, valor: comCarga ? m.w : m.r, reps: m.r };
        }),
      };
    },
    // Um cartão por exercício já feito, do mais recente para o mais antigo.
    cartoes() {
      const vistos = new Map();
      for (const s of st.sessions.slice().reverse()) for (const e of s.entries) if (e.sets.length && !vistos.has(e.ex)) vistos.set(e.ex, s.day);
      return [...vistos].map(([id, day]) => ({
        id, day, nome: EX[id].nome, tempo: !!EX[id].tempo,
        melhor: melhorSerie(st.sessions.flatMap(s => s.entries.filter(e => e.ex === id).flatMap(e => e.sets))),
        valores: this.exerciseHistory(id).pontos.map(p => p.valor),
      }));
    },
    // As últimas semanas, da mais antiga para a atual; cada uma diz que treinos foram feitos.
    // Treino de dia que saiu do programa aparece como "antigo" na linha que ficou vaga.
    mural(n = 12) {
      const x = hoje(), porSemana = new Map();
      for (const s of st.sessions) {
        const k = weekStart(new Date(`${s.date}T12:00`));
        porSemana.set(k, (porSemana.get(k) ?? new Set()).add(s.day));
      }
      const semanas = Array.from({ length: n }, (_, i) => {
        const feitos = porSemana.get(weekStart(new Date(x.getFullYear(), x.getMonth(), x.getDate() - 7 * (n - 1 - i)))) ?? new Set();
        const dias = DAYS.map(d => feitos.has(d.id) ? d.id : null);
        for (const id of feitos) if (!dayOf(id) && dias.includes(null)) dias[dias.lastIndexOf(null)] = 'antigo';
        return dias;
      });
      return { semanas, total: st.sessions.length, desde: st.sessions[0]?.date ?? null };
    },
    treinoSalvo(id) {
      const s = st.sessions.find(x => x.id === id);
      return s ? {
        id, data: s.date, nome: dayName(s.day), day: s.day, dorAntes: s.painBefore, dorDepois: s.painAfter,
        exercicios: s.entries.map(e => {
          const ex = EX[e.ex], slot = slotById(e.slot);
          return { nome: ex.nome, tempo: !!ex.tempo, porLado: !!ex.porLado, min: slot?.min, max: slot?.max, cargaLabel: LOADS[ex.carga].label, passoCarga: passoCarga(st, e.ex), feitas: e.sets.map(x => ({ w: x.w, r: x.r })) };
        }),
      } : null;
    },
    // e: posição do exercício no treino salvo; i: posição da série.
    corrigirSalvo: (id, e, i, v) => mudar(novo => {
      const ent = novo.sessions.find(x => x.id === id)?.entries[e], s = ent?.sets[i];
      if (!s) return nao('Série não encontrada.');
      const w = parseNum(v.w), r = parseNum(v.r), ok = validar(EX[ent.ex], w, r);
      if (!ok.ok) return ok;
      Object.assign(s, { w, r });
    }),
    apagarSalva: (id, e, i) => mudar(novo => {
      const s = novo.sessions.find(x => x.id === id), sets = s?.entries[e]?.sets;
      if (!sets?.[i]) return nao('Série não encontrada.');
      if (s.entries.reduce((a, x) => a + x.sets.length, 0) === 1) return nao('Esta é a única série. Para tirar, apague o treino inteiro.');
      sets.splice(i, 1);
      if (!sets.length) s.entries.splice(e, 1);
    }),
    deleteSession: id => mudar(novo => { novo.sessions = novo.sessions.filter(s => s.id !== id); }),

    /* ---------- Ajustes e backup ---------- */
    settings: exId => ({ nome: EX[exId].nome, incremento: passoCarga(st, exId), link: st.links[exId] ?? '' }),
    saveSettings: (exId, { incremento, link = '' }) => mudar(novo => {
      const inc = parseNum(incremento), url = link.trim();
      if (!temEx(exId)) return nao('Exercício não encontrado.');
      if (!num(inc, .25, 50)) return nao('Informe um aumento entre 0,25 e 50 kg.', 'incremento');
      if (url && !okUrl(url)) return nao('O link precisa começar com https://', 'link');
      novo.incs[exId] = inc;
      if (url) novo.links[exId] = url; else delete novo.links[exId];
      return { ok: true, msg: 'Ajustes salvos.' };
    }),
    saveNote: (exId, texto) => mudar(novo => {
      const nota = texto.trim();
      if (!temEx(exId)) return nao('Exercício não encontrado.');
      if (nota.length > NOTA_MAX) return nao(`Use até ${NOTA_MAX} letras.`);
      if (nota) novo.notas[exId] = nota; else delete novo.notas[exId];
    }),
    // O aviso com a tela bloqueada é deste aparelho, por isso não vai no backup.
    avisoLigado: () => st.aviso,
    ligarAviso: sim => mudar(novo => { novo.aviso = !!sim; }),
    exportBackup() {
      const { sessions, swaps, ordem, links, incs, notas } = st;
      return new File([JSON.stringify({ app: 'anilha', v: 2, sessions, swaps, ordem, links, incs, notas })], `anilha-${localDate(hoje())}.json`, { type: 'application/json' });
    },
    markBackup: () => mudar(novo => { novo.backup = agora(); }),
    async readBackupFile(file) {
      try {
        const dados = readBackup(JSON.parse(await file.text()));
        return { ok: true, dados, treinos: dados.sessions.length };
      } catch { return nao('Este arquivo não é um backup válido do Anilha. Nada foi alterado.'); }
    },
    // Substitui o histórico e os ajustes; um treino aberto continua aberto.
    restore(dados) {
      const r = mudar(novo => {
        const { sessions, swaps, ordem, links, incs, notas = novo.notas } = structuredClone(dados);
        Object.assign(novo, { sessions, swaps, ordem, links, incs, notas });
      }, { quieto: true });
      if (r.ok) { loadError = false; avisar(); }
      return r;
    },
    backupInfo() {
      const dias = st.backup ? Math.max(0, Math.floor((agora() - st.backup) / 864e5)) : null;
      return { dias, atrasado: st.sessions.length > 0 && (dias === null || dias > 14) };
    },
  };
}

// Acesso tardio: com o armazenamento bloqueado, só tocar em localStorage já lança erro.
export const store = createStore({
  storage: { getItem: k => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v) },
  aoIniciar: () => { globalThis.navigator?.storage?.persist?.()?.catch(() => {}); },
});
globalThis.addEventListener?.('storage', e => { if (e.key === KEY) store.recarregar(); });
