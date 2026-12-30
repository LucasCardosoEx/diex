"use strict";
// ---------- comercial: passa sozinho, de tempos em tempos ----------
// a lista de vídeos, os tempos e as falas ficam em falas.js
const proximo = baralho(COMERCIAIS),
  chama = baralho(CHAMADA),
  volta = baralho(VOLTA);
let noAr = null,
  relogio; // noAr: função que desliga o comercial que está passando
function agendar(s) {
  clearTimeout(relogio);
  if (!PARADO && COMERCIAIS.length) {
    relogio = setTimeout(comercial, s * 1000);
  }
}
function comercial() {
  // fora da votação, em outra aba ou no meio de uma fala: tenta daqui a pouco
  if (
    noAr ||
    document.hidden ||
    falando ||
    apresentando ||
    !document.body.classList.contains("jogo")
  ) {
    agendar(4);
    return;
  }
  rosto("ri");
  falar(chama());
  const tela = Object.assign(document.createElement("canvas"), {
      width: 54,
      height: 37,
    }),
    c = tela.getContext("2d"),
    px = c.createImageData(54, 37);
  const v = Object.assign(document.createElement("video"), {
    src: proximo(),
    playsInline: true,
    preload: "auto",
    muted: !comSom,
    volume: 0.5,
  });
  const tv = el("div", { className: "tv" }, v, tela);
  tv.setAttribute("aria-hidden", "true");
  let chuvisco, espera;
  const chiar = () => {
    tv.classList.remove("no-ar");
    tocar("chiado");
    chuvisco = setInterval(() => {
      for (let i = 0; i < px.data.length; i += 4) {
        px.data[i] = px.data[i + 1] = px.data[i + 2] = 30 + Math.random() * 130;
        px.data[i + 3] = 255;
      }
      c.putImageData(px, 0, 0);
    }, 60);
  };
  const desligar = (texto) => {
    if (noAr !== desligar) {
      return;
    }
    noAr = null;
    clearInterval(chuvisco);
    clearTimeout(espera);
    v.pause();
    v.removeAttribute("src");
    v.load();
    tv.remove();
    agendar(INTERVALO);
    if (texto && !falando && !apresentando) {
      rosto("deboche");
      falar(texto);
    }
  };
  noAr = desligar;
  noAr.video = v;
  v.onplaying = () => {
    clearTimeout(espera);
    espera = setTimeout(() => {
      clearInterval(chuvisco);
      tv.classList.add("no-ar");
    }, 250);
  };
  v.onended = () => {
    v.onplaying = null;
    chiar();
    espera = setTimeout(() => desligar(volta()), 350);
  };
  v.onerror = () => desligar("Sem sinal. Nem o comercial quis aparecer.");
  espera = setTimeout(() => {
    if (noAr !== desligar) {
      return;
    }
    $("analogico").after(tv);
    chiar();
    // sem clique ainda, o navegador só deixa passar mudo
    v.play()
      .catch(() => {
        v.muted = true;
        return v.play();
      })
      .catch(() => desligar());
    espera = setTimeout(
      () => desligar("Sem sinal. Nem o comercial quis aparecer."),
      8000,
    );
  }, 2000);
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    noAr?.();
  }
});
