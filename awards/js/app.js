"use strict";
async function edicao() {
  const [d, votos, venc, gente] = await Promise.all([
    fetch("2026.json").then((r) => r.json()),
    sb.from("aw_votos").select("pessoa,categoria,indicado").eq("ano", 2026).limit(5000),
    sb.from("aw_vencedores").select("categoria,indicado").eq("ano", 2026),
    sb.from("dx_pessoas").select("id,slug,nick,avatar"),
  ]);
  const pessoas = gente.data || [];
  const [goty, ...resto] = d.vencedores;
  const certo = Object.fromEntries((venc.data || []).map((v) => [v.categoria, v.indicado]));
  const pts = {};
  for (const v of votos.data || []) pts[v.pessoa] = (pts[v.pessoa] || 0) + (certo[v.categoria] === v.indicado);
  const rank = pessoas.filter((p) => p.id in pts).sort((a, b) => pts[b.id] - pts[a.id]);
  app.replaceChildren(el("article", { class: "edicao" },
    el("div", { class: "goty" }, el("div", {}, el("p", {}, `${goty.categoria} ${d.ano}`), el("h1", {}, goty.vencedor)), goty.img && el("img", { src: RAIZ + goty.img, alt: "" })),
    rank.length > 0 && el("section", { class: "bloco" }, el("h2", {}, "Quem mais acertou"), el("ol", { class: "placar" }, rank.map((p) => {
      const barra = el("i", {}, String(pts[p.id]));
      barra.style.setProperty("--w", (pts[p.id] / d.vencedores.length) * 100 + "%");
      return el("li", {}, foto(p, 80), el("a", { href: RAIZ + "#/p/" + p.slug }, p.nick), barra);
    }))),
    el("section", { class: "bloco" }, el("h2", {}, "Vencedores"), el("ul", { class: "lista" }, resto.map((v) =>
      el("li", {}, v.img ? el("img", { src: RAIZ + v.img, alt: "", loading: "lazy" }) : el("span"), el("span", {}, v.categoria), el("b", {}, v.vencedor)))))));
}

(async () => {
  conta(null);
  const { data } = await sb.auth.getSession();
  await Promise.all([edicao(), identificar(data.session)]);
})()
  .catch(() => app.replaceChildren(el("p", { class: "vazio-msg" }, "Não deu para carregar o Awards. Atualize a página.")))
  .finally(() => window.fimCarregamento());
