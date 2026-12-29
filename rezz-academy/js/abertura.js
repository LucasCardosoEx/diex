"use strict";
// Entrada do Rezz Academy Awards: a cortina abre, os refletores seguem o mouse e o troféu solta pó dourado.
(() => {
  const RAPIDO = matchMedia("(prefers-reduced-motion: reduce)").matches, VISTA = "rz-cortina";
  const no = (tag, classe, ...filhos) => { const n = document.createElement(tag); n.className = classe; n.append(...filhos); return n; };
  const img = (classe) => Object.assign(no("img", classe), { src: "img/trofeu.webp", alt: "", width: 351, height: 900, draggable: false });
  let palco, titulo, texto;

  function montar() {
    const po = no("canvas", "po"), trofeu = no("div", "estatua", img("reflexo"), img("peca"), no("i", "brilho"));
    titulo = document.createElement("h1");
    texto = no("div", "fala");
    const cena = no("div", "cena", no("i", "feixe esq"), no("i", "feixe dir"), no("i", "chao"), trofeu, po);
    const panos = no("div", "panos", no("i", "pano esq"), no("i", "pano dir"));
    for (const n of [cena, panos]) n.setAttribute("aria-hidden", "true");
    palco = no("section", "palco-rezz", cena, no("div", "letreiro", titulo, texto), panos);
    abrirCortina();
    if (RAPIDO) return;
    soltarPo(po, trofeu);
    const rever = no("button", "rever", desenho("M19.5 12a7.5 7.5 0 1 1-2.4-5.5M17.6 2.8v4h-4"));
    rever.type = "button";
    rever.title = "Ver a abertura de novo";
    rever.setAttribute("aria-label", rever.title);
    rever.addEventListener("click", repetir);
    palco.append(rever);
  }

  // abre depois que a tela de carregamento sai, uma vez por visita
  function abrirCortina() {
    let vista = RAPIDO;
    try { vista ||= !!sessionStorage.getItem(VISTA); } catch {}
    if (vista) return palco.classList.add("aberto");
    const abrir = () => {
      try { sessionStorage.setItem(VISTA, "1"); } catch {}
      requestAnimationFrame(() => requestAnimationFrame(() => palco.classList.add("abrindo", "aberto")));
    };
    const tela = document.getElementById("carregamento");
    if (!tela) return abrir();
    new MutationObserver((_, o) => { if (!tela.isConnected) { o.disconnect(); abrir(); } }).observe(document.body, { childList: true });
  }

  // fecha a cortina e abre outra vez
  let repetindo = false;
  function repetir() {
    if (repetindo) return;
    repetindo = true;
    scrollTo({ top: 0, behavior: "smooth" });
    palco.classList.remove("abrindo", "aberto");
    palco.classList.add("fechando");
    setTimeout(() => {
      palco.classList.remove("fechando");
      palco.classList.add("abrindo", "aberto");
      setTimeout(() => (repetindo = false), 1900);
    }, 1150);
  }

  function soltarPo(tela, trofeu) {
    const c = tela.getContext("2d"), graos = [], rato = { x: -999, y: -999 };
    let L = 0, A = 0, k = 1, foco = { x: 0, y: 0, l: 1, a: 1 }, visivel = false, rodando = false;
    // um grão desenhado uma vez só e repetido, para não pesar
    const grao = document.createElement("canvas");
    grao.width = grao.height = 32;
    const g = grao.getContext("2d"), luz = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    luz.addColorStop(0, "#fff6d8"); luz.addColorStop(0.25, "#ffd982cc"); luz.addColorStop(1, "#e9b94900");
    g.fillStyle = luz;
    g.fillRect(0, 0, 32, 32);
    const nascer = (p, cheio) => Object.assign(p, { x: foco.x + (Math.random() - 0.5) * foco.l * 2.6, y: foco.y + foco.a * (cheio ? Math.random() : 0.75 + Math.random() * 0.25), vx: 0, vy: -0.15 - Math.random() * 0.5, r: 1.5 + Math.random() ** 3 * 7, f: Math.random() * 6.3, vida: cheio ? Math.random() : 0 });
    function medir() {
      L = tela.clientWidth; A = tela.clientHeight;
      if (!L) return;
      k = Math.min(devicePixelRatio || 1, 1.5);
      tela.width = L * k; tela.height = A * k;
      const p = tela.getBoundingClientRect(), t = trofeu.getBoundingClientRect();
      foco = { x: t.left - p.left + t.width / 2, y: t.top - p.top, l: t.width, a: t.height };
      const n = L < 700 ? 40 : 90;
      graos.length = Math.min(graos.length, n);
      while (graos.length < n) graos.push({});
      graos.forEach((p) => nascer(p, true));
    }
    function quadro(t) {
      if (!visivel || document.hidden || !palco.isConnected) return (rodando = false);
      c.setTransform(k, 0, 0, k, 0, 0);
      c.clearRect(0, 0, L, A);
      c.globalCompositeOperation = "lighter";
      for (const p of graos) {
        const dx = p.x - rato.x, dy = p.y - rato.y, d = Math.hypot(dx, dy) || 1;
        if (d < 130) { p.vx += (dx / d) * (1 - d / 130) * 0.5; p.vy += (dy / d) * (1 - d / 130) * 0.5; }
        p.vx = p.vx * 0.96 + Math.sin(t / 1400 + p.f) * 0.012;
        p.vy = p.vy * 0.96 - 0.016;
        p.x += p.vx; p.y += p.vy; p.vida += 0.0022;
        if (p.vida >= 1 || p.y < -20) nascer(p);
        c.globalAlpha = Math.sin(Math.PI * Math.min(1, p.vida)) * (0.55 + 0.45 * Math.sin(t / 260 + p.f * 3));
        c.drawImage(grao, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      }
      requestAnimationFrame(quadro);
    }
    const ligar = () => { if (visivel && !rodando) { rodando = true; requestAnimationFrame(quadro); } };
    new ResizeObserver(medir).observe(tela);
    new IntersectionObserver(([e]) => { visivel = e.isIntersecting; ligar(); }).observe(tela);
    document.addEventListener("visibilitychange", ligar);
    palco.addEventListener("pointermove", (e) => { const p = tela.getBoundingClientRect(); rato.x = e.clientX - p.left; rato.y = e.clientY - p.top; });
    palco.addEventListener("pointerleave", () => { rato.x = rato.y = -999; });
  }

  // o palco é montado uma vez; quando os dados mudam, só o texto é trocado
  window.ABERTURA = (edicao, frase, botao, extra) => {
    if (!palco) montar();
    const nome = edicao.nome.replace(String(edicao.ano), "").trim().split(/\s+/);
    // cada palavra em uma linha; nome diferente e mais longo se junta em até três
    const porLinha = Math.ceil(nome.length / 3), linhas = [];
    while (nome.length) linhas.push(nome.splice(0, porLinha).join(" "));
    titulo.style.setProperty("--letras", Math.max(7, ...linhas.map((l) => l.length)));
    titulo.replaceChildren(...linhas.flatMap((l) => [no("span", "", l), " "]));
    const p = no("p", "", frase);
    texto.replaceChildren(no("b", "", String(edicao.ano)), p, ...[extra, botao].filter(Boolean));
    return palco;
  };
})();
