"use strict";
// ---------- Analógico ----------
const espelho = (l) => l.map((x) => [...x].reverse().join(""));
const OLHO = {
  aberto: [".###.", "#####", "#####", ".###."],
  fechado: [".....", ".....", "#####", "....."],
  bravo: ["#....", "###..", "#####", ".###."],
  feliz: [".###.", "#...#", ".....", "....."],
  x: ["#...#", ".#.#.", ".#.#.", "#...#"],
  tedio: [".....", "#####", ".###.", "....."],
  amor: ["##.##", "#####", ".###.", "..#.."],
  susto: [".....", "..#..", "..#..", "....."],
};
const BOCA = {
  reta: ["...........", "..#######..", "..........."],
  sorriso: ["#.........#", ".#.......#.", "..#######.."],
  torta: ["..........#", ".........#.", "..#######.."],
  triste: ["..#######..", ".#.......#.", "#.........#"],
  aberta: ["...#####...", "...#...#...", "...#####..."],
  onda: [".##..##..##", "#..##..##..", "..........."],
  dentes: ["###########", "#.#.#.#.#.#", "###########"],
};
const CARAS = {
  normal: ["aberto", "aberto", "reta"],
  deboche: ["tedio", "aberto", "torta"],
  feliz: ["feliz", "feliz", "sorriso"],
  ri: ["feliz", "feliz", "dentes"],
  bravo: ["bravo", "bravo", "triste"],
  erro: ["x", "x", "onda"],
  amor: ["amor", "amor", "sorriso"],
  tedio: ["tedio", "tedio", "reta"],
  triste: ["tedio", "tedio", "triste"],
  susto: ["susto", "susto", "aberta"],
};
const sorteia = (l) => l[Math.floor(Math.random() * l.length)];
const PARADO = matchMedia("(prefers-reduced-motion: reduce)").matches;
const leds = Array.from({ length: 9 * 17 }, (_, i) => {
  const c = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  for (const [k, v] of Object.entries({
    class: "led",
    width: 8.8,
    height: 10.6,
    rx: 2,
    x: 99.5 + (i % 17) * 9,
    y: 98.5 + Math.floor(i / 17) * 11,
  })) {
    c.setAttribute(k, v);
  }
  return c;
});
$("leds").append(...leds);
let cara = "normal";
function rosto(nome, boca, olho) {
  cara = nome;
  const [e, d, b] = CARAS[nome],
    on = new Set();
  const por = (des, col, lin) =>
    des.forEach((l, y) =>
      [...l].forEach((x, k) => x === "#" && on.add((lin + y) * 17 + col + k)),
    );
  por(OLHO[olho || e], 1, 0);
  por(espelho(OLHO[olho || d]), 11, 0);
  por(BOCA[boca || b], 3, 6);
  leds.forEach((l, i) => l.classList.toggle("on", on.has(i)));
}
rosto("normal");
const inclinar = (g) => document.body.style.setProperty("--lado", g + "deg");
if (!PARADO) {
  addEventListener("pointermove", (e) =>
    inclinar((e.clientX / innerWidth - 0.5) * 16),
  );
  // pisca, troca de cara e puxa assunto sozinho
  setInterval(() => {
    if (falando) {
      return;
    }
    rosto(cara, null, "fechado");
    setTimeout(() => {
      if (!falando) {
        rosto(cara);
      }
    }, 130);
  }, 3700);
  setInterval(() => {
    if (!falando) {
      rosto(sorteia(Object.keys(CARAS)));
    }
  }, 2600);
}
let conversa,
  nFala = 0;
// embaralha e só repete depois de usar todas
const baralho = (l) => {
  let r = [];
  return () => {
    if (!r.length) {
      r = [...l].sort(() => Math.random() - 0.5);
    }
    return r.pop();
  };
};
const provoca = baralho(PAPO),
  reclama = baralho(ORGANIZACAO),
  hesita = baralho(HESITOU);
function puxarPapo() {
  clearTimeout(conversa);
  if (PARADO || !ED.neon) {
    return;
  }
  conversa = setTimeout(() => {
    if (document.body.classList.contains("jogo") && !document.hidden && !noAr) {
      nFala++;
      let assunto = provoca;
      if (nFala % 3 === 0) {
        assunto = reclama;
      }
      const [c, texto] = assunto();
      rosto(c);
      falar(texto, true);
    } else {
      puxarPapo();
    }
  }, 7000);
}

let digitando,
  falando = false;
function falar(texto, papo) {
  clearInterval(digitando);
  $("fala").setAttribute("aria-live", papo ? "off" : "polite"); // conversa fiada não interrompe leitor de tela
  puxarPapo();
  if (PARADO) {
    $("fala").textContent = texto;
    return;
  }
  let n = 0;
  falando = true;
  digitando = setInterval(() => {
    $("fala").textContent = texto.slice(0, ++n);
    if (ED.neon && !noAr?.video.currentTime && n % 2 && texto[n - 1] !== " ") {
      tocar("tecla");
    }
    const fim = n >= texto.length;
    if (fim) {
      clearInterval(digitando);
      falando = false;
    }
    // abre e fecha a boca a cada quatro letras e termina de boca fechada
    if (ED.neon && (fim || n % 4 === 0)) {
      const aberta = !fim && n % 8 !== 0;
      rosto(cara, aberta && "aberta");
    }
  }, 28);
}
