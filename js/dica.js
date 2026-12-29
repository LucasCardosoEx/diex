"use strict";
// Tooltip só onde for pedido: ponha data-dica="texto" no elemento.
// Enquanto o mouse está em cima, o title some, para o navegador também não mostrar a caixinha dele.
(() => {
  const dica = (n) => n.dataset.dica || "";
  const ALVO = "[data-dica], [data-titulo], [title]";
  const caixa = document.createElement("div");
  caixa.className = "dx-dica";
  caixa.id = "dx-dica";
  caixa.setAttribute("role", "tooltip");
  if ("popover" in caixa) caixa.popover = "manual"; // fica por cima até de janela aberta
  let alvo, espera, ultima = 0;

  function mostrar(n) {
    const t = n.isConnected && dica(n);
    if (!t) return;
    caixa.textContent = t;
    (caixa.popover ? document.body : n.closest("dialog[open]") || document.body).append(caixa);
    caixa.showPopover?.();
    caixa.classList.add("on");
    const r = n.getBoundingClientRect(), l = caixa.offsetWidth, a = caixa.offsetHeight, meio = r.left + r.width / 2;
    const x = Math.max(8, Math.min(innerWidth - l - 8, meio - l / 2)), cima = r.top - a - 10, embaixo = cima < 8;
    caixa.classList.toggle("embaixo", embaixo);
    caixa.style.left = x + "px";
    caixa.style.top = Math.min(innerHeight - a - 8, embaixo ? r.bottom + 10 : cima) + "px";
    caixa.style.setProperty("--ponta", Math.max(14, Math.min(l - 14, meio - x)) + "px");
    if (!n.hasAttribute("aria-describedby")) n.setAttribute("aria-describedby", "dx-dica");
  }
  function largar() {
    clearTimeout(espera);
    if (!alvo) return;
    // o title volta para o lugar: ele só sai enquanto a nossa dica está na tela, para não aparecerem duas
    if (alvo.dataset.titulo != null) { if (!alvo.hasAttribute("title")) alvo.title = alvo.dataset.titulo; delete alvo.dataset.titulo; }
    if (alvo.getAttribute("aria-describedby") === "dx-dica") alvo.removeAttribute("aria-describedby");
    if (caixa.isConnected) { ultima = Date.now(); caixa.remove(); }
    alvo = null;
  }
  function pegar(n, demora) {
    if (n === alvo) return;
    largar();
    alvo = n;
    if (n.title) { n.dataset.titulo = n.title; n.removeAttribute("title"); }
    // passando de um botão para o vizinho, a próxima aparece na hora
    espera = setTimeout(() => alvo === n && mostrar(n), Date.now() - ultima < 300 ? 0 : demora);
  }
  document.addEventListener("pointerover", (e) => {
    if (e.pointerType !== "mouse" || document.documentElement.matches(".arrastando")) return;
    const n = e.target.closest?.(ALVO);
    n ? pegar(n, 450) : largar();
  });
  document.addEventListener("focusin", (e) => {
    const n = e.target.closest?.(ALVO);
    if (n && !n.matches("input, textarea, select") && n.matches(":focus-visible")) pegar(n, 200);
  });
  for (const t of ["focusout", "pointerdown", "wheel"]) document.addEventListener(t, largar, { passive: true });
  addEventListener("scroll", largar, { passive: true, capture: true });
  document.addEventListener("pointerleave", largar);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" || e.key === "Enter") largar(); });
})();
