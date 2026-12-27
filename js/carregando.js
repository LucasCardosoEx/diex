"use strict";
(() => {
  // o site não roda dentro da moldura (iframe) de outro site
  if (window.top !== window.self) {
    try { window.top.location = window.location.href; } catch { document.documentElement.innerHTML = ""; }
    return;
  }
  const tela = document.getElementById("carregamento");
  const inicio = Date.now();
  // chamado quando a primeira carga termina; fica um mínimo para não piscar
  window.fimCarregamento = () => {
    if (!tela.isConnected) return;
    setTimeout(() => {
      tela.classList.add("fim");
      setTimeout(() => tela.remove(), 450);
    }, Math.max(0, 500 - (Date.now() - inicio)));
  };
})();
