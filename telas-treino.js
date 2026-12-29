// Telas do treino, na ordem em que aparecem. Cada função recebe dados do store e devolve HTML.
import { DOR } from './store.js';
import { fmt } from './logic.js';
import { esc, plural, dataCurta, relogio, serieTxt, marcaTxt, botao, escolhas, campo, icone } from './ui.js';
import { figura } from './figuras.js';

/* ---------- Início ---------- */
// dia: {id, nome, foco, dia, exercicios, series}; escolhido: a pessoa tocou em outro dia; plano: o dia em week()
export function inicio(h, dia, escolhido, plano) {
  const feito = h.dias.find(d => d.id === dia.id)?.feito;
  let linha = plural(dia.exercicios, 'exercício', 'exercícios') + (dia.series ? `, ${plural(dia.series, 'série', 'séries')}` : '');
  let antes = 'Treino de hoje', titulo = dia.nome, acao = botao('comecar', 'Começar treino', { v: dia.id, classe: 'cheio' });
  if (h.emAndamento) {
    antes = `Treino pausado${h.iniciado ? `, iniciado ${h.iniciado}` : ''}`; linha = 'O que você já fez está guardado.'; acao = botao('continuar', 'Continuar treino', { classe: 'cheio' });
  } else if (escolhido) {
    antes = `Treino de ${dia.dia.toLowerCase()}`;
    if (feito) antes += ', já feito nesta semana';
  } else if (h.rest) {
    antes = ''; titulo = 'Hoje é descanso'; acao = botao('comecar', `Adiantar ${esc(dia.nome)}`, { v: dia.id, classe: 'contorno' });
  } else if (feito) {
    antes = h.feitoHoje ? 'Feito hoje. Bom descanso.' : 'Já feito nesta semana'; acao = botao('comecar', 'Treinar de novo', { v: dia.id, classe: 'contorno' });
  }
  return `<section class="inicio ${esc(dia.id)}">
    <div class="disco-grande" aria-hidden="true"></div>
    <div class="abertura">${antes ? `<p>${esc(antes)}</p>` : ''}<h1 tabindex="-1">${esc(titulo)}</h1>
      ${antes ? '' : `<p class="proximo">Próximo: ${esc(dia.nome)}, ${esc(dia.dia.toLowerCase())}</p>`}
      ${dia.foco ? `<p>${esc(dia.foco)}</p>` : ''}<p>${linha}</p></div>
    ${h.loadError ? `<div class="aviso"><p>Não consegui ler os dados deste celular. Nada foi apagado.</p>${botao('secao', 'Restaurar backup', { v: 'mais', classe: 'texto' })}</div>` : ''}
    ${acao}
    ${h.emAndamento ? '' : `<h2 id="outro">Escolher outro dia</h2>
    <div class="dias" role="group" aria-labelledby="outro">${h.dias.map(d => botao('dia',
      `<i class="disco ${esc(d.id)}${d.feito ? ' ok' : ''}" aria-hidden="true">${d.feito ? icone('feito') : ''}</i><b>${esc(d.curto)}</b><span>${esc(d.nome)}</span>${d.feito ? '<span class="so-leitor">, feito</span>' : ''}`,
      { v: d.id, id: `dia-${d.id}`, extra: `aria-pressed="${d.id === dia.id}"` })).join('')}</div>
    <h2 id="exercicios">Exercícios de ${esc(dia.nome)}</h2>
    <p class="miudo">Arraste ${icone('alca')} para mudar a ordem. Ela vale para as próximas semanas.</p>
    <ul class="ordem" data-dia="${esc(dia.id)}" aria-labelledby="exercicios">${plano.exercicios.map(e => `<li data-slot="${esc(e.slotId)}">
      <button type="button" class="alca" data-alca aria-label="Mudar a posição de ${esc(e.nome)}. Use as setas do teclado.">${icone('alca')}</button>
      <p><b>${esc(e.nome)}</b><span>${esc(e.faixa.replace('-', '–'))}</span></p>${botao('trocaSemana', 'Trocar', { v: e.slotId, id: `sem-${e.slotId}`, classe: 'texto', extra: `aria-label="Trocar ${esc(e.nome)}"` })}</li>`).join('')}</ul>
    ${plano.mudou ? botao('ordemOriginal', `${icone('desfazer')}Voltar à ordem original`, { v: dia.id, classe: 'tecla' }) : ''}`}
  </section>`;
}

/* ---------- Lombar, antes e depois ---------- */
export const lombar = nome => `<section class="pergunta">
  <header class="barra">${botao('cancelarInicio', 'Voltar', { classe: 'tecla' })}<p>${esc(nome)}</p></header>
  <h1 tabindex="-1">Como está a lombar?</h1><p>O treino se ajusta à resposta.</p>${escolhas('dorAntes', DOR)}</section>`;

export const avisoDor = quando => `<section class="pergunta">
  <h1 tabindex="-1">Hoje, vá mais leve</h1>
  <p>${quando === 'hoje' ? 'A lombar pede cuidado' : 'A lombar piorou no treino anterior'}, então nenhuma carga sobe hoje.</p>
  <p>Se a dor descer pela perna, ou vier com dormência ou fraqueza, não treine e procure avaliação.</p>
  <div class="base">${botao('avisoVisto', 'Entendi, treinar leve', { classe: 'cheio' })}${botao('pedirDescarte', 'Não treinar hoje', { classe: 'texto' })}</div></section>`;

/* ---------- Moldura do treino ---------- */
const topo = w => `<header class="barra">${botao('pausar', `${icone('pausar')}Pausar`, { classe: 'tecla', extra: 'aria-label="Pausar, o treino fica guardado"' })}
    <p>${w.completos} de ${w.total} feitos${w.iniciado ? `<small>Iniciado ${w.iniciado}</small>` : ''}</p>${botao('lista', `${icone('lista')}Lista`, { classe: 'tecla', id: 'lista', extra: 'aria-label="Lista de exercícios"' })}</header>
  <ol class="trilho" aria-hidden="true">${w.lista.map(l => `<li class="${l.estado}" style="--p:${Math.round(Math.min(1, l.feitas / l.series) * 100)}%"></li>`).join('')}</ol>`;

/* ---------- Lista do treino ---------- */
// A linha de um exercício, igual na Lista e em Faltam. agora: é o exercício em que a pessoa está.
const linhaExercicio = (l, agora) => {
  const feito = l.feitas >= l.series, quanto = feito ? 'Feito' : l.feitas ? `${l.feitas} de ${plural(l.series, 'série', 'séries')}` : plural(l.series, 'série', 'séries');
  const extra = l.semResposta ? 'faltou dizer como foi' : l.alterna ? `alterna com ${l.alterna}` : l.depois ? 'ficou para depois' : '';
  return `<li>${botao('irPara', `<i class="conta${feito ? ' ok' : l.feitas ? ' meio-feito' : ''}" aria-hidden="true">${feito ? icone('feito') : ''}</i><b>${esc(l.nome)}</b><span>${[agora ? 'Agora' : '', quanto, esc(extra)].filter(Boolean).join(', ')}</span>`, { v: l.slotId, extra: agora ? 'aria-current="step"' : '' })}</li>`;
};

// falta: segundos de descanso em andamento, ou null
export function lista(w, falta, pares) {
  const tudo = w.completos === w.total, algum = w.lista.some(l => l.feitas), par = w.lista.filter(l => l.alterna);
  return `<section class="treino lista-treino">
    <header class="barra">${botao('pausar', `${icone('pausar')}Pausar`, { classe: 'tecla', extra: 'aria-label="Pausar, o treino fica guardado"' })}
      <p>${w.completos} de ${w.total} feitos${w.iniciado ? `<small>Iniciado ${w.iniciado}</small>` : ''}</p></header>
    <h1 tabindex="-1">${tudo ? 'Tudo feito' : esc(w.dayNome)}</h1>
    <p>${tudo ? 'Toque em um exercício para rever, ou encerre o treino.' : 'Toque no exercício que quer fazer.'}</p>
    ${falta == null ? '' : `<div class="cartao faixa"><span>Descanso</span><b id="falta" role="timer">${relogio(falta)}</b>${botao('fecharLista', 'Voltar', { classe: 'tecla', extra: 'aria-label="Voltar ao descanso"' })}</div>`}
    <ul class="roteiro">${w.lista.map(l => linhaExercicio(l, l.estado === 'atual')).join('')}</ul>
    ${par.length ? botao('pararDeAlternar', 'Parar de alternar', { classe: 'tecla' }) : pares.itens.length ? botao('abrirAlternar', `${icone('trocar')}Alternar dois exercícios`, { classe: 'tecla', id: 'alternar' }) : ''}
    ${botao('pedirDescarte', `${icone('apagar')}Descartar treino`, { classe: 'texto perigo' })}
    <div class="base">${botao('encerrar', 'Encerrar treino', { classe: tudo ? 'cheio' : 'contorno', extra: algum ? '' : 'hidden' })}</div></section>`;
}

// a: primeiro exercício já escolhido, ou null
export const folhaAlternar = (p, a) => `${cabeca(a ? 'Alternar com qual?' : 'Alternar dois exercícios')}
  <p>${a ? `Você faz uma série de ${esc(a.nome)}, descansa e faz uma do outro.` : 'Você faz uma série de cada, com descanso entre elas. Vale só para hoje.'}</p>
  ${!a && p.sugerido ? `<h3>Sugestão</h3><div class="escolhas">${botao('alternarPar', p.sugerido.map(x => `<b>${esc(x.nome)}</b>`).join(''), { v: p.sugerido.map(x => x.slotId).join(' ') })}</div><h3>Ou escolha o primeiro</h3>` : ''}
  <ul class="lista">${(a ? a.com : p.itens).map(x => `<li>${botao(a ? 'alternarPar' : 'abrirAlternar', `<b>${esc(x.nome)}</b>`, { v: a ? `${a.slotId} ${x.slotId}` : x.slotId })}</li>`).join('')}</ul>
  <p class="miudo">Só aparecem os que não usam o mesmo músculo nem exigem a lombar juntos.</p>`;

/* ---------- Exercício ---------- */
const serieCurta = (ex, s) => `${s.w ? `<b>${fmt(s.w)}</b>` : ''}<span>${ex.tempo ? `${s.r} s` : `×${s.r}`}</span>`;
// Cada série feita é uma anilha na barra. tocar: dá para corrigir a série tocando nela.
function anilhas(ex, tocar) {
  const n = Math.max(ex.series, ex.feitas.length);
  return `<div class="series"${tocar ? '' : ' aria-hidden="true"'}>${Array.from({ length: n }, (_, i) => {
    const s = ex.feitas[i];
    if (!s) return `<i class="${tocar && i === ex.feitas.length ? 'agora' : ''}" aria-hidden="true">${i + 1}</i>`;
    const dentro = serieCurta(ex, s);
    if (!tocar) return `<i class="feita">${dentro}</i>`;
    return botao('corrigir', dentro,
      { v: String(i), id: `serie-${i}`, extra: `aria-label="Série ${i + 1}: ${serieTxt(ex, s)}. Corrigir"` });
  }).join('')}</div>`;
}

export const aquecimento = ex => ex.aquecer ? `Aqueça com ${ex.aquecer.map(s => `${s.barra ? 'só a barra' : `${fmt(s.w)}\u00a0kg`}\u00a0×\u00a0${s.r}`).join(' e ')}.` : 'Antes, faça 2 séries leves para aquecer.';
export const rotuloFeita = w => w == null ? 'Informar a carga' : 'Série feita';

// Na primeira vez, o campo explica como anotar a carga; depois, mostra a da última vez. A explicação segue em "Como fazer".
const campoCarga = (id, act, ex, valor) => campo({ id, act, rotulo: 'Carga em kg', nota: ex.ultimaCarga == null ? ex.cargaLabel : '',
  ultima: ex.ultimaCarga == null ? '' : ex.ultimaCarga ? `${fmt(ex.ultimaCarga)} kg` : 'sem peso extra', valor: fmt(valor), menos: 'Diminuir a carga', mais: 'Aumentar a carga' });
const campoReps = (id, act, ex, valor) => campo({ id, act, rotulo: ex.tempo ? 'Segundos feitos' : 'Repetições feitas', nota: `${ex.min ? `meta: ${ex.min} a ${ex.max}` : 'total'}${ex.porLado ? ', de cada lado' : ''}`, valor: fmt(valor), menos: 'Diminuir', mais: 'Aumentar' });

// extra: a pessoa pediu para registrar uma série além das previstas
export function exercicio(w, extra) {
  const ex = w.exercicio, completo = ex.feitas.length >= ex.series;
  const qual = extra ? 'Série extra' : completo ? 'Séries completas' : `Série ${ex.feitas.length + 1} de ${ex.series}`;
  // A sugestão aparece antes da primeira série; o aviso de dor, em todas.
  const frase = !completo && (!ex.feitas.length || ex.sugestao.kind === 'pain') ? ` ${esc(ex.sugestao.texto)}.` : '';
  const alto = `<section class="treino">${topo(w)}
    <div class="meio">
      <div class="titulo"><h1 tabindex="-1">${esc(ex.nome)}</h1>${botao('anotar', icone('anotar'), { classe: 'tecla', id: 'anotar', extra: `aria-label="${ex.nota ? 'Mudar anotação' : 'Escrever anotação'}"` })}</div>
      ${ex.nota ? `<p class="anotacao"><b>Anotação:</b> ${esc(ex.nota)}</p>` : ''}
      ${figura(ex.exId)}
      ${anilhas(ex, true)}
      <p class="frase"><b>${qual}.</b>${frase}</p>
      ${ex.alterna ? `<p class="miudo">Alternando com ${esc(ex.alterna)}.</p>` : ''}
      ${ex.feitas.length === 1 || completo ? '<p class="miudo">Toque em uma série feita para corrigir.</p>' : ''}`;
  if (completo && !extra) return `${alto}</div>
    <div class="base">${botao('seguir', 'Seguir treino', { classe: 'cheio' })}${botao('abrirExtra', 'Registrar série extra', { classe: 'tecla' })}</div></section>`;
  return `${alto}
      ${w.lista.every(l => !l.feitas) ? `<p class="miudo" id="aquecer">${aquecimento(ex)}</p>` : ''}
      ${!ex.exigeLombar ? '' : w.dorPiorou ? '<p class="aviso">Exige a lombar. Hoje, prefira trocar. Se fizer, pare com 3 repetições sobrando.</p>' : '<p class="miudo">Exige a lombar: pare com 3 repetições sobrando.</p>'}
      <div class="painel">${campoCarga('w', 'mudarW', ex, ex.entrada.w)}
      ${campoReps('r', 'mudarR', ex, ex.entrada.r)}</div>
    </div>
    <div class="base">${botao('feita', rotuloFeita(ex.entrada.w), { classe: 'cheio', id: 'feita' })}
      ${extra ? botao('fecharExtra', 'Cancelar série extra', { classe: 'tecla' }) : `<div class="tres">${botao('como', 'Como fazer', { classe: 'tecla', id: 'como' })}${botao('trocar', `${icone('trocar')}Trocar`, { classe: 'tecla', id: 'trocar', extra: 'aria-label="Trocar exercício"' })}${botao('adiar', 'Fazer depois', { classe: 'tecla' })}</div>`}</div>
  </section>`;
}

/* ---------- Descanso ---------- */
// A borda da anilha: vazio vai de 0 (cheia) a 1.
const anel = vazio => `<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="88"/><circle class="fio" cx="100" cy="100" r="88" pathLength="1" style="stroke-dashoffset:${vazio}"/><circle id="anel" cx="100" cy="100" r="88" pathLength="1" style="stroke-dashoffset:${vazio}"/><circle class="sulco" cx="100" cy="100" r="95"/><circle class="sulco" cx="100" cy="100" r="81"/></svg>`;
export function descanso(w, falta) {
  const d = w.descanso, ex = w.exercicio, total = Math.max(d.total, 1), seg = w.seguinte;
  return `<section class="treino descanso">${topo(w)}
    <div class="meio">
      ${ex.feitas.length ? `<p class="registrada">Série ${ex.feitas.length} registrada: ${serieTxt(ex, ex.feitas.at(-1))}</p>${anilhas(ex)}` : ''}
      <div class="relogio">${anel(1 - falta / total)}<div class="hora"><h1 tabindex="-1">Descanso</h1><b id="falta" role="timer">${relogio(falta)}</b><small>de ${relogio(d.total)}</small></div></div>
      ${seg ? `<div class="cartao seguir"><p><span>A seguir, série ${seg.serie} de ${seg.series}</span><b>${esc(seg.nome)}</b></p>${seg.w ? `<strong>${fmt(seg.w)} kg</strong>` : ''}</div>` : ''}</div>
    <div class="base">${botao('pularDescanso', 'Pular descanso', { classe: 'contorno' })}
      <div class="tres">${botao('mais30', '+30 s', { classe: 'tecla', id: 'mais30', extra: 'aria-label="+30 s, mais 30 segundos"' })}${botao('lista', 'Escolher outro', { classe: 'tecla', extra: 'aria-label="Escolher outro exercício"' })}${w.podeDesfazer ? botao('desfazer', `${icone('desfazer')}Desfazer`, { classe: 'tecla', extra: 'aria-label="Desfazer última série"' }) : ''}</div></div></section>`;
}

/* ---------- Como foi? ---------- */
export function esforco(w) {
  const ex = w.exercicio;
  return `<section class="treino">${topo(w)}
    <div class="meio"><p class="antes">${esc(ex.nome)}</p><h1 tabindex="-1">Como foi a última série?</h1>${anilhas(ex)}
    ${escolhas('esforco', [
    { id: 'facil', nome: 'Fácil', sub: 'Daria para fazer outras 4 ou mais' },
    { id: 'ponto', nome: 'No ponto', sub: ex.exigeLombar ? 'Daria para fazer outras 3' : 'Daria para fazer outras 1 a 3' },
    { id: 'limite', nome: 'No limite', sub: ex.exigeLombar ? 'Daria para fazer no máximo mais 2' : 'Não daria para fazer mais nenhuma' }])}</div>
    ${w.podeDesfazer ? `<div class="base">${botao('desfazer', `${icone('desfazer')}Desfazer última série`, { classe: 'tecla' })}</div>` : ''}</section>`;
}

/* ---------- Fim ---------- */
// Antes da pergunta final, o que ainda falta, com um toque para voltar.
export function faltam(w) {
  const f = w.lista.filter(l => l.feitas < l.series);
  return `<section class="pergunta">
    <header class="barra">${botao('voltarTreino', 'Voltar ao treino', { classe: 'tecla' })}</header>
    <h1 tabindex="-1">${f.length === 1 ? 'Falta 1 exercício' : `Faltam ${f.length} exercícios`}</h1><p>Toque para fazer agora, ou encerre assim mesmo.</p>
    <ul class="roteiro">${f.map(l => linhaExercicio(l)).join('')}</ul>
    <div class="base">${botao('encerrarAssim', 'Encerrar assim mesmo', { classe: 'contorno' })}</div></section>`;
}
export function fim(w) {
  if (w.lista.every(l => !l.feitas)) return `<section class="pergunta">
    <h1 tabindex="-1">Nenhuma série feita</h1><p>Não há o que salvar neste treino.</p>
    <div class="base">${botao('voltarTreino', 'Voltar ao treino', { classe: 'cheio' })}${botao('pedirDescarte', `${icone('apagar')}Descartar treino`, { classe: 'texto perigo' })}</div></section>`;
  const responder = w.lista.find(l => l.semResposta);
  return `<section class="pergunta">
    <header class="barra">${botao('voltarTreino', 'Voltar ao treino', { classe: 'tecla' })}</header>
    <h1 tabindex="-1">Como terminou a lombar?</h1>
    <p>Toque na resposta para salvar o treino.</p>${escolhas('dorDepois', DOR)}
    ${responder ? `<div class="aviso"><p>${esc(responder.nome)}: faltou dizer se foi fácil ou difícil.</p>${botao('irPara', 'Responder', { v: responder.slotId, classe: 'texto' })}</div>` : ''}</section>`;
}

function proximaVez(r) {
  if (r.dor) return `<h2>Na próxima vez, vá mais leve</h2>
    <p>${r.dor === 'subiu' ? 'A dor na lombar aumentou neste treino.' : 'A lombar terminou com dor.'} Se ela não melhorar, procure avaliação.</p>`;
  const cargas = (titulo, itens) => itens.length ? `<h2>${titulo}</h2><ul class="cartao marcas">${itens.map(s => `<li><b>${esc(s.nome)}</b><strong><span class="so-leitor">de ${fmt(s.de)} para ${fmt(s.para)} kg</span><span aria-hidden="true">${fmt(s.de)} <i>→</i> ${fmt(s.para)} kg</span></strong></li>`).join('')}</ul>` : '';
  const nomes = (titulo, itens) => itens.length ? `<h2>${titulo}</h2><p>${itens.map(esc).join(', ')}</p>` : '';
  const mudam = cargas('Na próxima vez, suba', r.sobem) + cargas('Na próxima vez, reduza', r.reduzem)
    + nomes('Sem avanço: vale trocar o exercício', r.travados) + nomes('Troque por uma versão mais leve', r.trocar) + nomes('Mantenha a carga e termine com mais folga', r.limite);
  const resto = r.buscarReps ? 'mantenha as cargas e busque mais repetições.' : 'mantenha as cargas.';
  if (!mudam) return `<p>Na próxima vez, ${resto}</p>`;
  return mudam + (r.buscarReps ? `<p>Nos outros exercícios, ${resto}</p>` : '');
}

const MARCAS = 3; // mais que isso vira lista, não destaque
export const resumo = (r, backupAtrasado) => `<section class="pergunta">
  <h1 tabindex="-1">Treino salvo</h1>
  <div class="relogio final${r.series >= r.total ? ' inteiro' : ''}${r.marcas.length ? ' menor' : ''}">${anel(1 - Math.min(1, r.series / r.total))}<b>${r.series}<small>de ${r.total} séries</small></b></div>
  ${r.primeiro && !r.dor ? '<p class="centro">Este é o seu ponto de partida. As próximas marcas saem daqui.</p>' : ''}
  ${r.marcas.length ? `<h2>${r.marcas.length === 1 ? 'Sua melhor marca' : 'Suas melhores marcas'}</h2><ul class="cartao marcas recordes">${r.marcas.slice(0, MARCAS).map(m => `<li><b>${esc(m.nome)}</b><strong>${marcaTxt(m)}</strong></li>`).join('')}</ul>${r.marcas.length > MARCAS ? `<p class="miudo">E mais ${r.marcas.length - MARCAS} em Evolução.</p>` : ''}` : ''}
  ${proximaVez(r)}
  <div class="base">${botao('fecharResumo', 'Concluir', { classe: 'cheio' })}
  ${backupAtrasado ? botao('irBackup', 'Salvar backup', { classe: 'texto' }) : ''}</div></section>`;

/* ---------- Folhas (diálogos) ---------- */
const titulo = t => `<h2 id="folha-titulo" tabindex="-1" autofocus>${esc(t)}</h2>`;
const fechar = (t, classe = 'texto') => botao('fechar', t, { classe });
const cabeca = t => `<div class="cabeca">${titulo(t)}${fechar('Fechar', 'tecla')}</div>`;


export const folhaComo = ex => `${cabeca(ex.nome)}${figura(ex.exId, 'lado')}
  <p>${esc(ex.dica)}</p><p class="miudo">Músculo principal: ${esc(ex.musculo.toLowerCase())}.${ex.exigeLombar ? ' Exige a lombar.' : ''} Como anotar a carga: ${esc(ex.cargaLabel)}.</p>
  <a class="contorno" href="${esc(ex.link)}" target="_blank" rel="noopener">Ver no MuscleWiki</a>
  ${botao('ajustar', 'Ajustar aumento de carga', { v: ex.exId, classe: 'texto' })}`;

// ex: exercício do treino ou da Semana. act: fazerTroca (no treino) ou fazerTrocaSemana.
export const folhaTroca = (ex, act) => `${cabeca('Trocar exercício')}
  ${ex.semTroca ? `<p><b>${esc(ex.nome)}</b></p><p>${esc(ex.semTroca)}</p>` : `<p>Sai ${esc(ex.nome)}. Entra:</p><p class="erro" id="folha-erro" role="alert"></p>
  <div class="escolhas">${ex.trocas.map(t => botao(act, `<b>${esc(t.nome)}</b><span>${t.exigeLombar ? 'Exige a lombar' : 'Poupa a lombar'}${t.original ? ', original do treino' : ''}</span>`, { v: t.id, extra: `data-slot="${esc(ex.slotId)}"` })).join('')}</div>
  <p class="miudo">A troca vale também para as próximas semanas.</p>`}${act === 'fazerTrocaSemana' ? botao('ajustar', 'Ajustar aumento de carga', { v: ex.exId, classe: 'texto' }) : ''}`;

// salvo: { id, e } quando a série é de um treino já salvo
export const folhaCorrigir = (ex, i, salvo) => `${titulo(`Corrigir série ${i + 1}`)}${salvo ? `<p>${esc(ex.nome)}</p>` : ''}
  <form data-form="corrigir" data-v="${i}"${salvo ? ` data-salvo="${esc(salvo.id)}" data-e="${salvo.e}"` : ''} data-passo="${ex.passoCarga}" data-tempo="${ex.tempo ? 1 : ''}" novalidate>
  <div class="painel">${campoCarga('cw', 'passoCorrigir', ex, ex.feitas[i].w)}
  ${campoReps('cr', 'passoCorrigir', ex, ex.feitas[i].r)}</div>
  <button class="cheio">Salvar correção</button></form>
  <p class="erro" id="folha-erro" role="alert"></p>
  ${botao('apagarSerie', `${icone('apagar')}Apagar esta série`, { v: String(i), classe: 'texto perigo' })}${salvo ? botao('abrirTreino', 'Cancelar', { v: salvo.id, classe: 'texto' }) : fechar('Cancelar')}`;

export const folhaTreino = t => `${cabeca(`${dataCurta(t.data)}, ${t.nome}`)}
  <p>Lombar: ${dorTxt(t.dorAntes)} antes, ${t.dorDepois == null ? 'sem registro' : dorTxt(t.dorDepois)} depois.</p><p class="miudo">Toque em uma série para corrigir.</p>
  ${t.exercicios.map((ex, e) => `<h3>${esc(ex.nome)}</h3><div class="series salvas">${ex.feitas.map((s, i) => botao('corrigirSalvo', serieCurta(ex, s), { v: `${e} ${i}`, extra: `data-id="${esc(t.id)}" aria-label="Série ${i + 1}: ${serieTxt(ex, s)}. Corrigir"` })).join('')}</div>`).join('')}
  ${botao('apagarTreino', `${icone('apagar')}Apagar treino`, { v: t.id, classe: 'texto perigo' })}`;
const dorTxt = n => (DOR.find(d => d.valor === n)?.nome ?? `${fmt(n)} de 10`).toLowerCase();

export const folhaConfirmar = c => `${titulo(c.titulo)}<p>${esc(c.texto)}</p>
  ${botao('confirmado', esc(c.sim), { classe: c.perigo ? 'cheio perigo' : 'cheio neutro' })}${c.voltar ? botao('abrirTreino', 'Cancelar', { v: c.voltar, classe: 'texto' }) : fechar(c.nao || 'Cancelar')}`;

export const folhaNota = ex => `${titulo('Anotação')}<form data-form="nota" data-v="${esc(ex.exId)}" novalidate>
  <label for="nota">${esc(ex.nome)}: altura do banco, posição do pino, pegada</label><textarea id="nota" rows="3" maxlength="200">${esc(ex.nota)}</textarea>
  <p class="erro" id="folha-erro" role="alert"></p><button class="cheio neutro">Salvar anotação</button></form>${fechar('Cancelar')}`;

export const folhaAjustes = (exId, a) => `${titulo('Ajustes do exercício')}
  <form data-form="ajustes" data-v="${esc(exId)}" novalidate><p>${esc(a.nome)}</p>
  <label for="inc">Menor aumento de carga que você consegue fazer, em kg</label><input id="inc" inputmode="decimal" autocomplete="off" value="${esc(fmt(a.incremento))}">
  <label for="lnk">Link do exercício no MuscleWiki (opcional)</label><input id="lnk" type="url" autocomplete="off" placeholder="https://" value="${esc(a.link)}">
  <p class="erro" id="folha-erro" role="alert"></p><button class="cheio neutro">Salvar ajustes</button></form>${fechar('Cancelar')}`;
