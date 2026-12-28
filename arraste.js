// Muda a ordem de uma lista arrastando pela alça, com o dedo, o mouse ou as setas do teclado.
// A alça é [data-alca] dentro de um <li data-slot> de um <ul data-dia>. soltar(dia, ids, slot) só é chamado se a ordem mudou.
export function ligarArraste(raiz, soltar) {
  const ids = ul => [...ul.children].map(li => li.dataset.slot);
  let a = null;

  function passo() {
    if (!a) return;
    const { li, ul } = a, margem = 110;
    if (a.y > innerHeight - margem) scrollBy(0, 7); else if (a.y < margem) scrollBy(0, -7);
    li.style.transform = '';
    const topo = a.y - a.dentro, meio = topo + li.offsetHeight / 2, r = x => x.getBoundingClientRect();
    let v;
    while ((v = li.previousElementSibling) && meio < r(v).top + v.offsetHeight / 2) ul.insertBefore(li, v);
    while ((v = li.nextElementSibling) && meio > r(v).top + v.offsetHeight / 2) ul.insertBefore(v, li);
    li.style.transform = `translateY(${topo - r(li).top}px)`;
    a.quadro = requestAnimationFrame(passo);
  }
  function fim(e, valeu) {
    if (!a || e.pointerId !== a.id) return;
    const { li, ul, antes, quadro } = a;
    cancelAnimationFrame(quadro);
    a = null;
    li.classList.remove('arrastando'); li.style.transform = '';
    if (!valeu) antes.forEach(id => ul.append([...ul.children].find(x => x.dataset.slot === id)));
    else if (ids(ul).join() !== antes.join()) soltar(ul.dataset.dia, ids(ul), li.dataset.slot);
  }

  raiz.addEventListener('pointerdown', e => {
    const alca = e.target.closest('[data-alca]');
    if (!alca || a || e.button) return;
    const li = alca.closest('li'), ul = li.parentElement;
    a = { id: e.pointerId, li, ul, antes: ids(ul), y: e.clientY, dentro: e.clientY - li.getBoundingClientRect().top };
    try { ul.setPointerCapture(e.pointerId); } catch { /* o toque já terminou */ }
    li.classList.add('arrastando');
    passo();
  });
  raiz.addEventListener('pointermove', e => { if (a?.id === e.pointerId) a.y = e.clientY; });
  raiz.addEventListener('pointerup', e => fim(e, true));
  raiz.addEventListener('pointercancel', e => fim(e, false));
  raiz.addEventListener('keydown', e => {
    const alca = e.target.closest('[data-alca]'), passoTecla = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!alca || !passoTecla) return;
    e.preventDefault();
    const li = alca.closest('li'), ul = li.parentElement, lista = ids(ul), i = lista.indexOf(li.dataset.slot), j = i + passoTecla;
    if (j < 0 || j >= lista.length) return;
    [lista[i], lista[j]] = [lista[j], lista[i]];
    soltar(ul.dataset.dia, lista, li.dataset.slot);
  });
}
