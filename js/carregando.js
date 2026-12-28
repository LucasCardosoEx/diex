"use strict";
(() => {
  // o site não roda dentro da moldura (iframe) de outro site
  if (window.top !== window.self) {
    try { window.top.location = window.location.href; } catch { document.documentElement.innerHTML = ""; }
    return;
  }
  const raiz = new URL("..", document.currentScript.src); // pasta principal do site
  const versao = document.documentElement.dataset.v;
  const paginas = ["", "awards/", "rezz-academy/", "amigo-oculto/", "provex/"].map((p) => new URL(p, raiz).href);
  const aqui = new URL(".", location.href).href;
  // uma tentativa por página e versão: se recarregou e continuou velha, não insiste nem fica avisando
  const marca = "dx-versao " + aqui;
  const jaTentou = (v) => { try { return sessionStorage.getItem(marca) === v; } catch { return false; } };
  const trocar = (v) => {
    try { sessionStorage.setItem(marca, v); } catch {}
    location.reload();
  };
  // Troca a cópia que o navegador guardou de TODAS as páginas (ele segura cada uma por 10 min).
  // Só vale quando o servidor já entrega a nova: logo depois de publicar ele ainda pode mandar a velha.
  async function renovar(v) {
    const textos = await Promise.all(paginas.map((p) => fetch(p, { cache: "reload" }).then((r) => (r.ok ? r.text() : ""))));
    return textos.every((x) => x.includes(`data-v="${v}"`));
  }
  // não recarrega sozinho por cima do que a pessoa está fazendo
  const ocupado = () => !!document.querySelector("dialog[open]") || window.temAlgoAberto?.() ||
    [...document.querySelectorAll("textarea, input:not([type]), input[type=text], input[type=search], input[type=file]")].some((c) => c.value !== c.defaultValue && c.getClientRects().length);
  const entrando = /access_token|error=/.test(location.hash);
  let nova = null, abrindo = true, tentarDeNovo;
  async function conferir() {
    const primeira = abrindo;
    abrindo = false;
    if (!nova) {
      try {
        const r = await fetch(new URL("versao.json?t=" + Date.now(), raiz), { cache: "no-store" });
        const v = String((await r.json()).versao || "").replace(/[^0-9a-z]/gi, "");
        if (!r.ok || !(v > versao) || jaTentou(v)) return; // nunca volta para uma versão mais velha
        if (!(await renovar(v))) {
          clearTimeout(tentarDeNovo);
          tentarDeNovo = setTimeout(conferir, 45000);
          return;
        }
        nova = v;
      } catch { return; }
    }
    // abrindo a página ou com a aba escondida: troca sozinho. Usando: só avisa
    if ((primeira || document.hidden) && !entrando && !ocupado()) return trocar(nova);
    avisar();
  }
  function avisar() {
    if (document.querySelector(".versao-nova") || !document.body) return;
    const a = document.createElement("div"), s = document.createElement("span"), b = document.createElement("button");
    a.className = "versao-nova";
    a.setAttribute("role", "status");
    s.textContent = "Saiu uma versão nova do site.";
    b.type = "button";
    b.textContent = "Atualizar";
    b.addEventListener("click", () => trocar(nova));
    a.append(s, b);
    document.body.append(a);
  }
  conferir();
  setInterval(conferir, 3 * 60000);
  document.addEventListener("visibilitychange", () => (!document.hidden || nova) && conferir());
  if (new URL(location.href).searchParams.has("v")) {
    const u = new URL(location.href);
    u.searchParams.delete("v");
    history.replaceState(history.state, "", u);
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
  addEventListener("load", () => setTimeout(() => {
    if (navigator.connection?.saveData) return;
    const arquivos = paginas.flatMap((p) => (p === aqui ? [] : [p, ...(p.endsWith("rezz-academy/") ? ["css/style.css"] : ["css/style.css", "js/app.js"]).map((a) => `${p}${a}?v=${versao}`)]));
    for (const href of arquivos) document.head.append(Object.assign(document.createElement("link"), { rel: "prefetch", href }));
  }, 1200));
})();
