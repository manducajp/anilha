// Telas do treino, na ordem em que aparecem. Cada função recebe dados do store e devolve HTML.
import { esc, fmt, plural, relogio, serieTxt, DORES, botao, escolhas, campo } from './ui.js';

/* ---------- Início ---------- */
// dia: {id, nome, foco, dia, exercicios, series}; escolhido: a pessoa tocou em outro dia
export function inicio(h, dia, escolhido) {
  const feito = h.dias.find(d => d.id === dia.id)?.feito;
  const linha = plural(dia.exercicios, 'exercício', 'exercícios') + (dia.series ? `, ${plural(dia.series, 'série', 'séries')}` : '');
  let antes = 'Treino de hoje', titulo = dia.nome, acao = botao('comecar', 'Começar treino', { v: dia.id, classe: 'cheio' });
  if (h.emAndamento) {
    antes = 'Treino em andamento'; acao = botao('continuar', 'Continuar treino', { classe: 'cheio' });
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
      `<i class="disco ${esc(d.id)}" aria-hidden="true">${d.feito ? '✓' : ''}</i><b>${esc(d.curto)}</b><span>${esc(d.nome)}</span>${d.feito ? '<span class="so-leitor">, feito</span>' : ''}`,
      { v: d.id, id: `dia-${d.id}`, extra: `aria-pressed="${d.id === dia.id}"` })).join('')}</div>`}
  </section>`;
}

/* ---------- Lombar, antes e depois ---------- */
export const lombar = nome => `<section class="pergunta">
  <header class="barra">${botao('cancelarInicio', 'Voltar', { classe: 'texto' })}<p>${esc(nome)}</p></header>
  <h1 tabindex="-1">Como está a lombar?</h1><p>O treino se ajusta à resposta.</p>${escolhas('dorAntes', DORES)}</section>`;

export const avisoDor = () => `<section class="pergunta">
  <h1 tabindex="-1">Hoje, vá mais leve</h1>
  <p>A lombar pede cuidado, então nenhuma carga sobe hoje.</p>
  <p>Se a dor descer pela perna, ou vier com dormência ou fraqueza, não treine e procure avaliação.</p>
  <div class="base">${botao('avisoVisto', 'Entendi, treinar leve', { classe: 'cheio' })}${botao('pedirDescarte', 'Não treinar hoje', { classe: 'texto' })}</div></section>`;

/* ---------- Moldura do treino ---------- */
const topo = w => `<header class="barra">${botao('sair', 'Sair', { classe: 'texto', extra: 'aria-label="Sair, o treino fica guardado"' })}
    <p>Exercício ${w.indice + 1} de ${w.total}</p>${botao('menu', 'Menu', { classe: 'texto', id: 'menu' })}</header>
  <ol class="trilho" aria-hidden="true">${w.lista.map(l => `<li class="${l.estado}"></li>`).join('')}</ol>`;

/* ---------- Exercício ---------- */
function anilhas(ex) {
  const n = Math.max(ex.series, ex.feitas.length);
  return `<div class="series">${Array.from({ length: n }, (_, i) => {
    const s = ex.feitas[i];
    if (!s) return `<i class="${i === ex.feitas.length ? 'agora' : ''}" aria-hidden="true">${i + 1}</i>`;
    return botao('corrigir', `${s.w ? `<b>${fmt(s.w)}</b>` : ''}<span>${ex.tempo ? `${s.r} s` : `×${s.r}`}</span>`,
      { v: String(i), id: `serie-${i}`, extra: `aria-label="Série ${i + 1}: ${serieTxt(ex, s)}. Corrigir"` });
  }).join('')}</div>`;
}

export const rotuloFeita = w => w == null ? 'Informar a carga' : 'Série feita';

export function exercicio(w) {
  const ex = w.exercicio, extra = ex.feitas.length >= ex.series;
  return `<section class="treino">${topo(w)}
    <div class="meio">
      <h1 tabindex="-1">${esc(ex.nome)}</h1>
      <div class="qual"><p>${extra ? 'Séries completas' : `Série ${ex.feitas.length + 1} de ${ex.series}`}</p>${anilhas(ex)}</div>
      ${ex.feitas.length ? '<p class="miudo">Toque em uma série feita para corrigir.</p>' : ''}
      ${ex.feitas.length && ex.sugestao.kind !== 'pain' ? '' : `<p class="frase">${esc(ex.sugestao.texto)}.</p>`}
      ${w.indice === 0 && !ex.feitas.length ? '<p class="miudo">Antes, faça 2 séries leves para aquecer.</p>' : ''}
      ${w.dorPiorou && ex.exigeLombar ? '<p class="aviso">Exige a lombar. Hoje, prefira trocar.</p>' : ''}
      ${campo({ id: 'w', act: 'mudarW', rotulo: 'Carga em kg', nota: ex.cargaLabel, valor: fmt(ex.entrada.w), menos: 'Diminuir a carga', mais: 'Aumentar a carga' })}
      ${campo({ id: 'r', act: 'mudarR', rotulo: ex.tempo ? 'Segundos' : 'Repetições', nota: `${ex.min} a ${ex.max}${ex.porLado ? ', de cada lado' : ''}`, valor: fmt(ex.entrada.r), menos: 'Diminuir', mais: 'Aumentar' })}
    </div>
    <div class="base">${extra ? botao('seguir', 'Seguir treino', { classe: 'cheio' }) + botao('feita', 'Registrar série extra', { classe: 'texto', id: 'feita' }) : `${botao('feita', rotuloFeita(ex.entrada.w), { classe: 'cheio', id: 'feita' })}
      <div class="tres">${botao('como', 'Como fazer', { classe: 'texto', id: 'como' })}${botao('trocar', 'Trocar', { classe: 'texto', id: 'trocar', extra: 'aria-label="Trocar exercício"' })}${botao('pular', 'Pular', { classe: 'texto', extra: 'aria-label="Pular exercício"' })}</div>`}</div>
  </section>`;
}

/* ---------- Descanso ---------- */
export function descanso(w, falta) {
  const d = w.descanso, ex = w.exercicio, total = Math.max(d.total, 1);
  return `<section class="treino descanso">${topo(w)}
    <div class="meio"><h1 tabindex="-1">Descanso</h1>
      ${ex.feitas.length ? `<p class="registrada">Série ${ex.feitas.length} registrada: ${serieTxt(ex, ex.feitas.at(-1))}</p>` : ''}
      <div class="relogio"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="90"/><circle id="anel" cx="100" cy="100" r="90" pathLength="1" style="stroke-dashoffset:${1 - falta / total}"/></svg><b id="falta" role="timer">${relogio(falta)}</b></div>
      <p class="seguir"><span>A seguir</span> ${esc(d.aSeguir)}</p></div>
    <div class="base"><div class="dois">${botao('mais30', '+30 s', { classe: 'contorno', id: 'mais30' })}${botao('pularDescanso', 'Pular descanso', { classe: 'contorno' })}</div>
      ${botao('desfazer', 'Desfazer última série', { classe: 'texto' })}</div></section>`;
}

/* ---------- Como foi? ---------- */
export function esforco(w) {
  const ex = w.exercicio;
  return `<section class="treino">${topo(w)}
    <div class="meio"><p class="antes">${esc(ex.nome)}</p><h1 tabindex="-1">Quantas repetições ainda sairiam?</h1>
    ${escolhas('esforco', [
    { id: 'facil', nome: 'Fácil', sub: 'Sobravam 4 ou mais' },
    { id: 'ponto', nome: 'No ponto', sub: ex.exigeLombar ? 'Sobravam cerca de 3' : 'Sobravam de 1 a 3' },
    { id: 'limite', nome: 'No limite', sub: 'Não sobrava nada' }])}</div>
    <div class="base">${botao('desfazer', 'Desfazer última série', { classe: 'texto' })}</div></section>`;
}

/* ---------- Fim ---------- */
export function fim(w, antecipado) {
  const falta = w.lista.filter(l => l.feitas < l.series);
  return `<section class="pergunta">
    <header class="barra">${botao(antecipado ? 'voltarTreino' : 'menu', antecipado ? 'Voltar ao treino' : 'Ver exercícios', { classe: 'texto', id: 'menu' })}</header>
    <h1 tabindex="-1">Como terminou a lombar?</h1>
    <p>Toque na resposta para salvar o treino.</p>${escolhas('dorDepois', DORES)}
    ${falta.length && !antecipado ? `<p class="miudo">Ficou incompleto: ${falta.map(l => `${esc(l.nome)} (${l.feitas} de ${l.series})`).join(', ')}.</p>` : ''}</section>`;
}

export const resumo = (r, backupAtrasado) => `<section class="pergunta">
  <h1 tabindex="-1">Treino salvo</h1><p class="grande">${r.series} de ${r.total} séries feitas</p>
  ${r.sobem.length ? `<h2>Na próxima vez, suba</h2><ul class="linhas">${r.sobem.map(s => `<li><b>${esc(s.nome)}</b><span class="num">${fmt(s.de)} → ${fmt(s.para)} kg</span></li>`).join('')}</ul>`
    : '<p>Na próxima vez, mantenha as cargas e busque mais repetições.</p>'}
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

export const folhaComo = ex => `${cabeca(ex.nome)}
  <p>${esc(ex.dica)}${ex.nota ? ` ${esc(ex.nota)}` : ''}</p><p class="miudo">Músculo principal: ${esc(ex.musculo.toLowerCase())}.${ex.exigeLombar ? ' Exige a lombar: pare com 3 repetições sobrando.' : ''}</p>
  <a class="contorno" href="${esc(ex.link)}" target="_blank" rel="noopener">Ver no MuscleWiki</a>
  ${botao('ajustar', 'Ajustar aumento de carga', { v: ex.exId, classe: 'texto' })}`;

// act: trocar (no treino) ou trocarSlot (na Semana)
export const folhaTroca = (nome, trocas, act, slotId = '', exId = '') => `${cabeca('Trocar exercício')}
  <p>Sai ${esc(nome)}. Entra:</p><p class="erro" id="folha-erro" role="alert"></p>
  <div class="escolhas">${trocas.map(t => botao(act, `<b>${esc(t.nome)}</b><span>${t.exigeLombar ? 'Exige a lombar' : 'Poupa a lombar'}${t.original ? ', original do treino' : ''}</span>`, { v: t.id, extra: `data-slot="${esc(slotId)}"` })).join('')}</div>
  <p class="miudo">A troca vale também para as próximas semanas.</p>${exId ? botao('ajustar', 'Ajustar aumento de carga', { v: exId, classe: 'texto' }) : ''}`;

export const folhaCorrigir = (ex, i) => `${titulo(`Corrigir série ${i + 1}`)}
  <form data-form="corrigir" data-v="${i}" data-passo="${ex.passoCarga}" data-tempo="${ex.tempo ? 1 : ''}" novalidate>
  ${campo({ id: 'cw', act: 'passoCorrigir', rotulo: 'Carga em kg', nota: ex.cargaLabel, valor: fmt(ex.feitas[i].w), menos: 'Diminuir a carga', mais: 'Aumentar a carga' })}
  ${campo({ id: 'cr', act: 'passoCorrigir', rotulo: ex.tempo ? 'Segundos' : 'Repetições', valor: fmt(ex.feitas[i].r), menos: 'Diminuir', mais: 'Aumentar' })}
  <button class="cheio">Salvar correção</button></form>
  ${botao('apagarSerie', 'Apagar esta série', { v: String(i), classe: 'texto perigo' })}${fechar('Cancelar')}`;

export const folhaConfirmar = c => `${titulo(c.titulo)}<p>${esc(c.texto)}</p>
  ${botao('confirmado', esc(c.sim), { classe: 'cheio neutro' })}${fechar(c.nao || 'Cancelar')}`;

export const folhaAjustes = (exId, a) => `${titulo('Ajustes do exercício')}
  <form data-form="ajustes" data-v="${esc(exId)}" novalidate>${a.nome ? `<p>${esc(a.nome)}</p>` : ''}
  <label for="inc">Menor aumento de carga que você consegue fazer, em kg</label><input id="inc" inputmode="decimal" autocomplete="off" value="${esc(fmt(a.incremento))}">
  <label for="lnk">Link do exercício no MuscleWiki (opcional)</label><input id="lnk" type="url" autocomplete="off" placeholder="https://" value="${esc(a.link)}">
  <p class="erro" id="folha-erro" role="alert"></p><button class="cheio neutro">Salvar ajustes</button></form>${fechar('Cancelar')}`;
