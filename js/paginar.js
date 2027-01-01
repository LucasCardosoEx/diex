"use strict";
(() => {
  // esta página pode não ter o js/comum.js, então as duas ferramentas vão junto
  const el = (tag, props, ...filhos) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) if (v != null && v !== false) k === "onclick" ? n.addEventListener("click", v) : n.setAttribute(k, v);
    n.append(...filhos);
    return n;
  };
  const desenho = (d) => {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("aria-hidden", "true");
    p.setAttribute("d", d);
    s.append(p);
    return s;
  };

  // Lista de pessoas em páginas: 5 por vez (ou 6, com base: 6, para fechar grades de 2 e 3 colunas), com setas ou arrastando para o lado. Só monta (e baixa a foto de) quem está na tela.
  // Uso: paginar(chave, itens, (item) => elemento, listaVazia, { mouse: false para não atrapalhar quem seleciona texto }).
  // As opções de quantidade aparecem conforme a lista cresce; a última é sempre "Todos".
  const paginaDe = {};
  const porDe = {};
  window.paginar = (chave, itens, montar, lista, { mouse = true, base = 5, oque = "Quantas pessoas mostrar" } = {}) => {
    const total = itens.length, passos = (base === 6 ? [6, 12, 60, 120] : [5, 10, 50, 100]).filter((n) => n < total);
    if (!passos.length) { lista.append(...itens.map(montar)); return lista; }
    let por = porDe[chave] || base; // abre sempre no menor; a troca vale só até recarregar a página
    if (!passos.includes(por)) por = por >= total ? Infinity : base;
    let pag = paginaDe[chave] || 0;
    const conta = el("span", { "aria-live": "polite" }), modos = el("div", { class: "seg", role: "group", "aria-label": oque });
    const seta = (nome, d, k) => el("button", { type: "button", class: "seta-pag", "aria-label": nome, onclick: () => ir(pag + k) }, desenho(d));
    const volta = seta("Anteriores", "M15 4l-8 8 8 8", -1), vai = seta("Próximas", "M9 4l8 8-8 8", 1), nums = el("div", { class: "nums-pag" }), setas = el("nav", { class: "setas-pag", "aria-label": "Páginas" }, volta, nums, vai);
    const ultima = () => (por === Infinity ? 0 : Math.ceil(total / por) - 1);
    function mostrar(lado) {
      pag = paginaDe[chave] = Math.max(0, Math.min(pag, ultima()));
      const ini = por === Infinity ? 0 : pag * por, fim = Math.min(total, ini + por);
      // a última página é menor: mantém a altura para as setas não pularem
      lista.style.minHeight = lado && lista.children.length === por ? lista.offsetHeight + "px" : lado ? lista.style.minHeight : "";
      lista.replaceChildren(...itens.slice(ini, fim).map((x, i) => montar(x, ini + i)));
      if (lado && !matchMedia("(prefers-reduced-motion: reduce)").matches) lista.animate([{ translate: lado * 40 + "px 0", opacity: 0 }, {}], { duration: 220, easing: "ease-out" });
      conta.textContent = `${ini + 1} a ${fim} de ${total}`;
      // 1 2 3 4; com muitas páginas, 1 2 3 4 … 20 ou 1 … 9 10 11 … 20
      const u = ultima(), de = Math.min(pag - 1, u - 3), ate = Math.max(pag + 1, 3);
      const perto = [...Array(u + 1).keys()].filter((n) => u < 6 || n === 0 || n === u || (n >= de && n <= ate));
      nums.replaceChildren(...perto.flatMap((n, i) => [i && n - perto[i - 1] > 1 ? el("span", { "aria-hidden": "true" }, "…") : null,
        el("button", { type: "button", "aria-label": "Página " + (n + 1), "aria-current": n === pag && "page", onclick: () => n !== pag && ir(n) }, String(n + 1))]).filter(Boolean));
      volta.disabled = pag === 0;
      vai.disabled = pag === ultima();
      setas.hidden = por === Infinity;
      modos.replaceChildren(...[...passos, Infinity].map((n) => el("button", { type: "button", "aria-pressed": String(n === por), onclick: () => {
        pag = por === Infinity || n === Infinity ? 0 : Math.floor((pag * por) / n);
        por = n;
        porDe[chave] = n;
        mostrar();
      } }, n === Infinity ? `Todos (${total})` : String(n))));
    }
    const ir = (n) => { const antes = pag; if (n < 0 || n > ultima()) return; pag = n; mostrar(Math.sign(n - antes)); };
    // arrastar para o lado, com o dedo ou o mouse
    let x0 = null, y0 = 0, dx = 0;
    lista.classList.add("arrasta-lado");
    lista.addEventListener("pointerdown", (ev) => { if (ev.button === 0 && por !== Infinity && (mouse || ev.pointerType !== "mouse") && !ev.target.closest("input, textarea, select, button, summary, video")) { x0 = ev.clientX; y0 = ev.clientY; dx = 0; } });
    lista.addEventListener("pointermove", (ev) => {
      if (x0 === null) return;
      dx = ev.clientX - x0;
      if (Math.abs(dx) < 8 || Math.abs(ev.clientY - y0) > Math.abs(dx)) return;
      if (!lista.hasPointerCapture(ev.pointerId)) lista.setPointerCapture(ev.pointerId);
      const ponta = (dx > 0 && pag === 0) || (dx < 0 && pag === ultima());
      lista.style.translate = dx * (ponta ? 0.15 : 0.5) + "px 0";
    });
    const soltar = (ev) => {
      if (x0 === null) return;
      x0 = null;
      lista.style.translate = "";
      if (ev.type === "pointerup" && Math.abs(dx) > 60 && lista.hasPointerCapture(ev.pointerId)) ir(pag - Math.sign(dx));
    };
    lista.addEventListener("pointerup", soltar);
    lista.addEventListener("pointercancel", soltar);
    lista.addEventListener("click", (ev) => { if (Math.abs(dx) > 8) { ev.preventDefault(); ev.stopPropagation(); dx = 0; } }, true);
    lista.addEventListener("dragstart", (ev) => ev.preventDefault());
    mostrar();
    return el("div", { class: "paginada" }, lista, el("div", { class: "rodape-pag" }, setas, conta, modos));
  };
})();
