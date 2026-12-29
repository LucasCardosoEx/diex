"use strict";
// Categorias em que a galera sugere: cada um tem 4 votos, e quem organiza aprova os indicados.
const VOTOS = 4;
const apoiosDe = (d, s) => d.apoios.filter((a) => a.sugestao === s.id).map((a) => a.pessoa);
const minhaEscolha = (d, cat) => (eu ? d.escolhas.find((x) => x.categoria === cat && x.pessoa === eu.id)?.sugestao : null);
const escolhasDe = (d, s) => d.escolhas.filter((x) => x.sugestao === s.id).length;
const situacao = (d, s) => (d.inds.some((i) => i.categoria === s.categoria && i.indicado === "x-" + s.chave) ? "aprovada" : s.fora ? "recusada" : "pendente");
const sugestoesDe = (d, cat) => d.sugestoes.filter((s) => s.categoria === cat).sort((a, b) => (d.veVotos ? apoiosDe(d, b).length - apoiosDe(d, a).length : 0) || a.id - b.id);
const meusVotos = (d, cat) => (eu ? d.sugestoes.filter((s) => s.categoria === cat && situacao(d, s) === "pendente" && apoiosDe(d, s).includes(eu.id)).length : 0);
const resumoSug = (d, c) => {
  const l = sugestoesDe(d, c.id).filter((s) => situacao(d, s) === "pendente"), a = indicados(d, c.id).length;
  return `${a} ${a === 1 ? "indicado" : "indicados"}, ${l.length} ${l.length === 1 ? "sugestão" : "sugestões"}`;
};

function blocoSugerir(d, livres) {
  return el("section", {}, el("h2", { class: "titulo-bloco" }, "Você indica"),
    el("ul", { class: "cats cats-livres" }, livres.map((c) => {
      const inds = indicados(d, c.id), sug = sugestoesDe(d, c.id).filter((s) => situacao(d, s) === "pendente"), l = sug.filter((s) => s.imagem);
      // já tem indicado? o quadro fica igual ao dos jogos
      if (inds.length) return quadro("#/votar/" + c.id, mosaico(inds), c.nome, el("span", {}, `${inds.length} ${inds.length === 1 ? "indicado" : "indicados"}`));
      // só o nome e as imagens; os títulos e os votos ficam na página da categoria
      const cabe = l.length > 8 ? 7 : 8;
      return el("li", {}, el("a", { class: "cat livre", href: "#/votar/" + c.id }, el("b", {}, c.nome), l.length
        ? el("span", { class: "capinhas" }, l.slice(0, cabe).map((s) => capa(s, { alt: s.titulo, title: s.titulo })), l.length > cabe && el("span", { class: "mais" }, "+" + (l.length - cabe)))
        : el("span", {}, sug.length ? resumoSug(d, c).split(", ")[1] : "Seja o primeiro a sugerir")));
    })));
}

const FOTO = "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9.5h.01";
const mandarCapa = async (id, arq) => chamar(EV.p + "sug_imagem", { p_id: id, p_imagem: await enviarImagem(arq, `up/sug/${sessaoAtual.user.id}/${id}`) });
const LAPIS = "M4 20h4L19 9l-4-4L4 16zM13 7l4 4";
const campoImagem = (extra = {}) => el("input", { type: "file", accept: "image/png,image/jpeg,image/webp", ...extra });
function formSugerir(e, c) {
  const txt = el("input", { maxlength: 90, required: true, "aria-label": "Sua sugestão", placeholder: "Escreva sua sugestão", autocomplete: "off" });
  const arq = campoImagem({ "aria-label": "Capa (opcional)" }), ok = el("button", { class: "bt" }, "Sugerir");
  const escolher = el("label", { class: "bt vazio escolher" }, desenho(FOTO), el("span", {}, "Capa"), arq);
  const marcar = () => { escolher.classList.toggle("tem", !!arq.files[0]); escolher.lastChild.previousSibling.textContent = arq.files[0] ? "Capa escolhida" : "Capa"; };
  arq.addEventListener("change", marcar);
  return el("form", { class: "sugerir", "data-cat": c.id, onsubmit: (ev) => {
    ev.preventDefault();
    const titulo = txt.value, imagem = arq.files[0], tinha = new Set(anos[e.ano].sugestoes.map((s) => s.id));
    txt.value = "";
    tentar(ok, async () => {
      try { await chamar(EV.p + "sugerir", { p_ano: e.ano, p_categoria: c.id, p_titulo: titulo }); } catch (x) { txt.value ||= titulo; throw x; }
      arq.value = "";
      marcar();
      toast("Sugestão enviada");
      await recarregar(e.ano);
      // a capa só entra em sugestão nova; se o nome já existia, vale a de quem sugeriu primeiro
      const nova = imagem && anos[e.ano].sugestoes.find((s) => s.categoria === c.id && anos[e.ano].autores[s.id] === eu.id && !tinha.has(s.id));
      if (nova) { await mandarCapa(nova.id, imagem); await recarregar(e.ano); }
    });
  } }, txt, escolher, ok);
}
function trocarCapa(e, s) {
  const j = $("#janela"), arq = campoImagem({ required: true });
  j.replaceChildren(el("h2", {}, "Capa de " + s.titulo), formulario(async () => {
    await mandarCapa(s.id, arq.files[0]);
    j.close();
    await recarregar(e.ano);
  }, "Salvar", el("label", {}, "Imagem", arq), el("button", { type: "button", class: "bt vazio", onclick: () => j.close() }, "Cancelar")));
  j.showModal();
}
// "Melhor Filme" vira "filmes", para o texto servir em qualquer categoria de sugestão
const plural = (c) => ({ filme: "filmes", ator: "atores" })[c.nome.toLowerCase().replace(/^melhor /, "").trim()] || "nomes";
const PAGINA = "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6";
const fonteDe = (c) => {
  const f = EV.fontes?.[c.id];
  return f && el("div", { class: "fonte" }, el("b", {}, f.texto), el("a", { class: "bt vazio", href: f.link, target: "_blank", rel: "noopener" }, f.icone ? el("img", { src: f.icone, alt: "", width: 26, height: 26 }) : desenho(PAGINA), f.botao));
};
function telaSugerir(e, d, c) {
  const aberta = !saiu(e), adm = eu?.admin, usados = meusVotos(d, c.id), todasS = sugestoesDe(d, c.id);
  const grupo = (st) => todasS.filter((s) => situacao(d, s) === st);
  const item = (s) => {
    const quem = apoiosDe(d, s), meu = eu && quem.includes(eu.id), st = situacao(d, s), p = d.veVotos && pessoa(d.autores[s.id]);
    const miolo = el("div", { class: "miolo" }, el("b", {}, s.titulo), p && el("small", {}, "sugerido por " + p.nick), d.veVotos && el("small", {}, placar(d, s)), d.veVotos && quem.length > 0 && rostos(quem));
    const espera = st === "pendente", dono = eu && d.autores[s.id] === eu.id && espera;
    const li = el("li", { class: "sug-item" }, s.imagem ? capa({ titulo: s.titulo, imagem: s.imagem }) : null, miolo,
      aberta && espera && el("button", { type: "button", class: "apoio", "aria-pressed": String(!!meu), "aria-label": `${meu ? "Tirar voto de" : "Votar em"} ${s.titulo}`, onclick: () => (eu ? apoiar(e, d, s, !meu) : entrar()) }, meu ? "Votado" : "Votar"),
      aberta && espera && meu && vencedorBt(e, d, s),
      (adm || dono) && el("div", { class: "acoes-sug" },
        adm && espera && icone("ok", "Aprovar (vira indicado)", desenho(IC.ok), () => moverSug(e, d, s, "aprovada")),
        adm && espera && icone("nao", "Deixar de fora", desenho(IC.nao), () => moverSug(e, d, s, "recusada")),
        adm && !espera && icone("tirar", "Voltar para as sugestões", desenho(IC.tirar), () => moverSug(e, d, s, "pendente")),
        icone("foto", s.imagem ? "Trocar a capa" : "Colocar uma capa", desenho(FOTO), () => trocarCapa(e, s)),
        adm && icone("editar", "Corrigir o nome", desenho(LAPIS), () => corrigirSug(e, s)),
        adm && icone("apagar", "Excluir", desenho(LIXO), () => excluirSug(e, d, s))));
    if (adm) pegarSug(e, d, s, li, miolo);
    return li;
  };
  // aprovado aparece como qualquer indicado do bolão; aqui não se vota mais nele
  const cartao = (n) => {
    const s = todasS.find((x) => "x-" + x.chave === n.id), p = s && d.veVotos && pessoa(d.autores[s.id]);
    const caixa = el("div", { class: "indicado" }, capa(n, { loading: "eager" }), el("span", { class: "pe" }, el("b", {}, n.titulo), n.sub && el("span", {}, n.sub), p && el("span", {}, "sugerido por " + p.nick), s && d.veVotos && el("span", {}, placar(d, s))));
    const li = el("li", {}, caixa, aberta && s && eu && vencedorBt(e, d, s), adm && el("div", { class: "acoes-ind" },
      icone("tirar", s ? "Voltar para as sugestões" : "Tirar dos indicados", desenho(IC.tirar), () => (s ? moverSug(e, d, s, "pendente") : tirarIndicado(e, d, c.id, n.id))),
      icone("editar", "Nome, detalhe e imagem", desenho(LAPIS), () => fichaNova(e, c.id, n)),
      s && icone("apagar", "Excluir", desenho(LIXO), () => excluirSug(e, d, s))));
    if (adm && s) pegarSug(e, d, s, li, caixa);
    return li;
  };
  const aprovados = indicados(d, c.id);
  const bloco = (titulo, st, vazio) => {
    const l = grupo(st);
    return (l.length > 0 || adm || st === "pendente") && el("section", { "data-st": st }, el("h2", {}, titulo), l.length ? el("ul", { class: "sug" + (adm ? " pode-arrastar" : "") }, l.map(item)) : el("p", {}, vazio));
  };
  // a tela se redesenha quando chega novidade: o formulário continua o mesmo, com o que já foi preenchido
  const velho = $(".sugerir"), focado = velho?.contains(document.activeElement) && document.activeElement;
  const form = velho?.dataset.cat === c.id ? velho : formSugerir(e, c);
  app.replaceChildren(el("div", { class: "edicao" },
    el("header", { class: "abre" }, el("a", { class: "volta com-seta", href: "#/" }, "Todas as categorias"), el("h1", {}, c.nome), c.descricao && el("p", {}, c.descricao), fonteDe(c)),
    el("div", { class: "quadro-sug" },
      el("section", { class: "aprovados", "data-st": "aprovada" }, el("h2", {}, "Indicados"),
        aprovados.length ? el("ul", { class: "indicados" + (adm ? " pode-arrastar" : "") }, aprovados.map(cartao)) : el("p", {}, adm ? "Arraste uma sugestão para cá ou clique no ✓ dela." : "Ainda não tem nenhum aprovado.")),
      el("aside", {},
        aberta && el("section", { class: "mandar" }, el("h2", {}, "Sua sugestão"), eu
          ? [form, el("p", {}, `Você usou ${usados} de ${VOTOS} votos, sugerir já conta como um voto. Vote ou dê sugestões de ${plural(c)} que você acha que merecem ser indicados, evite duplicatas.`),
            el("p", {}, `Marque também o seu vencedor na estrela. ${d.veVotos ? "Você vê os votos de todo mundo." : "Os votos são secretos: só quem organiza o evento vê."}`)]
          : el("button", { class: "bt", onclick: entrar }, "Entrar com Discord para sugerir e votar")),
        bloco("Sugestões", "pendente", aberta ? "Nenhuma esperando. Mande a sua." : "Nenhuma esperando."), bloco("Ficaram de fora", "recusada", "Ninguém por enquanto."))),
    adm && el("div", { class: "lixeira", "aria-hidden": "true" }, desenho(LIXO), "Solte aqui para excluir")));
  if (focado && form === velho) focado.focus({ preventScroll: true });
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
    if (!sim) d.escolhas = d.escolhas.filter((x) => !(x.sugestao === s.id && x.pessoa === eu.id));
    if (sim) d.apoios.push({ sugestao: s.id, pessoa: eu.id });
    else if (d.veVotos && d.autores[s.id] === eu.id && !apoiosDe(d, s).length) d.sugestoes = d.sugestoes.filter((x) => x !== s);
  }, () => chamar(EV.p + "apoiar", { p_id: s.id, p_sim: sim }));
}
const placar = (d, s) => { const n = apoiosDe(d, s).length, v = escolhasDe(d, s); return `${n} ${n === 1 ? "voto" : "votos"}, ${v} para vencer`; };
const vencedorBt = (e, d, s) => {
  const sim = minhaEscolha(d, s.categoria) === s.id;
  return el("button", { type: "button", class: "vencer", "aria-pressed": String(sim), "aria-label": `${sim ? "Desmarcar" : "Marcar"} ${s.titulo} como meu vencedor`, onclick: () => escolher(e, d, s, !sim) }, desenho(ESTRELA), sim ? "Meu vencedor" : "Vencedor");
};
const ESTRELA = "M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z";
const escolher = (e, d, s, sim) => gravarSug(e, () => {
  d.escolhas = d.escolhas.filter((x) => !(x.categoria === s.categoria && x.pessoa === eu.id));
  if (sim) d.escolhas.push({ categoria: s.categoria, pessoa: eu.id, sugestao: s.id });
}, () => chamar(EV.p + "escolher", { p_id: s.id, p_sim: sim }));
async function moverSug(e, d, s, st) {
  if (situacao(d, s) === st) return;
  // aprovado para de receber voto: antes de fechar, isso mexe na contagem
  if (st === "aprovada" && !saiu(e) && !(await perguntar(`Aprovar ${s.titulo} agora?`, "A votação ainda está aberta, e quem é aprovado para de receber voto. O melhor é aprovar depois de fechar.", "Aprovar mesmo assim"))) return;
  const id = "x-" + s.chave;
  return gravarSug(e, () => {
    d.inds = d.inds.filter((i) => !(i.categoria === s.categoria && i.indicado === id));
    if (st === "aprovada") { d.inds.push({ categoria: s.categoria, indicado: id }); fichas[id] ??= { id, titulo: s.titulo, sub: "", imagem: "" }; fichas[id].imagem ||= s.imagem || ""; }
    s.fora = st === "recusada";
  }, () => chamar(EV.p + "sug_mover", { p_id: s.id, p_status: st }));
}
const tirarIndicado = (e, d, cat, id) => gravarSug(e, () => (d.inds = d.inds.filter((i) => !(i.categoria === cat && i.indicado === id))), () => chamar(EV.p + "tirar_indicado", { p_ano: e.ano, p_categoria: cat, p_indicado: id }));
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
