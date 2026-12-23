// Telas do treino, na ordem em que aparecem. Cada função recebe dados do store e devolve HTML.
import { DOR } from './store.js';
import { fmt } from './logic.js';
import { esc, plural, relogio, serieTxt, marcaTxt, botao, escolhas, campo, icone } from './ui.js';
import { figura } from './figuras.js';

/* ---------- Início ---------- */
// dia: {id, nome, foco, dia, exercicios, series}; escolhido: a pessoa tocou em outro dia
export function inicio(h, dia, escolhido) {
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
    <div class="luz" aria-hidden="true"></div><div class="disco-grande" aria-hidden="true"></div>
    <div class="abertura">${antes ? `<p>${esc(antes)}</p>` : ''}<h1 tabindex="-1">${esc(titulo)}</h1>
      ${antes ? '' : `<p class="proximo">Próximo: ${esc(dia.nome)}, ${esc(dia.dia.toLowerCase())}</p>`}
      ${dia.foco ? `<p>${esc(dia.foco)}</p>` : ''}<p>${linha}</p></div>
    ${h.loadError ? `<div class="aviso"><p>Não consegui ler os dados deste celular. Nada foi apagado.</p>${botao('secao', 'Restaurar backup', { v: 'mais', classe: 'texto' })}</div>` : ''}
    ${acao}
    ${h.emAndamento ? '' : `<h2 id="outro">Escolher outro dia</h2>
    <div class="dias" role="group" aria-labelledby="outro">${h.dias.map(d => botao('dia',
      `<i class="disco ${esc(d.id)}${d.feito ? ' ok' : ''}" aria-hidden="true">${d.feito ? '✓' : ''}</i><b>${esc(d.curto)}</b><span>${esc(d.nome)}</span>${d.feito ? '<span class="so-leitor">, feito</span>' : ''}`,
      { v: d.id, id: `dia-${d.id}`, extra: `aria-pressed="${d.id === dia.id}"` })).join('')}</div>`}
  </section>`;
}

/* ---------- Lombar, antes e depois ---------- */
export const lombar = nome => `<section class="pergunta">
  <header class="barra">${botao('cancelarInicio', 'Voltar', { classe: 'texto' })}<p>${esc(nome)}</p></header>
  <h1 tabindex="-1">Como está a lombar?</h1><p>O treino se ajusta à resposta.</p>${escolhas('dorAntes', DOR)}</section>`;

export const avisoDor = quando => `<section class="pergunta">
  <h1 tabindex="-1">Hoje, vá mais leve</h1>
  <p>${quando === 'hoje' ? 'A lombar pede cuidado' : 'A lombar piorou no treino anterior'}, então nenhuma carga sobe hoje.</p>
  <p>Se a dor descer pela perna, ou vier com dormência ou fraqueza, não treine e procure avaliação.</p>
  <div class="base">${botao('avisoVisto', 'Entendi, treinar leve', { classe: 'cheio' })}${botao('pedirDescarte', 'Não treinar hoje', { classe: 'texto' })}</div></section>`;

/* ---------- Moldura do treino ---------- */
const topo = w => `<header class="barra">${botao('pausar', `${icone('pausar')}Pausar`, { classe: 'tecla', extra: 'aria-label="Pausar, o treino fica guardado"' })}
    <p>Exercício ${w.indice + 1} de ${w.total}${w.iniciado ? `<small>Iniciado ${w.iniciado}</small>` : ''}</p>${botao('menu', 'Menu', { classe: 'tecla', id: 'menu' })}</header>
  <ol class="trilho" aria-hidden="true">${w.lista.map(l => `<li class="${l.estado}"></li>`).join('')}</ol>`;

/* ---------- Exercício ---------- */
// Cada série feita é uma anilha na barra. tocar: dá para corrigir a série tocando nela.
function anilhas(ex, tocar) {
  const n = Math.max(ex.series, ex.feitas.length);
  return `<div class="series"${tocar ? '' : ' aria-hidden="true"'}>${Array.from({ length: n }, (_, i) => {
    const s = ex.feitas[i];
    if (!s) return `<i class="${tocar && i === ex.feitas.length ? 'agora' : ''}" aria-hidden="true">${i + 1}</i>`;
    const dentro = `${s.w ? `<b>${fmt(s.w)}</b>` : ''}<span>${ex.tempo ? `${s.r} s` : `×${s.r}`}</span>`;
    if (!tocar) return `<i class="feita">${dentro}</i>`;
    return botao('corrigir', dentro,
      { v: String(i), id: `serie-${i}`, extra: `aria-label="Série ${i + 1}: ${serieTxt(ex, s)}. Corrigir"` });
  }).join('')}</div>`;
}

export const rotuloFeita = w => w == null ? 'Informar a carga' : 'Série feita';

// Na primeira vez, o campo explica como anotar a carga; depois, mostra a da última vez. A explicação segue em "Como fazer".
const campoCarga = (id, act, ex, valor) => campo({ id, act, rotulo: 'Carga em kg', nota: ex.ultimaCarga == null ? ex.cargaLabel : '',
  ultima: ex.ultimaCarga == null ? '' : ex.ultimaCarga ? `${fmt(ex.ultimaCarga)} kg` : 'sem peso extra', valor: fmt(valor), menos: 'Diminuir a carga', mais: 'Aumentar a carga' });
const campoReps = (id, act, ex, valor) => campo({ id, act, rotulo: ex.tempo ? 'Segundos feitos' : 'Repetições feitas', nota: `meta: ${ex.min} a ${ex.max}${ex.porLado ? ', de cada lado' : ''}`, valor: fmt(valor), menos: 'Diminuir', mais: 'Aumentar' });

// extra: a pessoa pediu para registrar uma série além das previstas
export function exercicio(w, extra) {
  const ex = w.exercicio, completo = ex.feitas.length >= ex.series;
  const qual = extra ? 'Série extra' : completo ? 'Séries completas' : `Série ${ex.feitas.length + 1} de ${ex.series}`;
  // A sugestão aparece antes da primeira série; o aviso de dor, em todas.
  const frase = !completo && (!ex.feitas.length || ex.sugestao.kind === 'pain') ? ` ${esc(ex.sugestao.texto)}.` : '';
  const alto = `<section class="treino">${topo(w)}
    <div class="meio">
      <h1 tabindex="-1">${esc(ex.nome)}</h1>
      ${figura(ex.exId)}
      ${anilhas(ex, true)}
      <p class="frase"><b>${qual}.</b>${frase}</p>
      ${ex.feitas.length === 1 || completo ? '<p class="miudo">Toque em uma série feita para corrigir.</p>' : ''}`;
  if (completo && !extra) return `${alto}</div>
    <div class="base">${botao('seguir', 'Seguir treino', { classe: 'cheio' })}${botao('abrirExtra', 'Registrar série extra', { classe: 'texto' })}</div></section>`;
  return `${alto}
      ${w.indice === 0 && !ex.feitas.length ? '<p class="miudo">Antes, faça 2 séries leves para aquecer.</p>' : ''}
      ${!ex.exigeLombar ? '' : w.dorPiorou ? '<p class="aviso">Exige a lombar. Hoje, prefira trocar. Se fizer, pare com 3 repetições sobrando.</p>' : '<p class="miudo">Exige a lombar: pare com 3 repetições sobrando.</p>'}
      ${campoCarga('w', 'mudarW', ex, ex.entrada.w)}
      ${campoReps('r', 'mudarR', ex, ex.entrada.r)}
    </div>
    <div class="base">${botao('feita', rotuloFeita(ex.entrada.w), { classe: 'cheio', id: 'feita' })}
      ${extra ? botao('fecharExtra', 'Cancelar série extra', { classe: 'texto' }) : `<div class="tres">${botao('como', 'Como fazer', { classe: 'tecla', id: 'como' })}${botao('trocar', `${icone('trocar')}Trocar`, { classe: 'tecla', id: 'trocar', extra: 'aria-label="Trocar exercício"' })}${botao('pular', `${icone('pular')}Pular`, { classe: 'tecla', extra: 'aria-label="Pular exercício"' })}</div>`}</div>
  </section>`;
}

/* ---------- Descanso ---------- */
// A borda da anilha: vazio vai de 0 (cheia) a 1.
const anel = vazio => `<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="88"/><circle id="anel" cx="100" cy="100" r="88" pathLength="1" style="stroke-dashoffset:${vazio}"/><circle class="sulco" cx="100" cy="100" r="95"/><circle class="sulco" cx="100" cy="100" r="81"/></svg>`;
export function descanso(w, falta) {
  const d = w.descanso, ex = w.exercicio, total = Math.max(d.total, 1), seg = w.seguinte;
  return `<section class="treino descanso">${topo(w)}
    <div class="meio"><h1 tabindex="-1">Descanso</h1>
      ${ex.feitas.length ? `<p class="registrada">Série ${ex.feitas.length} registrada: ${serieTxt(ex, ex.feitas.at(-1))}</p>${anilhas(ex)}` : ''}
      <div class="relogio">${anel(1 - falta / total)}<b id="falta" role="timer">${relogio(falta)}</b></div>
      ${seg ? `<div class="cartao seguir"><p><span>A seguir, série ${seg.serie} de ${seg.series}</span><b>${esc(seg.nome)}</b></p>${seg.w ? `<strong>${fmt(seg.w)} kg</strong>` : ''}</div>` : ''}</div>
    <div class="base">${botao('pularDescanso', 'Pular descanso', { classe: 'contorno' })}
      <div class="tres">${botao('mais30', '+30 s', { classe: 'tecla', id: 'mais30' })}${w.podeDesfazer ? botao('desfazer', `${icone('desfazer')}Desfazer última série`, { classe: 'tecla' }) : ''}</div></div></section>`;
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
export function fim(w) {
  if (w.lista.every(l => !l.feitas)) return `<section class="pergunta">
    <h1 tabindex="-1">Nenhuma série feita</h1><p>Não há o que salvar neste treino.</p>
    <div class="base">${botao('voltarTreino', 'Voltar ao treino', { classe: 'cheio' })}${botao('pedirDescarte', 'Descartar treino', { classe: 'texto perigo' })}</div></section>`;
  const falta = w.lista.filter(l => l.feitas < l.series), responder = w.lista.find(l => l.semResposta);
  return `<section class="pergunta">
    <header class="barra">${w.encerrando ? botao('voltarTreino', 'Voltar ao treino', { classe: 'texto' }) : botao('menu', 'Ver exercícios', { classe: 'texto', id: 'menu' })}</header>
    <h1 tabindex="-1">Como terminou a lombar?</h1>
    <p>Toque na resposta para salvar o treino.</p>${escolhas('dorDepois', DOR)}
    ${responder ? `<div class="aviso"><p>${esc(responder.nome)}: faltou dizer se foi fácil ou difícil.</p>${botao('irPara', 'Responder', { v: responder.slotId, classe: 'texto' })}</div>` : ''}
    ${falta.length && !w.encerrando ? `<p class="miudo">Ficou incompleto: ${falta.map(l => `${esc(l.nome)} (${l.feitas} de ${l.series})`).join(', ')}.</p>` : ''}</section>`;
}

function proximaVez(r) {
  if (r.dor) return `<h2>Na próxima vez, vá mais leve</h2>
    <p>${r.dor === 'subiu' ? 'A dor na lombar aumentou neste treino.' : 'A lombar terminou com dor.'} Se ela não melhorar, procure avaliação.</p>`;
  const cargas = (titulo, itens) => itens.length ? `<h2>${titulo}</h2><ul class="cartao marcas">${itens.map(s => `<li><b>${esc(s.nome)}</b><strong><span class="so-leitor">de ${fmt(s.de)} para ${fmt(s.para)} kg</span><span aria-hidden="true">${fmt(s.de)} <i>→</i> ${fmt(s.para)} kg</span></strong></li>`).join('')}</ul>` : '';
  const nomes = (titulo, itens) => itens.length ? `<h2>${titulo}</h2><p>${itens.map(esc).join(', ')}</p>` : '';
  const mudam = cargas('Na próxima vez, suba', r.sobem) + cargas('Na próxima vez, reduza', r.reduzem)
    + nomes('Troque por uma versão mais leve', r.trocar) + nomes('Mantenha a carga e termine com mais folga', r.limite);
  const resto = r.buscarReps ? 'mantenha as cargas e busque mais repetições.' : 'mantenha as cargas.';
  if (!mudam) return `<p>Na próxima vez, ${resto}</p>`;
  return mudam + (r.buscarReps ? `<p>Nos outros exercícios, ${resto}</p>` : '');
}

const MARCAS = 3; // mais que isso vira lista, não destaque
export const resumo = (r, backupAtrasado) => `<section class="pergunta">
  <div class="luz" aria-hidden="true"></div><h1 tabindex="-1">Treino salvo</h1>
  <div class="relogio final${r.series >= r.total ? ' inteiro' : ''}">${anel(1 - Math.min(1, r.series / r.total))}<b>${r.series}<small>de ${r.total} séries</small></b></div>
  ${r.primeiro && !r.dor ? '<p class="centro">Este é o seu ponto de partida. As próximas marcas saem daqui.</p>' : ''}
  ${r.marcas.length ? `<h2>${r.marcas.length === 1 ? 'Sua melhor marca' : 'Suas melhores marcas'}</h2><ul class="cartao marcas">${r.marcas.slice(0, MARCAS).map(m => `<li><b>${esc(m.nome)}</b><strong>${marcaTxt(m)}</strong></li>`).join('')}</ul>${r.marcas.length > MARCAS ? `<p class="miudo">E mais ${r.marcas.length - MARCAS} em Evolução.</p>` : ''}` : ''}
  ${proximaVez(r)}
  <div class="base">${botao('fecharResumo', 'Concluir', { classe: 'cheio' })}
  ${backupAtrasado ? botao('irBackup', 'Fazer backup dos treinos', { classe: 'texto' }) : ''}</div></section>`;

/* ---------- Folhas (diálogos) ---------- */
const titulo = t => `<h2 id="folha-titulo" tabindex="-1" autofocus>${esc(t)}</h2>`;
const fechar = t => botao('fechar', t, { classe: 'texto' });
const cabeca = t => `<div class="cabeca">${titulo(t)}${fechar('Fechar')}</div>`;
const ESTADO = l => ({ feito: 'Feito', atual: 'Agora', pulado: 'Pulado' }[l.estado] || (l.feitas ? 'Incompleto' : ''));

export const folhaMenu = w => `${cabeca(w.dayNome)}
  <ul class="lista">${w.lista.map(l => `<li>${botao('irPara', `<b>${esc(l.nome)}</b><span>${[ESTADO(l), `${l.feitas} de ${l.series}`].filter(Boolean).join(', ')}</span>`, { v: l.slotId, extra: l.estado === 'atual' ? 'aria-current="step"' : '' })}</li>`).join('')}</ul>
  ${botao('pedirEncerrar', 'Encerrar treino', { classe: 'contorno' })}${botao('pedirDescarte', 'Descartar treino', { classe: 'texto perigo' })}`;

export const folhaComo = ex => `${cabeca(ex.nome)}${figura(ex.exId, 'lado')}
  <p>${esc(ex.dica)}${ex.nota ? ` ${esc(ex.nota)}` : ''}</p><p class="miudo">Músculo principal: ${esc(ex.musculo.toLowerCase())}.${ex.exigeLombar ? ' Exige a lombar.' : ''} Como anotar a carga: ${esc(ex.cargaLabel)}.</p>
  <a class="contorno" href="${esc(ex.link)}" target="_blank" rel="noopener">Ver no MuscleWiki</a>
  ${botao('ajustar', 'Ajustar aumento de carga', { v: ex.exId, classe: 'texto' })}`;

// ex: exercício do treino ou da Semana. act: fazerTroca (no treino) ou fazerTrocaSemana.
export const folhaTroca = (ex, act) => `${cabeca('Trocar exercício')}
  ${ex.semTroca ? `<p><b>${esc(ex.nome)}</b></p><p>${esc(ex.semTroca)}</p>` : `<p>Sai ${esc(ex.nome)}. Entra:</p><p class="erro" id="folha-erro" role="alert"></p>
  <div class="escolhas">${ex.trocas.map(t => botao(act, `<b>${esc(t.nome)}</b><span>${t.exigeLombar ? 'Exige a lombar' : 'Poupa a lombar'}${t.original ? ', original do treino' : ''}</span>`, { v: t.id, extra: `data-slot="${esc(ex.slotId)}"` })).join('')}</div>
  <p class="miudo">A troca vale também para as próximas semanas.</p>`}${act === 'fazerTrocaSemana' ? botao('ajustar', 'Ajustar aumento de carga', { v: ex.exId, classe: 'texto' }) : ''}`;

export const folhaCorrigir = (ex, i) => `${titulo(`Corrigir série ${i + 1}`)}
  <form data-form="corrigir" data-v="${i}" data-passo="${ex.passoCarga}" data-tempo="${ex.tempo ? 1 : ''}" novalidate>
  ${campoCarga('cw', 'passoCorrigir', ex, ex.feitas[i].w)}
  ${campoReps('cr', 'passoCorrigir', ex, ex.feitas[i].r)}
  <button class="cheio">Salvar correção</button></form>
  ${botao('apagarSerie', 'Apagar esta série', { v: String(i), classe: 'texto perigo' })}${fechar('Cancelar')}`;

export const folhaConfirmar = c => `${titulo(c.titulo)}<p>${esc(c.texto)}</p>
  ${botao('confirmado', esc(c.sim), { classe: 'cheio neutro' })}${fechar(c.nao || 'Cancelar')}`;

export const folhaAjustes = (exId, a) => `${titulo('Ajustes do exercício')}
  <form data-form="ajustes" data-v="${esc(exId)}" novalidate><p>${esc(a.nome)}</p>
  <label for="inc">Menor aumento de carga que você consegue fazer, em kg</label><input id="inc" inputmode="decimal" autocomplete="off" value="${esc(fmt(a.incremento))}">
  <label for="lnk">Link do exercício no MuscleWiki (opcional)</label><input id="lnk" type="url" autocomplete="off" placeholder="https://" value="${esc(a.link)}">
  <p class="erro" id="folha-erro" role="alert"></p><button class="cheio neutro">Salvar ajustes</button></form>${fechar('Cancelar')}`;
