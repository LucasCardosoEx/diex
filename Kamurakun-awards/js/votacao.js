"use strict";
// ---------- sem spoiler ----------
// começa sem spoiler: só mostra a carta de verdade quem pedir
let semSpoiler = true;
try {
  semSpoiler = localStorage.getItem("mesa-spoiler") !== "sim";
} catch {}
$("spoiler").setAttribute("aria-pressed", String(semSpoiler));

// o que dá para mostrar de um indicado: a carta segura ou a carta com spoiler (ind[2])
function visivel(ind) {
  if (ED.neon && ind[2] && !semSpoiler) {
    return ind[2];
  }
  return ind;
}

$("spoiler").onclick = () => {
  if (ocupada) {
    return;
  }
  semSpoiler = !semSpoiler;
  try {
    localStorage.setItem("mesa-spoiler", semSpoiler ? "nao" : "sim");
  } catch {}
  $("spoiler").setAttribute("aria-pressed", String(semSpoiler));
  document.querySelectorAll(".mao .pronta").forEach((img, i) => {
    const ind = CATS[atual].inds[i];
    if (!ind[2]) {
      return;
    }
    const [id, titulo] = visivel(ind);
    img.src = `img/cartas/${id}.webp`;
    img.alt = titulo;
    if (!PARADO) {
      img.animate([{ filter: "brightness(5)", transform: "scaleY(.03)" }, {}], {
        duration: 260,
        easing: "steps(6)",
      });
    }
  });
  if (semSpoiler) {
    rosto("tedio");
    falar("Modo sem spoiler. Para proteger quem não zerou nada.");
  } else {
    rosto("ri");
    falar("Spoilers liberados. Depois não vem chorar no grupo.");
  }
};

// ---------- cartas ----------
function carta(ind, tag = "div") {
  if (ED.neon) {
    return cartaPronta(ind, tag);
  }
  return cartaMontada(ind, tag);
}
// 2025: a carta inteira já é uma imagem
function cartaPronta(ind, tag) {
  const [id, titulo] = visivel(ind);
  const c = el(
    tag,
    { className: "carta" },
    el("img", {
      className: "pronta",
      src: `img/cartas/${id}.webp`,
      alt: titulo,
    }),
  );
  if (tag === "button") {
    c.append(el("span", { className: "lacre", ariaHidden: "true" }, "VOTO"));
  }
  return c;
}
// 2026: moldura, imagem, nome e gênero montados aqui
function cartaMontada(ind, tag) {
  const [id, titulo, sub] = visivel(ind);
  const c = el(
    tag,
    { className: "carta" },
    el(
      "span",
      { className: "arte" },
      el("img", { src: `../img/awards/${id}.webp`, alt: "" }),
    ),
    el("span", { className: "nome" }, titulo),
    el("span", { className: "sub" }, sub),
  );
  if (tag === "button") {
    const lacre = el("span", { className: "lacre" });
    lacre.innerHTML =
      '<svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16l6 6L24 8"/></svg>';
    c.append(lacre);
  }
  return c;
}

// ---------- quadradinhos das categorias e botões ----------
function trilha() {
  const itens = CATS.map((c, i) => {
    const b = el(
      "button",
      { type: "button", title: c.nome, onclick: () => ir(i) },
      el("i"),
    );
    if (votos[c.id]) {
      b.classList.add("votada");
      b.setAttribute("aria-label", c.nome + ", votada");
    } else {
      b.setAttribute("aria-label", c.nome + ", sem voto");
    }
    if (i === atual) {
      b.setAttribute("aria-current", "step");
    }
    return el("li", {}, b);
  });
  $("trilha").replaceChildren(...itens);
}
function botaoPrincipal(ultima) {
  if (apresentando) {
    return bt("Entrega logo", () => {
      entregar();
      $("titulo").focus({ preventScroll: true });
    });
  }
  const votou = votos[CATS[atual].id];
  let texto = "Pular";
  if (ultima) {
    texto = "Ver minhas cartas";
  } else if (votou) {
    texto = "Próxima categoria";
  }
  const b = bt(texto, () => ir(atual + 1));
  if (!votou) {
    b.classList.add("vazio");
  }
  return b;
}
function acoes() {
  const ultima = atual === CATS.length - 1;
  const botoes = [];
  if (atual > 0) {
    botoes.push(bt("Voltar", () => ir(atual - 1), "vazio"));
  }
  botoes.push(botaoPrincipal(ultima));
  // na última o botão principal já leva para lá
  if (!ultima) {
    botoes.push(bt("Suas cartas", () => ir(CATS.length), "vazio quadro"));
  }
  $("acoes").replaceChildren(...botoes);
}

// ---------- apresentação: na primeira vez em cada categoria, o Analógico zomba dela e entrega as cartas ----------
let apresentando = 0; // relógio da entrega; 0 quando não há apresentação
const VISTAS = "mesa-apresentou";
const vistas = new Set();
try {
  for (const id of JSON.parse(localStorage.getItem(VISTAS)) || []) {
    vistas.add(id);
  }
} catch {}
// o nome que ele inventou fica de título, com o nome de verdade embaixo
function batizar(c) {
  if (c.apelido) {
    $("titulo").replaceChildren(c.apelido + " ", el("small", {}, c.nome));
  } else {
    $("titulo").textContent = c.nome;
  }
}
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
  const c = CATS[atual];
  calar();
  vistas.add(c.id);
  try {
    localStorage.setItem(VISTAS, JSON.stringify([...vistas]));
  } catch {}
  batizar(c);
  rosto("feliz");
  falar(c.fala);
  document.querySelector(".mao").classList.replace("espera", "entrega");
  if (!PARADO) {
    $("titulo").lastChild.animate(
      [{ opacity: 0, transform: "skewX(-30deg)" }, {}],
      { duration: 300, easing: "steps(5)" },
    );
    c.inds.forEach((_, i) => {
      setTimeout(() => tocar("carta"), i * 190);
    });
  }
  acoes();
}

// ---------- votação ----------
// recolhe a mão e troca de categoria; depois da última vem "Suas cartas"
function ir(i) {
  if (ocupada) {
    return;
  }
  const trocar = () => {
    ocupada = false;
    atual = i;
    if (i < CATS.length) {
      votacao();
    } else {
      minhas(false);
    }
    $("titulo").focus({ preventScroll: true });
    scrollTo(0, 0);
  };
  const mao = document.querySelector(".mao");
  if (!mao) {
    trocar();
    return;
  }
  ocupada = true;
  mao.classList.add("recolhe");
  setTimeout(trocar, 260);
}
// mostra na mesa qual carta está votada
function marcar() {
  const v = votos[CATS[atual].id];
  const mao = $("mesa").firstElementChild;
  mao.classList.toggle("tem-voto", !!v);
  for (const b of mao.querySelectorAll(".carta")) {
    b.setAttribute("aria-pressed", String(b.dataset.id === v));
  }
  if (ED.neon) {
    // a carta jogada sai da mão e as outras se ajeitam
    let naMao = 0;
    for (const li of mao.children) {
      const jogada = li.firstChild.dataset.id === v;
      li.classList.toggle("jogada", jogada);
      li.classList.remove("olhando");
      if (!jogada) {
        li.style.setProperty("--i", naMao);
        naMao++;
      }
    }
    mao.style.setProperty("--n", naMao);
  }
  trilha();
  acoes();
}
// vota na carta ou, se ela já era o voto, tira
function jogar(c, ind) {
  if (votos[c.id] === ind[0]) {
    delete votos[c.id];
    rosto("bravo");
    falar(ED.tirou);
  } else {
    votos[c.id] = ind[0];
    rosto(sorteia(["deboche", "ri", "feliz", "susto"]));
    falar(sorteia(ED.falas));
  }
  guardar();
  marcar();
}
// levanta uma carta da mão e abaixa as outras
function olhar(li) {
  if (!li.matches(".olhando")) {
    tocar("carta");
  }
  for (const x of li.parentElement.children) {
    x.classList.toggle("olhando", x === li);
  }
}
function cartaNaMao(c, ind, i) {
  const b = carta(ind, "button");
  b.type = "button";
  b.dataset.id = ind[0];
  const li = el("li", {}, b);
  li.style.setProperty("--i", i);

  li.onclick = (e) => {
    if (ocupada) {
      return;
    }
    // no toque não há "passar o mouse": o primeiro toque levanta a carta e o segundo joga
    const toque = ED.neon && e.pointerType === "touch";
    if (toque && !li.matches(".olhando, .jogada")) {
      olhar(li);
      return;
    }
    jogar(c, ind);
  };

  if (ED.neon) {
    let espera;
    li.onpointerenter = (e) => {
      if (e.pointerType !== "touch" && !li.matches(".jogada")) {
        tocar("carta");
      }
      if (!PARADO) {
        espera = setTimeout(() => provocar(li, ind), 1800);
      }
    };
    li.onpointerleave = () => clearTimeout(espera);
  }
  return li;
}
// ficou parado em cima da carta sem jogar: ele não perdoa
function provocar(li, ind) {
  if (!li.isConnected || li.matches(".jogada")) {
    return;
  }
  if (ocupada || falando || noAr) {
    return;
  }
  const titulo = visivel(ind)[1];
  rosto(sorteia(["deboche", "ri", "tedio"]));
  falar(hesita()(titulo), true);
}
function votacao() {
  const c = CATS[atual];
  calar();
  document.body.classList.toggle("jogo", !!ED.neon);
  document.body.classList.remove("mural");
  batizar(c);

  const mao = el(
    "ul",
    { className: "mao" },
    ...c.inds.map((ind, i) => cartaNaMao(c, ind, i)),
  );
  mao.style.setProperty("--n", c.inds.length);
  $("mesa").replaceChildren(mao);

  if (ED.neon) {
    $("mesa").append(
      el("div", { className: "espaco" }, "Jogue uma carta aqui"),
    );
    // arrastar o dedo passa pelas cartas
    mao.onpointermove = (e) => {
      if (e.pointerType !== "touch") {
        return;
      }
      const alvo = document.elementFromPoint(e.clientX, e.clientY);
      const li = alvo?.closest(".mao li:not(.jogada)");
      if (li) {
        olhar(li);
      }
    };
  }

  const primeiraVez = !votos[c.id] && !vistas.has(c.id);
  if (c.apelido && primeiraVez) {
    apresentar(c);
    mao.onclick = () => {
      if (apresentando) {
        entregar();
      }
    };
  } else {
    falar(c.fala);
  }
  marcar();
}

// ---------- "Suas cartas" e resultado ----------
function cartaNoMural(c, i, saiu) {
  const v = votos[c.id];
  const b = el("button", { type: "button", onclick: () => ir(i) });
  if (v) {
    const ind = achar(c, v);
    const votada = carta(ind);
    votada.classList.add("fixa");
    b.className = "trocar";
    b.ariaLabel = `${c.nome}: ${visivel(ind)[1]}. Trocar voto`;
    b.append(votada);
  } else {
    b.className = "vaga";
    b.append("Votar");
  }

  const li = el("li", {}, el("p", {}, el("span", {}, c.nome)), b);
  if (saiu) {
    const venc = ED.venc[c.id];
    if (v === venc) {
      li.className = "certo";
      li.append(el("small", {}, "Acertou"));
    } else {
      li.className = "errou";
      li.append(el("small", {}, "Venceu: " + visivel(achar(c, venc))[1]));
    }
  }
  return li;
}
// uma linha do placar: nome, um risco por categoria (aceso se acertou) e o total
function linhaPlacar(nome, n) {
  const riscos = el("span", { className: "riscos" });
  for (let i = 0; i < CATS.length; i++) {
    const risco = el("i");
    risco.classList.toggle("on", i < n);
    riscos.append(risco);
  }
  const li = el(
    "li",
    {},
    el("span", {}, nome),
    riscos,
    el("span", { className: "num" }, String(n)),
  );
  li.classList.toggle("eu", nome === "Você");
  return li;
}
function placar() {
  const rank = [["Você", votos], ...Object.entries(ED.outros)]
    .map(([nome, v]) => ({ nome, n: pontos(v) }))
    .sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome));
  return el(
    "div",
    { className: "painel" },
    el("h2", {}, "Quem mais acertou"),
    el(
      "ol",
      { className: "placar" },
      ...rank.map((r) => linhaPlacar(r.nome, r.n)),
    ),
  );
}
// saiu: true depois que os vencedores foram revelados
function minhas(saiu) {
  noAr?.();
  calar();
  document.body.classList.remove("jogo");
  document.body.classList.toggle("mural", !!ED.neon);

  const lista = el(
    "ul",
    { className: "votos" },
    ...CATS.map((c, i) => cartaNoMural(c, i, saiu)),
  );
  const tela = el(
    "div",
    { className: "fim" },
    el("div", { className: "painel" }, lista),
  );
  const mudar = bt("Mudar votos", () => ir(0), "vazio");

  if (saiu) {
    $("titulo").textContent = `Você acertou ${pontos(votos)} de ${CATS.length}`;
    falar(ED.virou);
    tela.append(placar());
    $("acoes").replaceChildren(
      mudar,
      bt("Esconder resultado", () => minhas(false), "vazio"),
    );
  } else {
    const faltam = CATS.filter((c) => !votos[c.id]).length;
    $("titulo").textContent = "Suas cartas";
    if (faltam === 0) {
      falar(ED.completo);
    } else {
      falar(ED.falta(faltam));
    }
    $("acoes").replaceChildren(
      mudar,
      bt("Simular resultado", () => minhas(true)),
    );
  }
  $("mesa").replaceChildren(tela);
  $("trilha").replaceChildren();
}

abrir(2025);
agendar(PRIMEIRO);
