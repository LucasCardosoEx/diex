"use strict";
// ---------- cartas, votação e resultado ----------
// começa sem spoiler: só mostra a carta de verdade quem pedir
let semSpoiler = true;
try {
  semSpoiler = localStorage.getItem("mesa-spoiler") !== "sim";
} catch {}
const visivel = (ind) => (ED.neon && ind[2] && !semSpoiler ? ind[2] : ind);
$("spoiler").setAttribute("aria-pressed", String(semSpoiler));
$("spoiler").onclick = () => {
  if (ocupada) return;
  semSpoiler = !semSpoiler;
  try {
    localStorage.setItem("mesa-spoiler", semSpoiler ? "nao" : "sim");
  } catch {}
  $("spoiler").setAttribute("aria-pressed", String(semSpoiler));
  document.querySelectorAll(".mao .pronta").forEach((img, i) => {
    const ind = CATS[atual].inds[i],
      [id, titulo] = visivel(ind);
    if (!ind[2]) return;
    Object.assign(img, { src: `img/cartas/${id}.webp`, alt: titulo });
    if (!PARADO)
      img.animate([{ filter: "brightness(5)", transform: "scaleY(.03)" }, {}], {
        duration: 260,
        easing: "steps(6)",
      });
  });
  rosto(semSpoiler ? "tedio" : "ri");
  falar(
    semSpoiler
      ? "Modo sem spoiler. Para proteger quem não zerou nada."
      : "Spoilers liberados. Depois não vem chorar no grupo.",
  );
};
function carta(ind, tag = "div") {
  const [id, titulo, sub] = visivel(ind);
  if (ED.neon)
    return el(
      tag,
      { className: "carta" },
      el("img", {
        className: "pronta",
        src: `img/cartas/${id}.webp`,
        alt: titulo,
      }),
      tag === "button" &&
        el("span", { className: "lacre", ariaHidden: "true" }, "VOTO"),
    );
  const lacre = el("span", { className: "lacre" });
  lacre.innerHTML =
    '<svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16l6 6L24 8"/></svg>';
  return el(
    tag,
    { className: "carta" },
    el(
      "span",
      { className: "arte" },
      el("img", { src: `../img/awards/${id}.webp`, alt: "" }),
    ),
    el("span", { className: "nome" }, titulo),
    el("span", { className: "sub" }, sub),
    tag === "button" && lacre,
  );
}
function trilha() {
  $("trilha").replaceChildren(
    ...CATS.map((c, i) => {
      const b = el(
        "button",
        {
          type: "button",
          className: votos[c.id] ? "votada" : "",
          title: c.nome,
          onclick: () => ir(i),
        },
        el("i"),
      );
      b.setAttribute(
        "aria-label",
        c.nome + (votos[c.id] ? ", votada" : ", sem voto"),
      );
      if (i === atual) b.setAttribute("aria-current", "step");
      return el("li", {}, b);
    }),
  );
}
function acoes() {
  const ultima = atual === CATS.length - 1,
    votou = votos[CATS[atual].id];
  $("acoes").replaceChildren(
    ...[
      atual > 0 && bt("Voltar", () => ir(atual - 1), "vazio"),
      apresentando
        ? bt("Entrega logo", () => {
            entregar();
            $("titulo").focus({ preventScroll: true });
          })
        : bt(
        ultima ? "Ver minhas cartas" : votou ? "Próxima categoria" : "Pular",
        () => ir(atual + 1),
        votou ? "" : "vazio",
      ),
      // na última o botão principal já leva para lá
      !ultima && bt("Suas cartas", () => ir(CATS.length), "vazio quadro"),
    ].filter(Boolean),
  );
}
function marcar() {
  const v = votos[CATS[atual].id],
    mao = $("mesa").firstElementChild;
  mao.classList.toggle("tem-voto", !!v);
  for (const b of mao.querySelectorAll(".carta"))
    b.setAttribute("aria-pressed", String(b.dataset.id === v));
  if (ED.neon) {
    // a carta jogada sai da mão e as outras se ajeitam
    const lis = [...mao.querySelectorAll("li")],
      naMao = lis.filter((li) => li.firstChild.dataset.id !== v);
    for (const li of lis) {
      li.classList.toggle("jogada", !naMao.includes(li));
      li.classList.remove("olhando");
    }
    naMao.forEach((li, i) => li.style.setProperty("--i", i));
    mao.style.setProperty("--n", naMao.length);
  }
  trilha();
  acoes();
}
// ---------- apresentação: na primeira vez em cada categoria, o Analógico zomba dela e entrega as cartas ----------
let apresentando = 0; // relógio da entrega; 0 quando não há apresentação
const VISTAS = "mesa-apresentou",
  vistas = new Set();
try {
  for (const id of JSON.parse(localStorage.getItem(VISTAS)) || [])
    vistas.add(id);
} catch {}
// o nome que ele inventou fica de título, com o nome de verdade embaixo
const batizar = (c) =>
  $("titulo").replaceChildren(
    ...(c.apelido ? [c.apelido + " ", el("small", {}, c.nome)] : [c.nome]),
  );
function calar() {
  clearTimeout(apresentando);
  apresentando = 0;
  document.body.classList.remove("apresenta");
}
function apresentar(c) {
  document.body.classList.add("apresenta");
  document.querySelector(".mao").classList.add("espera");
  $("titulo").textContent = c.apelido;
  rosto(sorteia(["ri", "deboche", "feliz"]));
  falar(c.piada);
  // o tempo de digitar e mais um pouco para ler
  apresentando = setTimeout(entregar, c.piada.length * 32 + 1800);
}
function entregar() {
  const c = CATS[atual],
    mao = document.querySelector(".mao");
  calar();
  vistas.add(c.id);
  try {
    localStorage.setItem(VISTAS, JSON.stringify([...vistas]));
  } catch {}
  batizar(c);
  rosto("feliz");
  falar(c.fala);
  mao.classList.replace("espera", "entrega");
  if (!PARADO) {
    $("titulo").lastChild.animate([{ opacity: 0, transform: "skewX(-30deg)" }, {}], {
      duration: 300,
      easing: "steps(5)",
    });
    c.inds.forEach((_, i) => setTimeout(() => tocar("carta"), i * 190));
  }
  acoes();
}
function ir(i) {
  if (ocupada) return;
  const mao = document.querySelector(".mao");
  const trocar = () => {
    ocupada = false;
    atual = i;
    i < CATS.length ? votacao() : minhas(false);
    $("titulo").focus({ preventScroll: true });
    scrollTo(0, 0);
  };
  if (!mao) return trocar();
  ocupada = true;
  mao.classList.add("recolhe");
  setTimeout(trocar, 260);
}
function votacao() {
  calar();
  const c = CATS[atual];
  document.body.classList.toggle("jogo", !!ED.neon);
  document.body.classList.remove("mural");
  batizar(c);
  const mao = el(
    "ul",
    { className: "mao" },
    ...c.inds.map((ind, i) => {
      const b = carta(ind, "button"),
        li = el("li", {}, b);
      b.type = "button";
      b.dataset.id = ind[0];
      li.onclick = (e) => {
        if (ocupada) return;
        // no toque não há "passar o mouse": o primeiro toque levanta a carta e o segundo joga
        if (
          ED.neon &&
          e.pointerType === "touch" &&
          !li.matches(".olhando, .jogada")
        )
          return olhar(li);
        if (votos[c.id] === ind[0]) {
          delete votos[c.id];
          rosto("bravo");
          falar(ED.tirou);
        } else {
          votos[c.id] = ind[0];
          rosto(sorteia(["deboche", "ri", "feliz", "susto"]));
          falar(ED.falas[Math.floor(Math.random() * ED.falas.length)]);
        }
        guardar();
        marcar();
      };
      // ficou parado em cima da carta sem jogar: ele não perdoa
      let espera;
      li.onpointerenter = (e) => {
        if (ED.neon && e.pointerType !== "touch" && !li.matches(".jogada"))
          tocar("carta");
        if (ED.neon && !PARADO)
          espera = setTimeout(() => {
            if (
              li.isConnected &&
              !ocupada &&
              !falando &&
              !noAr &&
              !li.matches(".jogada")
            ) {
              rosto(sorteia(["deboche", "ri", "tedio"]));
              falar(hesita()(visivel(ind)[1]), true);
            }
          }, 1800);
      };
      li.onpointerleave = () => clearTimeout(espera);
      li.style.setProperty("--i", i);
      return li;
    }),
  );
  mao.style.setProperty("--n", c.inds.length);
  const olhar = (li) => {
    if (!li.matches(".olhando")) tocar("carta");
    for (const x of mao.children) x.classList.toggle("olhando", x === li);
  };
  if (ED.neon) {
    const espaco = el("div", { className: "espaco" }, "Jogue uma carta aqui");
    $("mesa").replaceChildren(mao, espaco);
    // arrastar o dedo passa pelas cartas
    mao.onpointermove = (e) => {
      const li =
        e.pointerType === "touch" &&
        document
          .elementFromPoint(e.clientX, e.clientY)
          ?.closest(".mao li:not(.jogada)");
      if (li) olhar(li);
    };
  } else $("mesa").replaceChildren(mao);
  if (c.apelido && !votos[c.id] && !vistas.has(c.id)) {
    apresentar(c);
    mao.onclick = () => apresentando && entregar();
  } else falar(c.fala);
  marcar();
}
function minhas(saiu) {
  noAr?.();
  calar();
  document.body.classList.remove("jogo");
  document.body.classList.toggle("mural", !!ED.neon);
  const n = CATS.filter((c) => votos[c.id]).length,
    p = pontos(votos);
  $("titulo").textContent = saiu
    ? `Você acertou ${p} de ${CATS.length}`
    : "Suas cartas";
  falar(
    saiu
      ? ED.virou
      : n === CATS.length
        ? ED.completo
        : ED.falta(CATS.length - n),
  );
  const lista = el(
    "ul",
    { className: "votos" },
    ...CATS.map((c, i) => {
      const v = votos[c.id],
        certo = v === ED.venc[c.id];
      const arte = v
        ? el(
            "button",
            {
              type: "button",
              className: "trocar",
              ariaLabel: `${c.nome}: ${visivel(achar(c, v))[1]}. Trocar voto`,
              onclick: () => ir(i),
            },
            carta(achar(c, v)),
          )
        : el(
            "button",
            { type: "button", className: "vaga", onclick: () => ir(i) },
            "Votar",
          );
      if (v) arte.firstChild.classList.add("fixa");
      return el(
        "li",
        { className: !saiu ? "" : certo ? "certo" : "errou" },
        el("p", {}, el("span", {}, c.nome)),
        arte,
        saiu &&
          el(
            "small",
            {},
            certo
              ? "Acertou"
              : "Venceu: " + visivel(achar(c, ED.venc[c.id]))[1],
          ),
      );
    }),
  );
  const tela = el(
    "div",
    { className: "fim" },
    el("div", { className: "painel" }, lista),
  );
  if (saiu) {
    const rank = [["Você", votos], ...Object.entries(ED.outros)]
      .map(([nome, v]) => ({ nome, n: pontos(v) }))
      .sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome));
    tela.append(
      el(
        "div",
        { className: "painel" },
        el("h2", {}, "Quem mais acertou"),
        el(
          "ol",
          { className: "placar" },
          ...rank.map((r) =>
            el(
              "li",
              { className: r.nome === "Você" ? "eu" : "" },
              el("span", {}, r.nome),
              el(
                "span",
                { className: "riscos" },
                ...CATS.map((_, i) =>
                  el("i", { className: i < r.n ? "on" : "" }),
                ),
              ),
              el("span", { className: "num" }, String(r.n)),
            ),
          ),
        ),
      ),
    );
  }
  $("mesa").replaceChildren(tela);
  $("trilha").replaceChildren();
  $("acoes").replaceChildren(
    bt("Mudar votos", () => ir(0), "vazio"),
    saiu
      ? bt("Esconder resultado", () => minhas(false), "vazio")
      : bt("Simular resultado", () => minhas(true)),
  );
}
abrir(2025);
agendar(PRIMEIRO);
