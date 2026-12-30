"use strict";
// ---------- som: tudo gerado aqui, sem arquivo ----------
const VOLUME = 1; // 0 a 2: aumenta ou abaixa tudo junto
let audio,
  chiado,
  comSom = true,
  ultimoToque = -1;
try {
  comSom = localStorage.getItem("mesa-som") !== "nao";
} catch {}
// o navegador só libera som depois do primeiro clique ou tecla (no celular, só quando o dedo solta)
for (const ev of ["pointerdown", "pointerup", "keydown"]) {
  addEventListener(ev, () => {
    audio ||= new AudioContext();
    if (audio.state === "suspended") {
      audio.resume();
    }
  });
}
function ruido(ctx, t, dura, tipo, de, ate, forca, ataque = 0.001) {
  if (chiado?.sampleRate !== ctx.sampleRate) {
    chiado = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
    const d = chiado.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = Math.random() * 2 - 1;
    }
  }
  const s = ctx.createBufferSource(),
    f = ctx.createBiquadFilter(),
    g = ctx.createGain();
  s.buffer = chiado;
  f.type = tipo;
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(de, t);
  f.frequency.exponentialRampToValueAtTime(ate, t + dura);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(forca * VOLUME + 0.0001, t + ataque);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
  s.connect(f).connect(g).connect(ctx.destination);
  s.start(t, Math.random() * 0.3, dura + 0.02);
}
const SONS = {
  // tecla de terminal: um estalo seco e um corpo grave, nunca duas iguais
  tecla(ctx, t) {
    const v = 0.8 + Math.random() * 0.4;
    ruido(ctx, t, 0.028, "bandpass", 2600 * v, 1700 * v, 0.5);
    ruido(ctx, t, 0.05, "lowpass", 520 * v, 200, 0.57);
  },
  // carta raspando de leve na outra
  carta(ctx, t) {
    ruido(ctx, t, 0.15, "bandpass", 1100, 3000, 0.6, 0.04);
  },
};
// chuvisco de TV fora do ar
SONS.chiado = (ctx, t) =>
  ruido(ctx, t, 0.32, "bandpass", 2400, 3600, 0.4, 0.02);
function tocar(nome) {
  if (!comSom || !audio || document.hidden) {
    return;
  }
  // acabou de ser liberado: a primeira carta espera o som ligar; as teclas não, para não saírem todas juntas
  if (audio.state !== "running") {
    if (nome === "carta") {
      audio.resume().then(() => {
        if (audio.state === "running") {
          tocar(nome);
        }
      });
    }
    return;
  }
  if (nome === "carta") {
    if (audio.currentTime - ultimoToque < 0.06) {
      return;
    }
    ultimoToque = audio.currentTime;
  }
  SONS[nome](audio, audio.currentTime);
}
function botaoSom() {
  const b = el("button", {
    type: "button",
    onclick: () => {
      comSom = !comSom;
      try {
        localStorage.setItem("mesa-som", comSom ? "sim" : "nao");
      } catch {}
      b.setAttribute("aria-pressed", String(comSom));
      if (noAr) {
        noAr.video.muted = !comSom;
      }
      tocar("carta"); // ao ligar, já dá para ouvir
    },
  });
  b.innerHTML =
    '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path class="ondas" d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/><path class="mudo" d="M17 9.5l5 5M22 9.5l-5 5"/></svg>';
  b.id = "som";
  b.title = "Som";
  b.setAttribute("aria-label", "Som");
  b.setAttribute("aria-pressed", String(comSom));
  return b;
}
