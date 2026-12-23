// Som, vibração e tela ligada. Tudo é opcional: se o aparelho não permitir, o treino segue igual.
let audio, trava;

// Os navegadores só liberam som depois de um toque; chamado em todo toque durante o treino.
export function liberarSom() {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume().catch(() => {});
  } catch { /* sem som */ }
}

export function avisar() {
  try { navigator.vibrate?.([250, 120, 250]); } catch { /* sem vibração */ }
  if (!audio) return;
  try {
    [0, .28].forEach(d => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + d;
      o.frequency.value = 880; g.gain.setValueAtTime(.2, t); g.gain.exponentialRampToValueAtTime(.001, t + .22);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .24);
    });
  } catch { /* sem som */ }
}

// Toque curto de confirmação. Só existe no Android.
export function toque() { try { navigator.vibrate?.(12); } catch { /* sem vibração */ } }

let querLigada = false;
export async function telaLigada(sim) {
  querLigada = sim;
  if (!sim) { trava?.release().catch(() => {}); trava = null; return; }
  if (trava || document.visibilityState !== 'visible' || !navigator.wakeLock) return;
  try {
    const t = await navigator.wakeLock.request('screen');
    if (!querLigada || trava) { t.release().catch(() => {}); return; }
    trava = t; t.addEventListener('release', () => { if (trava === t) trava = null; });
  } catch { /* bateria fraca ou sem permissão */ }
}
document.addEventListener('visibilitychange', () => { if (querLigada) telaLigada(true); });
