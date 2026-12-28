"use strict";
// Categorias de indicação livre: cada um escreve até 4 e marca o vencedor.
// Só a própria pessoa e quem organiza leem isso no banco.
const minhas = (d, cat) => (eu ? d.citacoes.filter((x) => x.categoria === cat && x.pessoa === eu.id).sort((a, b) => a.ordem - b.ordem) : []);
const vencedorDe = (d, cat, ind) => d.citacoes.filter((x) => x.categoria === cat && "x-" + x.chave === ind && x.vencedor).length;

function blocoIndicar(d, livres) {
  return el("section", {}, el("h2", { class: "titulo-bloco" }, "Você indica"),
    el("ul", { class: "cats cats-livres" }, livres.map((c) => {
      const m = minhas(d, c.id), v = m.find((x) => x.vencedor);
      return el("li", {}, el("a", { class: "cat livre" + (m.length ? " votada" : ""), href: "#/votar/" + c.id }, el("b", {}, c.nome),
        m.length ? [el("span", { class: "lista-minha" }, m.map((x) => el("span", { class: x.vencedor && "e-venc" }, x.titulo))), el("span", {}, v ? "Seu vencedor: " + v.titulo : "")] : el("span", {}, "Indique até 4 e escolha o vencedor")));
    })));
}
function telaIndicar(e, d, c) {
  const m = minhas(d, c.id), v = m.findIndex((x) => x.vencedor);
  const campos = [0, 1, 2, 3].map((i) => el("input", { maxlength: 90, value: m[i]?.titulo, "aria-label": `Indicado ${i + 1}`, placeholder: `Indicado ${i + 1}`, autocomplete: "off" }));
  const marcas = campos.map((_, i) => el("input", { type: "radio", name: "vencedor", value: i, checked: i === v, "aria-label": `Indicado ${i + 1} vence` }));
  const ok = el("button", { class: "bt" }, m.length ? "Salvar mudanças" : "Enviar indicações");
  const enviarForm = (ev) => {
    ev.preventDefault();
    tentar(ok, async () => {
      const cheios = campos.map((x, i) => [x.value.trim(), marcas[i].checked]).filter(([t]) => t);
      if (!cheios.length) throw new Error("Escreva pelo menos um indicado.");
      const vence = cheios.findIndex(([, x]) => x);
      if (vence < 0) throw new Error("Marque qual deles vence.");
      await chamar(EV.p + "citar", { p_ano: e.ano, p_categoria: c.id, p_titulos: cheios.map(([t]) => t), p_vencedor: vence + 1 });
      toast("Indicações salvas");
      await recarregar(e.ano);
    });
  };
  app.replaceChildren(el("div", { class: "edicao" },
    el("header", { class: "abre" }, el("a", { class: "volta com-seta", href: "#/" }, "Todas as categorias"), el("h1", {}, c.nome), c.descricao && el("p", {}, c.descricao)),
    eu ? el("form", { class: "indicar", onsubmit: enviarForm },
      campos.map((x, i) => el("div", { class: "linha-indicar" }, x, el("label", {}, marcas[i], el("span", {}, "Vencedor")))),
      el("p", { class: "aviso" }, "Ninguém vê o que você escreveu, só quem organiza. Dá para mudar até a votação encerrar."), decisao(ok))
      : el("button", { class: "bt", onclick: entrar }, "Entrar com Discord para indicar")));
}

// ---------- painel de quem organiza ----------
function escolherTipo(atual) {
  return el("select", { "aria-label": "Tipo da categoria" }, [["bolao", "Bolão: votar nos indicados"], ["indicacao", "Indicação livre: cada um escreve 4"]].map(([v, t]) => el("option", { value: v, selected: v === atual }, t)));
}
function painelNome(e) {
  const nome = el("input", { maxlength: 60, required: true, value: e.nome });
  return secao("Nome da edição", formulario(async () => { await chamar(EV.p + "renomear", { p_ano: e.ano, p_nome: nome.value }); toast("Nome salvo"); await recarregar(e.ano); }, "Salvar", el("label", {}, "Nome", nome)));
}
function painelCitados(e, d) {
  const livres = d.cats.filter(livre), apura = fase(e) === "encerrada";
  if (!livres.length) return null;
  return el("section", {}, el("h2", {}, "Indicações da galera"),
    el("p", {}, apura ? "Coloque os mais citados como indicados. O que você colocar aparece para todo mundo na hora." : "Só quem organiza vê esta contagem. Na apuração você coloca os mais citados."),
    livres.map((c) => {
      const g = {};
      for (const x of d.citacoes.filter((k) => k.categoria === c.id)) {
        const k = (g[x.chave] ??= { chave: x.chave, titulos: {}, n: 0, v: 0, quem: [] });
        k.titulos[x.titulo] = (k.titulos[x.titulo] || 0) + 1;
        k.titulo = Object.entries(k.titulos).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0]; // o jeito mais usado
        k.n++; k.v += x.vencedor; k.quem.push(pessoa(x.pessoa)?.nick || "?");
      }
      const l = Object.values(g).sort((a, b) => b.n - a.n || b.v - a.v || a.titulo.localeCompare(b.titulo, "pt"));
      const gente = new Set(d.citacoes.filter((k) => k.categoria === c.id).map((k) => k.pessoa)).size;
      return el("div", { class: "citados" }, el("h3", {}, c.nome), el("p", {}, gente === 1 ? "1 pessoa indicou." : `${gente} pessoas indicaram.`),
        l.length > 0 && el("ul", { class: "linhas-adm" }, l.map((k) => {
          const dentro = d.inds.some((i) => i.categoria === c.id && i.indicado === "x-" + k.chave), f = fichas["x-" + k.chave];
          return el("li", {}, el("span", { title: k.quem.join(", ") }, el("b", {}, k.titulo), el("span", {}, `${k.n} ${k.n === 1 ? "indicação" : "indicações"}, ${k.v} para vencer`)),
            dentro && f && bt("Imagem", () => fichaNova(e, c.id, f), "vazio"),
            !dentro && bt("Corrigir", () => corrigir(e, c, k), "vazio"),
            apura && bt(dentro ? "Tirar" : "Colocar", async () => { await chamar(EV.p + (dentro ? "tirar_citado" : "por_citado"), { p_ano: e.ano, p_categoria: c.id, p_chave: k.chave }); await recarregar(e.ano); }, dentro ? "vazio" : ""));
        })));
    }));
}
// escreveram de jeitos diferentes? com o mesmo nome, as contagens se juntam
function corrigir(e, c, k) {
  const j = $("#janela"), nome = el("input", { maxlength: 90, required: true, value: k.titulo });
  j.replaceChildren(el("h2", {}, "Corrigir nome"), el("p", {}, "Se ficar igual a outro da lista, os dois viram um só e as contagens se somam."),
    formulario(async () => {
      await chamar(EV.p + "juntar", { p_ano: e.ano, p_categoria: c.id, p_chave: k.chave, p_titulo: nome.value });
      j.close();
      await recarregar(e.ano);
    }, "Salvar", el("label", {}, "Nome certo", nome), el("button", { type: "button", class: "bt vazio", onclick: () => j.close() }, "Cancelar")));
  j.showModal();
}
