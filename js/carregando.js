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
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  // espera as fontes e as imagens que já aparecem na tela
  const pronto = () => Promise.all([
    document.fonts.ready,
    ...[...document.images]
      .filter((i) => !i.complete && i.getClientRects().length && i.getBoundingClientRect().top < innerHeight)
      .map((i) => new Promise((r) => { i.addEventListener("load", r); i.addEventListener("error", r); })),
  ]);
  // chamado quando os dados chegam; imagem lenta segura no máximo 4 s
  let saindo = false;
  window.fimCarregamento = async () => {
    if (saindo) return;
    saindo = true;
    await espera(0); // deixa a tela ser montada
    await Promise.race([pronto(), espera(4000)]);
    await espera(Math.max(0, 500 - (Date.now() - inicio)));
    tela.classList.add("fim");
    await espera(450);
    tela.remove();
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
