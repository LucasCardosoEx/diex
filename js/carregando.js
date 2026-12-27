"use strict";
(() => {
  // o site não roda dentro da moldura (iframe) de outro site
  if (window.top !== window.self) {
    try { window.top.location = window.location.href; } catch { document.documentElement.innerHTML = ""; }
    return;
  }
  const raiz = new URL("..", document.currentScript.src); // pasta principal do site
  const versao = document.documentElement.dataset.v;
  const url = new URL(location.href);

  // página velha guardada no navegador? busca a nova uma vez só
  if (url.searchParams.get("v") === null && !/access_token|error=/.test(location.hash)) {
    fetch(new URL("versao.json?t=" + Date.now(), raiz), { cache: "no-store" })
      .then((r) => r.json())
      .then(({ versao: nova }) => {
        if (!nova || nova === versao) return;
        url.searchParams.set("v", nova);
        location.replace(url);
      })
      .catch(() => {});
  } else if (url.searchParams.has("v")) {
    url.searchParams.delete("v");
    history.replaceState(history.state, "", url);
  }

  const tela = document.getElementById("carregamento");
  const inicio = Date.now();
  // vindo de outra parte do site: sem tela cheia, só aparece o nome se demorar
  const interno = document.referrer.startsWith(raiz.href);
  if (interno) tela.classList.add("interno");
  // chamado quando a primeira carga termina; na primeira visita fica um mínimo para não piscar
  window.fimCarregamento = () => {
    if (!tela.isConnected) return;
    setTimeout(() => {
      tela.classList.add("fim");
      setTimeout(() => tela.remove(), interno ? 150 : 450);
    }, interno ? 0 : Math.max(0, 500 - (Date.now() - inicio)));
  };

  // com a página parada, já deixa as outras seções baixadas
  const paginas = ["", "awards/", "amigo-oculto/", "provex/"].map((p) => new URL(p, raiz).href);
  const aqui = new URL(".", location.href).href;
  addEventListener("load", () => setTimeout(() => {
    if (navigator.connection?.saveData) return;
    const arquivos = paginas.flatMap((p) => (p === aqui ? [] : [p, ...["css/style.css", "js/app.js"].map((a) => `${p}${a}?v=${versao}`)]));
    for (const href of arquivos) document.head.append(Object.assign(document.createElement("link"), { rel: "prefetch", href }));
  }, 1200));
})();
