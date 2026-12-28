"use strict";
// Topo único do DiEx: menu, nome da seção, admin e perfil. Igual em todas as páginas.
(() => {
  const RAIZ = new URL("..", document.currentScript.src).pathname;
  const SECOES = [["", "Início"], ["awards/", "DiEx Awards", "Awards"], ["rezz-academy/", "Rezz Academy Awards"], ["amigo-oculto/", "Amigo Oculto"], ["provex/", "ProvEx"]];
  const aqui = SECOES.slice(1).find(([p]) => location.pathname.startsWith(RAIZ + p)) || SECOES[0];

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
  topo.append(
    no("button", { class: "dx-ic", type: "button", "aria-label": "Abrir o menu", "aria-haspopup": "dialog", onclick: () => menu.showModal() }, icone("M4 7h16M4 12h16M4 17h10")),
    no("a", { class: "dx-logo", href: RAIZ }, "DiEx"),
    aqui[0] && no("a", { class: "dx-secao", href: RAIZ + aqui[0] }, aqui[2] || aqui[1]),
    lado);
  document.body.append(menu);
  // clicar fora ou escolher um destino fecha o menu
  menu.addEventListener("click", (e) => { if (e.target === menu || e.target.closest("a")) menu.close(); });

  // chamado sempre que o login, o admin ou a tela muda
  window.desenharTopo = ({ logado, nick, avatar, admin, noAdmin, entrar, sair, fotoFalhou }) => {
    const perfil = RAIZ + "#/eu";
    lado.replaceChildren(...(logado
      ? [
          admin && no("a", { class: "dx-ic", href: noAdmin ? "#/" : "#/admin", "aria-label": noAdmin ? "Sair do painel do admin" : "Painel do admin", title: "Admin", "aria-current": noAdmin && "page" }, icone(...ESCUDO)),
          no("a", { class: "dx-eu", href: perfil, "aria-label": "Meu perfil", title: nick }, rosto(avatar, fotoFalhou)),
        ].filter(Boolean)
      : [no("button", { class: "dx-entrar", type: "button", onclick: entrar }, "Entrar com Discord")]));
    menu.replaceChildren(
      no("button", { class: "dx-ic", type: "button", "aria-label": "Fechar o menu", onclick: () => menu.close() }, icone(X)),
      no("nav", { "aria-label": "Seções" }, ...SECOES.map((s) => no("a", { href: RAIZ + s[0], "aria-current": s === aqui && "page" }, s[1]))),
      logado
        ? no("div", { class: "dx-conta" }, no("a", { href: perfil }, rosto(avatar), no("span", {}, nick || "Meu perfil")), no("button", { type: "button", onclick: () => { menu.close(); sair(); } }, "Sair"))
        : no("div", { class: "dx-conta" }, no("button", { class: "dx-entrar", type: "button", onclick: entrar }, "Entrar com Discord")));
  };
})();
