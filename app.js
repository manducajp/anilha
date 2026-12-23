// Liga as telas ao store: escolhe qual tela mostrar, desenha e encaminha os toques.
// Nenhuma regra de treino mora aqui; o store decide, este arquivo mostra.
import { store, parseNum } from './store.js';
import { fmt } from './logic.js';
import { relogio, botao, icone, mostrarErro } from './ui.js';
import * as T from './telas-treino.js';
import * as D from './telas-dados.js';
import { liberarSom, avisar, toque, telaLigada } from './aparelho.js';

const $ = s => document.querySelector(s);
const tela = $('#tela'), folha = $('#folha'), recado = $('#recado'), voz = $('#voz');

// Só estado de navegação. O treino em si fica no store, que grava a cada ação.
const ui = { secao: 'inicio', fora: false, diaEscolhido: null, lombarDe: null, avisoVisto: false, extraEm: null,
  resumo: null, todas: false, todosEx: false, abertos: new Set(), confirmar: null };
let treino = null, chave = '', trocouEm = 0;

const SECOES = { inicio: 'Início', semana: 'Semana', evolucao: 'Evolução', mais: 'Mais' };

/* ---------- Qual tela? ---------- */
function telaAtual() {
  if (ui.resumo) return 'resumo';
  if (treino && !ui.fora) {
    if (treino.dorPiorou && !ui.avisoVisto && treino.lista.every(l => !l.feitas)) return 'aviso';
    return treino.passo;
  }
  return ui.lombarDe ? 'lombar' : ui.secao;
}

function diaNaTela(h) {
  if (!ui.diaEscolhido || ui.diaEscolhido === h.day.id || h.emAndamento) return h.day;
  const d = store.week().dias.find(x => x.id === ui.diaEscolhido);
  return { ...d, exercicios: d.exercicios.length };
}
const corDoTreino = () => store.home().day.id;
// A série extra vale para um ponto exato do treino: registrou ou mudou de exercício, os campos somem.
const pontoAtual = () => `${treino.exercicio.slotId}/${treino.exercicio.exId}/${treino.exercicio.feitas.length}`;
// Nunca mais que o total, mesmo se o relógio do celular for alterado no meio do descanso.
const faltaDescanso = () => Math.min(treino.descanso.total, Math.max(0, Math.ceil((treino.descanso.fim - Date.now()) / 1000)));

function html(qual) {
  switch (qual) {
    case 'resumo': return T.resumo(ui.resumo, store.backupInfo().atrasado);
    case 'aviso': return T.avisoDor(treino.dorPiorou);
    case 'exercicio': return T.exercicio(treino, ui.extraEm === pontoAtual());
    case 'descanso': return T.descanso(treino, faltaDescanso());
    case 'esforco': return T.esforco(treino);
    case 'fim': return T.fim(treino);
    case 'lombar': return T.lombar(store.home().dias.find(d => d.id === ui.lombarDe).nome);
    case 'semana': return D.semana(store.week(), ui.abertos);
    case 'evolucao': return D.evolucao(store.progress(), store.cartoes(), store.mural(), ui);
    case 'mais': return D.mais(store.backupInfo(), store.progress().sessoes.length > 0, matchMedia('(display-mode: standalone)').matches || navigator.standalone);
    case 'ciencia': return D.ciencia();
    default: { const h = store.home(); return T.inicio(h, diaNaTela(h), !!ui.diaEscolhido && ui.diaEscolhido !== h.day.id); }
  }
}

/* ---------- Desenho ---------- */
let encaixou = false; // acabou de registrar uma série: a anilha dela cai na barra
function desenhar() {
  treino = store.workout();
  ajustarHistorico();
  const qual = telaAtual();
  const nova = [qual, qual === 'exercicio' || qual === 'esforco' ? pontoAtual() + (ui.extraEm ?? '') : ''].join('|');
  const mudou = nova !== chave, foco = document.activeElement;
  // Nunca redesenhar por cima de um número que está sendo digitado.
  if (!mudou && foco?.matches?.('#tela input:not([type=file])')) return;
  const dentro = tela.contains(foco), focoId = dentro ? foco.id : '';
  tela.innerHTML = html(qual);
  tela.className = `t-${qual} ${ui.resumo ? ui.resumo.day : treino && !ui.fora ? corDoTreino() : ''}${mudou && chave ? ' entra' : ''}${encaixou ? ' encaixa' : ''}`;
  encaixou = false;
  const secao = qual === 'ciencia' ? 'mais' : qual, nav = $('#secoes');
  nav.hidden = !(secao in SECOES);
  nav.innerHTML = Object.entries(SECOES).map(([k, n]) => botao('secao', `${icone(k === secao ? `${k}_on` : k)}<span>${n}</span>`, { v: k, extra: k === secao ? 'aria-current="page"' : '' })).join('');
  if (mudou) {
    const primeira = chave === '';
    chave = nova; trocouEm = Date.now();
    if (!primeira) { scrollTo(0, 0); tela.querySelector('h1')?.focus({ preventScroll: true }); }
  } else if (dentro) (document.getElementById(focoId) || tela.querySelector('h1'))?.focus({ preventScroll: true });
  telaLigada(!!treino);
}

const falar = t => { voz.textContent = ''; setTimeout(() => { voz.textContent = t; }, 60); };
let recadoT;
function avisarNaTela(texto, act, rotulo, v = '') {
  recado.innerHTML = `<p></p>${act ? botao(act, rotulo, { v }) : ''}`;
  recado.firstChild.textContent = texto; recado.hidden = false; falar(texto);
  clearTimeout(recadoT); recadoT = setTimeout(() => { recado.hidden = true; }, 7000);
}

// Toda ação do store responde {ok}. Se não deu certo, a pessoa precisa saber, e o aviso fica até ela fechar.
function deuCerto(r, texto) {
  if (r?.ok === false) { avisarNaTela(r.msg, 'fecharRecado', 'Fechar'); clearTimeout(recadoT); return false; }
  if (texto) avisarNaTela(texto);
  return true;
}

/* ---------- Botão voltar do celular ---------- */
// O histórico do navegador tem um degrau por nível abaixo do Início: tela, tela dentro dela, folha aberta.
// No Início, sem folha, não sobra degrau, e voltar sai do aplicativo.
history.scrollRestoration = 'manual';
let recuando = false;
function nivel() {
  const qual = telaAtual();
  return (qual === 'inicio' ? 0 : qual === 'ciencia' || (qual === 'fim' && treino.encerrando) ? 2 : 1) + (folha.open ? 1 : 0);
}
function ajustarHistorico() {
  if (recuando) return; // o popstate deste recuo chama de novo
  const alvo = nivel(), tem = history.state?.nivel ?? 0;
  for (let n = tem + 1; n <= alvo; n++) history.pushState({ nivel: n }, '');
  if (tem > alvo) { recuando = true; history.go(alvo - tem); }
}
function voltar() {
  const qual = telaAtual();
  if (folha.open) fecharFolha();
  else if (qual === 'resumo') ACOES.fecharResumo();
  else if (qual === 'lombar') ACOES.cancelarInicio();
  else if (qual === 'ciencia') ACOES.secao('mais');
  else if (qual in SECOES) ACOES.secao('inicio');
  else if (qual === 'fim' && treino.encerrando) ACOES.voltarTreino();
  else ACOES.pausar();
}
addEventListener('popstate', e => {
  if (recuando) recuando = false;
  else if ((e.state?.nivel ?? 0) < nivel()) voltar();
  ajustarHistorico();
});

/* ---------- Folhas ---------- */
let abriu = '';
function abrirFolha(conteudo) {
  if (!folha.open) abriu = document.activeElement?.id || '';
  folha.innerHTML = conteudo;
  folha.className = treino && !ui.fora ? corDoTreino() : '';
  recado.hidden = true;
  if (!folha.open) folha.showModal();
  ajustarHistorico();
  folha.scrollTop = 0; $('#folha-titulo').focus();
}
const fecharFolha = () => { if (folha.open) folha.close(); };
folha.addEventListener('close', () => {
  ui.confirmar = null;
  ajustarHistorico();
  if (document.activeElement === document.body) (document.getElementById(abriu) || tela.querySelector('h1'))?.focus({ preventScroll: true });
});
const confirmar = c => { abrirFolha(T.folhaConfirmar(c)); ui.confirmar = c.fazer; };

/* ---------- Entrada de carga e repetições ---------- */
// Atualiza só os números, para o teclado e o foco ficarem onde estão.
function atualizarEntrada(menosEste) {
  treino = store.workout();
  const { entrada } = treino.exercicio;
  for (const k of ['w', 'r']) {
    const el = document.getElementById(k);
    if (el !== menosEste) el.value = fmt(entrada[k]);
    if (entrada[k] != null) mostrarErro(k, '');
  }
  $('#feita').textContent = T.rotuloFeita(entrada.w);
}
let quieto = false;
const semDesenhar = fn => { quieto = true; try { return fn(); } finally { quieto = false; } };

function mudar(campo, passo) {
  if (!deuCerto(semDesenhar(() => store.bump(campo, passo)))) return;
  atualizarEntrada();
  const v = treino.exercicio.entrada[campo];
  falar(campo === 'w' ? `${fmt(v)} quilos` : `${fmt(v)} ${treino.exercicio.tempo ? 'segundos' : 'repetições'}`);
}

/* ---------- Ações dos botões ---------- */
const sairDoTreino = () => { Object.assign(ui, { fora: false, diaEscolhido: null, lombarDe: null, secao: 'inicio' }); };

const ACOES = {
  secao: v => { ui.secao = v; ui.todas = ui.todosEx = false; desenhar(); },
  dia: v => { ui.diaEscolhido = v; desenhar(); scrollTo(0, 0); falar(`${store.home().dias.find(d => d.id === v).nome} escolhido`); },
  comecar: v => { ui.lombarDe = v; desenhar(); },
  cancelarInicio: () => { ui.lombarDe = null; desenhar(); },
  dorAntes: v => {
    const antes = { ...ui };
    Object.assign(ui, { lombarDe: null, fora: false, avisoVisto: false });
    if (!deuCerto(store.start(antes.lombarDe, v))) Object.assign(ui, antes);
    desenhar();
  },
  avisoVisto: () => { ui.avisoVisto = true; desenhar(); },
  continuar: () => { ui.fora = false; desenhar(); },
  pausar: () => { ui.fora = true; ui.secao = 'inicio'; desenhar(); },

  mudarW: v => mudar('w', +v),
  mudarR: v => mudar('r', +v),
  feita: () => {
    encaixou = true;
    const res = store.logSet();
    encaixou = false;
    if (res.ok) toque();
    if (res.campo) mostrarErro(res.campo, res.msg);
    else if (res.campo !== null) deuCerto(res) && (recado.hidden = true);
  },
  desfazer: () => { if (deuCerto(store.undoLast())) falar('Série desfeita'); },
  mais30: () => { if (deuCerto(store.addRest(30))) falar('Mais 30 segundos'); },
  pularDescanso: () => deuCerto(store.skipRest()),
  esforco: v => deuCerto(store.rate(v)),

  menu: () => abrirFolha(T.folhaMenu(treino)),
  irPara: v => { fecharFolha(); ui.extraEm = null; deuCerto(store.goTo(v)); },
  como: () => abrirFolha(T.folhaComo(treino.exercicio)),
  trocar: () => abrirFolha(T.folhaTroca(treino.exercicio, 'fazerTroca')),
  fazerTroca: v => {
    const r = store.swap(v);
    if (!r.ok) { $('#folha-erro').textContent = r.msg; return; }
    fecharFolha();
  },
  pular: () => {
    const { nome, slotId } = treino.exercicio;
    if (!deuCerto(store.skipExercise())) return;
    if (treino.passo === 'fim') recado.hidden = true; // o fim já oferece voltar
    else avisarNaTela(`Pulado: ${nome}`, 'despular', 'Voltar a ele', slotId);
  },
  seguir: () => deuCerto(store.skipExercise()),
  abrirExtra: () => { ui.extraEm = pontoAtual(); desenhar(); },
  fecharExtra: () => { ui.extraEm = null; desenhar(); },
  despular: v => { recado.hidden = true; deuCerto(store.goTo(v)); },
  fecharRecado: () => { recado.hidden = true; },

  corrigir: v => abrirFolha(T.folhaCorrigir(treino.exercicio, +v)),
  passoCorrigir: (v, b) => {
    const f = b.closest('form'), el = b.parentElement.querySelector('input');
    const passo = el.id === 'cw' ? +f.dataset.passo : f.dataset.tempo ? 5 : 1;
    el.value = fmt(Math.max(0, (parseNum(el.value) ?? 0) + passo * v)); mostrarErro(el.id, ''); falar(el.value);
  },
  apagarSerie: v => { fecharFolha(); deuCerto(store.removeSet(+v), 'Série apagada'); },

  pedirEncerrar: () => {
    const f = treino.lista.reduce((a, l) => a + l.feitas, 0), t = treino.lista.reduce((a, l) => a + l.series, 0);
    if (!f) { fecharFolha(); deuCerto(store.encerrar()); return; }
    confirmar({ titulo: 'Encerrar agora?', texto: `Você fez ${f} de ${t} séries. Elas serão salvas.`, sim: 'Encerrar treino', nao: 'Continuar treinando',
      fazer: () => deuCerto(store.encerrar()) });
  },
  voltarTreino: () => deuCerto(store.voltarAoTreino()),
  pedirDescarte: () => {
    const fazer = () => { if (!deuCerto(store.discard(), 'Treino descartado')) return; sairDoTreino(); desenhar(); };
    // Sem série feita não há o que perder, então não há o que confirmar.
    if (treino.lista.every(l => !l.feitas)) { fecharFolha(); fazer(); return; }
    confirmar({ titulo: 'Descartar treino?', texto: 'As séries deste treino serão apagadas. Não dá para desfazer.', sim: 'Descartar', nao: 'Continuar treinando', fazer });
  },
  dorDepois: v => {
    const r = store.finish(v);
    if (!deuCerto(r)) return;
    sairDoTreino(); ui.resumo = r; desenhar();
  },
  fecharResumo: () => { ui.resumo = null; desenhar(); },
  irBackup: () => { ui.resumo = null; ui.secao = 'mais'; desenhar(); },

  trocaSemana: slotId => {
    const e = store.week().dias.flatMap(d => d.exercicios).find(x => x.slotId === slotId);
    abrirFolha(T.folhaTroca(e, 'fazerTrocaSemana'));
  },
  fazerTrocaSemana: (v, b) => {
    const r = store.swapSlot(b.dataset.slot, v);
    if (!r.ok) { $('#folha-erro').textContent = r.msg; return; }
    fecharFolha(); avisarNaTela('Exercício trocado');
  },
  ajustar: exId => abrirFolha(T.folhaAjustes(exId, store.settings(exId))),
  verTodos: () => { ui.todas = true; desenhar(); },
  verTodosEx: () => { ui.todosEx = true; desenhar(); },
  verEx: v => abrirFolha(D.folhaEvolucao(store.cartoes().find(c => c.id === v), store.exerciseHistory(v))),
  apagarTreino: id => confirmar({ titulo: 'Apagar este treino?', texto: 'Ele sai do histórico e dos gráficos. Não dá para desfazer.', sim: 'Apagar treino',
    fazer: () => deuCerto(store.deleteSession(id), 'Treino apagado') }),
  exportar: async () => {
    try {
      const arquivo = store.exportBackup();
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [arquivo] })) await navigator.share({ files: [arquivo] });
      else {
        const url = URL.createObjectURL(arquivo);
        Object.assign(document.createElement('a'), { href: url, download: arquivo.name }).click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      }
      deuCerto(store.markBackup(), 'Backup criado');
    } catch (e) { if (e.name !== 'AbortError') avisarNaTela('Não foi possível criar o backup. Tente de novo.'); }
  },
  confirmado: () => { const f = ui.confirmar; fecharFolha(); f?.(); },
  fechar: fecharFolha,
};

/* ---------- Eventos ---------- */
document.addEventListener('click', e => {
  if (treino) liberarSom();
  const b = e.target.closest('[data-act]');
  if (!b) { if (e.target === folha) fecharFolha(); return; }
  // Um toque duplo não pode acertar o botão da tela que acabou de aparecer. "Série feita" e "Pular descanso"
  // ocupam o mesmo lugar, então a espera ali é maior.
  const espera = { pularDescanso: 1200, feita: 600 }[b.dataset.act] ?? 350;
  if (tela.contains(b) && Date.now() - trocouEm < espera) return;
  ACOES[b.dataset.act](b.dataset.v ?? '', b);
});

document.addEventListener('input', e => {
  const { id } = e.target;
  if (id === 'w' || id === 'r') {
    deuCerto(semDesenhar(() => store.setInput({ [id]: e.target.value })));
    atualizarEntrada(e.target);
  } else if (id === 'cw' || id === 'cr') mostrarErro(id, '');
});
document.addEventListener('focusin', e => { if (e.target.matches('.passo input')) e.target.select(); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.target.id === 'w' || e.target.id === 'r')) e.target.blur(); });

document.addEventListener('submit', e => {
  e.preventDefault();
  const { form, v } = e.target.dataset;
  if (form === 'corrigir') {
    const r = store.editSet(+v, { w: $('#cw').value, r: $('#cr').value });
    if (!r.ok) { if (r.campo) mostrarErro(`c${r.campo}`, r.msg); else { fecharFolha(); deuCerto(r); } return; }
    fecharFolha(); avisarNaTela('Série corrigida');
  }
  if (form === 'ajustes') {
    const r = store.saveSettings(v, { incremento: $('#inc').value, link: $('#lnk').value });
    if (!r.ok) { $('#folha-erro').textContent = r.msg; return; }
    fecharFolha(); avisarNaTela('Ajustes salvos');
  }
});

document.addEventListener('toggle', e => {
  const { dia } = e.target.dataset || {};
  if (dia) ui.abertos[e.target.open ? 'add' : 'delete'](dia);
}, true);

document.addEventListener('change', async e => {

  if (e.target.id === 'arquivo' && e.target.files[0]) {
    const r = await store.readBackupFile(e.target.files[0]); e.target.value = '';
    if (!r.ok) { avisarNaTela(r.msg); return; }
    const n = store.progress().sessoes.length;
    confirmar({ titulo: 'Restaurar este backup?', texto: `Ele tem ${r.treinos} ${r.treinos === 1 ? 'treino' : 'treinos'} e substitui ${n === 1 ? 'o que está' : `os ${n} que estão`} neste celular.`, sim: 'Restaurar backup',
      fazer: () => deuCerto(store.restore(r.dados), 'Backup restaurado') });
  }
});

// Gráfico: o dedo ou o mouse em qualquer altura escolhe o ponto mais próximo.
for (const tipo of ['pointermove', 'pointerdown']) document.addEventListener(tipo, e => {
  const svg = e.target.closest?.('.grafico svg'); if (!svg) return;
  const fig = svg.parentElement, r = svg.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * 340;
  const [x, y, dito] = JSON.parse(fig.dataset.pts).reduce((a, b) => Math.abs(b[0] - px) < Math.abs(a[0] - px) ? b : a);
  fig.querySelector('.ponto').textContent = dito;
  const mira = fig.querySelector('.mira'), alvo = fig.querySelector('.alvo');
  mira.setAttribute('x1', x); mira.setAttribute('x2', x); alvo.setAttribute('cx', x); alvo.setAttribute('cy', y);
});

/* ---------- Relógio do descanso ---------- */
let falhouEm = null; // sem isto, um celular sem espaço repetiria o aviso quatro vezes por segundo
function bater() {
  if (treino?.passo !== 'descanso' || treino.descanso.fim === falhouEm) return;
  const falta = faltaDescanso();
  if (falta <= 0) {
    const { fim } = treino.descanso, atraso = Date.now() - fim;
    if (!deuCerto(store.restDone())) falhouEm = fim;
    if (atraso < 60000) { avisar(); falar('Descanso terminou'); }
    return;
  }
  const el = $('#falta'); if (!el) return;
  if (el.textContent !== relogio(falta)) el.textContent = relogio(falta);
  $('#anel').style.strokeDashoffset = 1 - falta / Math.max(treino.descanso.total, 1);
}
setInterval(bater, 250);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { bater(); if (!treino) desenhar(); } });

store.subscribe(() => { if (!quieto) desenhar(); });
desenhar();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
