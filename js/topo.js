"use strict";
// Topo único do DiEx: menu, nome da seção, admin e perfil. Igual em todas as páginas.
(() => {
  const RAIZ = new URL("..", document.currentScript.src).pathname;
  // o mapa do site: vale para o menu e para a página inicial. Sem "pasta", aparece como "Em breve".
  const GRUPOS = window.DX_GRUPOS = [
    ["Eventos", [{ nome: "Amigo Oculto", pasta: "amigo-oculto/" }, { nome: "Jogo Underground Aleatório" }]],
    ["Awards", [{ nome: "DiEx Awards", pasta: "awards/", curto: "Awards" }, { nome: "Rezz Academy Awards", pasta: "rezz-academy/" }, { nome: "ArthasEx Awards", de: "arthasex" }, { nome: "robs Awards", de: "arakinator" }, { nome: "Kamurakun Awards", de: "kamurakun" }]],
    ["Cargos", [{ nome: "ProvEx", pasta: "provex/" }]],
    ["Comunidade", [{ nome: "Famílias Steam", pasta: "#/familias" }], true], // só no menu, sem porta na página inicial
  ];
  const aqui = GRUPOS.flatMap((g) => g[1]).find((s) => s.pasta && location.pathname.startsWith(RAIZ + s.pasta));

  function no(tag, props = {}, ...filhos) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) if (v != null && v !== false) k === "onclick" ? n.addEventListener("click", v) : n.setAttribute(k, v);
    n.append(...filhos.filter(Boolean));
    return n;
  }
  function icone(...ds) {
    const ns = "http://www.w3.org/2000/svg", s = document.createElementNS(ns, "svg");
    for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "1.9", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" })) s.setAttribute(k, v);
    for (const d of ds) { const p = document.createElementNS(ns, "path"); p.setAttribute("d", d); s.append(p); }
    return s;
  }
  const ESCUDO = ["M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6z", "M9.2 12l2 2 3.8-4"];
  const X = "M6 6l12 12M18 6L6 18";
  function rosto(avatar, aoFalhar) {
    const ok = /^https:\/\/cdn\.discordapp\.com\//.test(avatar || "");
    const i = no("img", { src: ok ? avatar : RAIZ + "img/icone-180.png", alt: "", width: 42, height: 42 });
    i.addEventListener("error", () => { i.src = RAIZ + "img/icone-180.png"; aoFalhar?.(); }, { once: true });
    return i;
  }

  const topo = document.getElementById("topo");
  const menu = no("dialog", { class: "dx-menu", "aria-label": "Menu" });
  const lado = no("div", { class: "dx-lado" });
  topo.append(...[
    no("button", { class: "dx-ic", type: "button", "aria-label": "Abrir o menu", "aria-haspopup": "dialog", onclick: () => menu.showModal() }, icone("M4 7h16M4 12h16M4 17h10")),
    no("a", { class: "dx-logo", href: RAIZ }, "DiEx"),
    aqui && no("a", { class: "dx-secao", href: RAIZ + aqui.pasta }, aqui.curto || aqui.nome),
    lado].filter(Boolean));
  document.body.append(menu);
  // clicar fora ou escolher um destino fecha o menu
  menu.addEventListener("click", (e) => { if (e.target === menu || e.target.closest("a")) menu.close(); });

  // menu da conta, que abre embaixo da foto
  const eu = no("div", { class: "dx-eu-menu", id: "dx-eu-menu" });
  const foto = no("button", { class: "dx-eu", type: "button", "aria-label": "Sua conta", "aria-expanded": "false", "aria-controls": "dx-eu-menu", onclick: () => abrirEu(eu.hidden) });
  const caixaEu = no("div", { class: "dx-eu-caixa" }, foto, eu);
  eu.hidden = true;
  function abrirEu(sim, devolver) {
    eu.hidden = !sim;
    foto.setAttribute("aria-expanded", String(sim));
    if (devolver) foto.focus();
  }
  const opcoes = () => [...eu.querySelectorAll("a, button")];
  document.addEventListener("pointerdown", (e) => { if (!eu.hidden && !caixaEu.contains(e.target)) abrirEu(false); });
  caixaEu.addEventListener("focusout", (e) => { if (e.relatedTarget && !caixaEu.contains(e.relatedTarget)) abrirEu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !eu.hidden) abrirEu(false, true); });
  caixaEu.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    if (eu.hidden) abrirEu(true);
    const l = opcoes(), i = l.indexOf(document.activeElement);
    l[e.key === "ArrowDown" ? (i + 1) % l.length : (i - 1 + l.length) % l.length].focus();
  });
  const PESSOA = ["M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M4.5 20.5c1-4 4-6 7.5-6s6.5 2 7.5 6"];
  const AJUSTES = ["M4 7h9M17 7h3M4 17h3M11 17h9", "M15 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM9 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"];
  const SAIDA = ["M10 4H5v16h5", "M9.5 12H20M16 8l4 4-4 4"];

  // chamado sempre que o login, o admin ou a tela muda
  window.desenharTopo = ({ logado, nick, avatar, admin, noAdmin, entrar, sair, fotoFalhou }) => {
    const perfil = RAIZ + "#/eu";
    const noMenu = caixaEu.contains(document.activeElement); // redesenhar não pode tirar o foco do teclado
    if (logado) {
      foto.replaceChildren(rosto(avatar, fotoFalhou));
      eu.replaceChildren(
        no("p", {}, nick || "Sua conta"),
        no("a", { href: perfil, onclick: () => abrirEu(false) }, icone(...PESSOA), "Meu perfil"),
        no("a", { href: RAIZ + "#/config", onclick: () => abrirEu(false) }, icone(...AJUSTES), "Configurações"),
        no("button", { type: "button", onclick: () => { abrirEu(false); sair(); } }, icone(...SAIDA), "Logout"));
    } else abrirEu(false);
    lado.replaceChildren(...(logado
      ? [
          admin && no("a", { class: "dx-ic", href: noAdmin ? "#/" : "#/admin", "aria-label": noAdmin ? "Sair do painel do admin" : "Painel do admin", "aria-current": noAdmin && "page" }, icone(...ESCUDO)),
          caixaEu,
        ].filter(Boolean)
      : [no("button", { class: "dx-entrar", type: "button", onclick: entrar }, "Entrar com Discord")]));
    if (noMenu && logado) foto.focus({ preventScroll: true });
    menu.replaceChildren(
      no("button", { class: "dx-ic", type: "button", "aria-label": "Fechar o menu", onclick: () => menu.close() }, icone(X)),
      no("nav", { "aria-label": "Seções" },
        no("a", { href: RAIZ, "aria-current": !aqui && "page" }, "Início"),
        ...GRUPOS.map(([titulo, itens]) => no("section", {}, no("h2", {}, titulo), no("ul", {}, ...itens.map((s) => no("li", {}, s.pasta
          ? no("a", { href: RAIZ + s.pasta, "aria-current": s === aqui && "page" }, s.nome)
          : no("span", {}, s.nome, no("small", {}, "Em breve")))))))),
      // a conta fica no menu da foto; aqui só o botão de entrar, para quem está de fora
      ...(logado ? [] : [no("div", { class: "dx-conta" }, no("button", { class: "dx-entrar", type: "button", onclick: entrar }, "Entrar com Discord"))]));
  };
})();
