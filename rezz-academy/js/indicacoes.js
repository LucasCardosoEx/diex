"use strict";
// Categorias em que a galera sugere: cada um tem 4 votos, e quem organiza aprova os indicados.
const VOTOS = 4;
const apoiosDe = (d, s) => d.apoios.filter((a) => a.sugestao === s.id).map((a) => a.pessoa);
const situacao = (d, s) => (d.inds.some((i) => i.categoria === s.categoria && i.indicado === "x-" + s.chave) ? "aprovada" : s.fora ? "recusada" : "pendente");
const sugestoesDe = (d, cat) => d.sugestoes.filter((s) => s.categoria === cat).sort((a, b) => apoiosDe(d, b).length - apoiosDe(d, a).length || a.id - b.id);
const meusVotos = (d, cat) => (eu ? d.sugestoes.filter((s) => s.categoria === cat && apoiosDe(d, s).includes(eu.id)).length : 0);
const resumoSug = (d, c) => {
  const l = sugestoesDe(d, c.id), a = indicados(d, c.id).length;
  return `${l.length} ${l.length === 1 ? "sugestão" : "sugestões"}, ${a} ${a === 1 ? "indicado" : "indicados"}`;
};

function blocoSugerir(d, livres) {
  return el("section", {}, el("h2", { class: "titulo-bloco" }, "A galera indica"),
    el("ul", { class: "cats cats-livres" }, livres.map((c) => {
      const l = sugestoesDe(d, c.id).filter((s) => situacao(d, s) !== "recusada"), n = meusVotos(d, c.id);
      return el("li", {}, el("a", { class: "cat livre" + (n ? " votada" : ""), href: "#/votar/" + c.id }, el("b", {}, c.nome),
        l.length > 0 && el("span", { class: "lista-minha" }, l.slice(0, 5).map((s) => el("span", { class: situacao(d, s) === "aprovada" && "e-ind" }, `${s.titulo} (${apoiosDe(d, s).length})`)), l.length > 5 && el("span", {}, `+${l.length - 5}`)),
        el("span", {}, n ? `Você usou ${n} de ${VOTOS} votos` : "Sugira e vote nos indicados")));
    })));
}

function telaSugerir(e, d, c) {
  const adm = eu?.admin, usados = meusVotos(d, c.id), todasS = sugestoesDe(d, c.id);
  const grupo = (st) => todasS.filter((s) => situacao(d, s) === st);
  const item = (s) => {
    const quem = apoiosDe(d, s), meu = eu && quem.includes(eu.id), st = situacao(d, s), p = pessoa(s.autor);
    const miolo = el("div", { class: "miolo" }, el("b", {}, s.titulo), p && el("small", {}, "sugerido por " + p.nick), quem.length > 0 && rostos(quem));
    const li = el("li", { class: "sug-item" }, miolo,
      el("button", { type: "button", class: "apoio", "aria-pressed": String(!!meu), "aria-label": `${meu ? "Tirar voto de" : "Votar em"} ${s.titulo}`, disabled: st === "recusada" && !meu, onclick: () => (eu ? apoiar(e, d, s, !meu) : entrar()) }, `${meu ? "Votado" : "Votar"} ${quem.length}`),
      adm && el("div", { class: "acoes-sug" },
        st !== "aprovada" && icone("ok", "Aprovar (vira indicado)", desenho(IC.ok), () => moverSug(e, d, s, "aprovada")),
        st === "pendente" && icone("nao", "Deixar de fora", desenho(IC.nao), () => moverSug(e, d, s, "recusada")),
        st !== "pendente" && icone("tirar", "Voltar para as sugestões", desenho(IC.tirar), () => moverSug(e, d, s, "pendente")),
        icone("editar", st === "aprovada" ? "Nome e imagem" : "Corrigir o nome", desenho("M4 20h4L19 9l-4-4L4 16zM13 7l4 4"), () => (st === "aprovada" ? fichaNova(e, c.id, ficha("x-" + s.chave)) : corrigirSug(e, s))),
        icone("apagar", "Excluir", desenho(LIXO), () => excluirSug(e, d, s))));
    if (adm) pegarSug(e, d, s, li, miolo);
    return li;
  };
  const bloco = (titulo, st, vazio) => {
    const l = grupo(st);
    return (l.length > 0 || adm || st !== "recusada") && el("section", { "data-st": st }, el("h2", {}, titulo), l.length ? el("ul", { class: "sug" + (adm ? " pode-arrastar" : "") }, l.map(item)) : el("p", {}, vazio));
  };
  const txt = el("input", { maxlength: 90, required: true, "aria-label": "Sua sugestão", placeholder: "Escreva sua sugestão", autocomplete: "off", "data-cat": c.id }), ok = el("button", { class: "bt" }, "Sugerir");
  // a tela se redesenha quando chega novidade: o que estava sendo digitado continua
  const antes = $(".mandar input"), focado = antes && antes === document.activeElement;
  if (antes?.dataset.cat === c.id) txt.value = antes.value;
  app.replaceChildren(el("div", { class: "edicao" },
    el("header", { class: "abre" }, el("a", { class: "volta com-seta", href: "#/" }, "Todas as categorias"), el("h1", {}, c.nome), c.descricao && el("p", {}, c.descricao)),
    el("div", { class: "mandar" }, eu
      ? [el("form", { class: "sugerir", onsubmit: (ev) => { ev.preventDefault(); const titulo = txt.value; txt.value = ""; tentar(ok, async () => { try { await chamar(EV.p + "sugerir", { p_ano: e.ano, p_categoria: c.id, p_titulo: titulo }); } catch (x) { txt.value ||= titulo; throw x; } toast("Sugestão enviada"); await recarregar(e.ano); }); } }, txt, ok),
        el("p", {}, `Você usou ${usados} de ${VOTOS} votos. Sugerir já conta como um.`)]
      : el("button", { class: "bt", onclick: entrar }, "Entrar com Discord para sugerir e votar")),
    el("div", { class: "quadro-sug" }, bloco("Sugestões", "pendente", "Nenhuma esperando. Mande a sua."),
      el("div", {}, bloco("Indicados", "aprovada", adm ? "Arraste para cá ou clique no ✓." : "Ainda não tem nenhum aprovado."), bloco("Ficaram de fora", "recusada", "Ninguém por enquanto."))),
    adm && el("div", { class: "lixeira", "aria-hidden": "true" }, desenho(LIXO), "Solte aqui para excluir")));
  if (focado && antes.dataset.cat === c.id) txt.focus({ preventScroll: true });
}
// muda na tela na hora e vai para o banco em fila (awards/js/app.js)
async function gravarSug(e, mudar, gravar) {
  const y = scrollY;
  mudar();
  const envio = enviar(gravar, () => recarregar(e.ano));
  await render();
  scrollTo(0, y);
  return envio;
}
function apoiar(e, d, s, sim) {
  if (sim && meusVotos(d, s.categoria) >= VOTOS) return toast(`Você já usou seus ${VOTOS} votos aqui. Tire um para votar em outro.`);
  return gravarSug(e, () => {
    d.apoios = d.apoios.filter((a) => !(a.sugestao === s.id && a.pessoa === eu.id));
    if (sim) d.apoios.push({ sugestao: s.id, pessoa: eu.id });
    else if (s.autor === eu.id && !apoiosDe(d, s).length && situacao(d, s) !== "aprovada") d.sugestoes = d.sugestoes.filter((x) => x !== s);
  }, () => chamar(EV.p + "apoiar", { p_id: s.id, p_sim: sim }));
}
function moverSug(e, d, s, st) {
  if (situacao(d, s) === st) return;
  const id = "x-" + s.chave;
  return gravarSug(e, () => {
    d.inds = d.inds.filter((i) => !(i.categoria === s.categoria && i.indicado === id));
    if (st === "aprovada") { d.inds.push({ categoria: s.categoria, indicado: id }); fichas[id] ??= { id, titulo: s.titulo, sub: "", imagem: "" }; }
    s.fora = st === "recusada";
  }, () => chamar(EV.p + "sug_mover", { p_id: s.id, p_status: st }));
}
async function excluirSug(e, d, s) {
  if (!(await perguntar("Excluir esta sugestão?", `"${s.titulo}" some de vez, com os votos dela. Se é só para não entrar, use "Ficaram de fora".`, "Excluir"))) return;
  await gravarSug(e, () => {
    d.sugestoes = d.sugestoes.filter((x) => x.id !== s.id);
    d.inds = d.inds.filter((i) => !(i.categoria === s.categoria && i.indicado === "x-" + s.chave));
  }, () => chamar(EV.p + "sug_apagar", { p_id: s.id }));
}
function pegarSug(e, d, s, no, alca) {
  let alvo = null;
  const limpar = () => { alvo?.classList.remove("alvo"); alvo = null; };
  arrastar(no, alca, {
    aoMover(x, y) {
      const n = document.elementFromPoint(x, y)?.closest("[data-st], .lixeira") || null;
      if (n === alvo) return;
      limpar();
      alvo = n;
      alvo?.classList.add("alvo");
    },
    aoSoltar(x) {
      const n = x === undefined ? null : alvo;
      limpar();
      if (n) n.matches(".lixeira") ? excluirSug(e, d, s) : moverSug(e, d, s, n.dataset.st);
    },
  });
}
// escreveram de jeitos diferentes? com o mesmo nome, as duas viram uma e os votos se somam
function corrigirSug(e, s) {
  const j = $("#janela"), nome = el("input", { maxlength: 90, required: true, value: s.titulo });
  j.replaceChildren(el("h2", {}, "Corrigir nome"), el("p", {}, "Se ficar igual a outra sugestão, as duas viram uma só e os votos se somam."),
    formulario(async () => {
      await chamar(EV.p + "sug_renomear", { p_id: s.id, p_titulo: nome.value });
      j.close();
      await recarregar(e.ano);
    }, "Salvar", el("label", {}, "Nome certo", nome), el("button", { type: "button", class: "bt vazio", onclick: () => j.close() }, "Cancelar")));
  j.showModal();
}

// ---------- painel de quem organiza ----------
function escolherTipo(atual) {
  return el("select", { "aria-label": "Tipo da categoria" }, [["bolao", "Bolão: você põe os indicados"], ["indicacao", "Sugestões: a galera indica"]].map(([v, t]) => el("option", { value: v, selected: v === atual }, t)));
}
function painelNome(e) {
  const nome = el("input", { maxlength: 60, required: true, value: e.nome });
  return secao("Nome da edição", formulario(async () => { await chamar(EV.p + "renomear", { p_ano: e.ano, p_nome: nome.value }); toast("Nome salvo"); await recarregar(e.ano); }, "Salvar", el("label", {}, "Nome", nome)));
}
