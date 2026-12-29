// Som, vibração e tela ligada. Tudo é opcional: se o aparelho não permitir, o treino segue igual.
let audio, trava;

// Os navegadores só liberam som depois de um toque; chamado em todo toque durante o treino.
export function liberarSom() {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume().catch(() => {});
  } catch { /* sem som */ }
}

export function avisar(semSom) {
  try { navigator.vibrate?.([250, 120, 250]); } catch { /* sem vibração */ }
  if (!audio || semSom) return;
  try {
    [0, .28].forEach(d => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + d;
      o.frequency.value = 880; g.gain.setValueAtTime(.2, t); g.gain.exponentialRampToValueAtTime(.001, t + .22);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .24);
    });
  } catch { /* sem som */ }
}

/* ---------- Aviso com a tela bloqueada ---------- */
// Sem servidor, o celular congela a página bloqueada e não deixa agendar notificação. Um áudio, porém, continua tocando:
// aqui ele tem o tamanho do descanso, em silêncio, com o sinal no fim. O preço é interromper a música de outros aplicativos.
const TAXA = 8000;
export const SINAL = 1.6;
export function faixa(seg) {
  const mudo = Math.round(seg * TAXA), n = Math.round(SINAL * TAXA), topo = new DataView(new ArrayBuffer(44)), som = new Int16Array(n);
  const texto = (i, t) => [...t].forEach((c, k) => topo.setUint8(i + k, c.charCodeAt(0))), bytes = (mudo + n) * 2;
  texto(0, 'RIFF'); topo.setUint32(4, 36 + bytes, true); texto(8, 'WAVEfmt '); topo.setUint32(16, 16, true); topo.setUint16(20, 1, true); topo.setUint16(22, 1, true);
  topo.setUint32(24, TAXA, true); topo.setUint32(28, TAXA * 2, true); topo.setUint16(32, 2, true); topo.setUint16(34, 16, true); texto(36, 'data'); topo.setUint32(40, bytes, true);
  for (const inicio of [0, .28, .8, 1.08]) for (let i = 0; i < .22 * TAXA; i++) som[Math.round(inicio * TAXA) + i] = 20000 * Math.sin(2 * Math.PI * 880 * i / TAXA) * Math.min(1, i / 40) * (1 - i / (.22 * TAXA));
  return new Blob([topo, new Int16Array(mudo), som], { type: 'audio/wav' });
}

let tocador, url, marcado = null;
export const tocaSozinho = fim => marcado === fim && !!tocador && (!tocador.paused || tocador.ended);
// Pode ser chamada a cada desenho e a cada toque: só recomeça se o fim mudou ou se o áudio foi interrompido.
export function agendarAviso(fim) {
  if (fim === null) {
    // O sinal que já começou toca até o fim.
    if (marcado !== null && !tocador.paused && !(tocador.currentTime >= tocador.duration - SINAL - .3)) tocador.pause();
    marcado = null; return;
  }
  const falta = (fim - Date.now()) / 1000;
  if (tocaSozinho(fim) || falta <= 0) return;
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback'; // no iPhone, só assim o som segue com a tela bloqueada
    tocador ||= new Audio();
    if (url) URL.revokeObjectURL(url);
    tocador.src = url = URL.createObjectURL(faixa(falta)); marcado = fim;
    tocador.play()?.catch(() => {}); // recusado: o próximo toque tenta de novo
    if (navigator.mediaSession) navigator.mediaSession.metadata = new MediaMetadata({ title: 'Descanso', artist: 'Anilha', artwork: [{ src: 'icons/192.png', sizes: '192x192', type: 'image/png' }] });
  } catch { /* sem som */ }
}
export function desligarAviso() { agendarAviso(null); try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch { /* sem som */ } }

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
