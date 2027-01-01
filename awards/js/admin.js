"use strict";
// Painel do Awards. Toda regra é conferida de novo no banco.
const paraCampo = (d) => { if (!d) return ""; const x = new Date(d); return new Date(x - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
const doCampo = (v) => (v ? new Date(v).toISOString() : null);
const idDe = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
const secao = (titulo, ...f) => el("section", {}, el("h2", {}, titulo), ...f);
const formulario = (fn, botao, ...campos) => {
  const ok = el("button", { class: "bt" }, botao);
  const outro = campos.at(-1)?.matches?.(".bt") ? campos.pop() : null, apaga = outro?.matches(".perigo"); // segundo botão: excluir ou cancelar
  return el("form", { onsubmit: (e) => { e.preventDefault(); tentar(ok, fn); } }, ...campos.filter(Boolean), decisao(ok, apaga ? outro : null, apaga ? null : outro));
};

async function admin(x, y) {
  if (!eu?.admin) { if (eu) zoar(); return naoAchei(); }
  const e = edicoes[0], d = anos[e.ano] || (await carregarAno(e.ano), anos[e.ano]), f = fase(e);
  if (x === "c" && (f === "indicados" || (EV.junto && f === "votacao"))) return editarCategoria(e, d, y);
  const aqui = location.hash;
  const { data: bot } = EV.bot ? await sb.rpc(EV.p + "bot_estado") : {};
  if (location.hash !== aqui) return; // já foi para outra tela enquanto esperava
  const datas = f !== "fechada" && painelDatas(e), votos = f !== "indicados" && participantes(e, d);
  const meio = { fechada: () => votos, indicados: () => painelIndicados(e, d), votacao: () => (EV.junto ? [...painelIndicados(e, d), votos] : votos), encerrada: () => [painelVencedores(e, d), votos] }[f]();
  const cabeca = f === "fechada" ? el("header", {}, el("h1", {}, "Painel")) : painelEdicao(e, f);
  // só aparece o que já tem o que baixar; fica na linha do título, à direita
  const baixaveis = [d.cats.some((c) => d.venc[c.id]) && relResultado(e, d),
    EV.bingo && d.bingo.some((b) => b.posicao != null) && relBingo(e, d)].filter(Boolean);
  if (baixaveis.length) { const h = cabeca.querySelector("h1"), linha = el("div", { class: "linha-titulo" }); h.replaceWith(linha); linha.append(h, relatorios(...baixaveis)); }
  app.replaceChildren(el("div", { class: "admin" },
    cabeca,
    el("div", { class: "colunas" }, el("div", {}, [meio, anteriores(e)].flat()), el("aside", {}, f === "fechada" && novaEdicao(e), f !== "fechada" && painelPasso(e, d, f), datas, EV.renomear && f !== "fechada" && painelNome(e), typeof painelCapas === "function" && painelCapas(e, d), EV.bot && painelBot(bot), f !== "fechada" && painelApagar(e)))));
}
const salvarDatas = (e, m) => chamar(EV.p + "salvar_datas", { p_ano: e.ano, p_indicados_ate: e.indicados_ate, p_votacao_ate: e.votacao_ate, p_aberta: e.votacao_aberta, ...m }).then(() => recarregar(e.ano));

// as outras edições continuam no painel, para baixar o que é delas
function anteriores(atual) {
  const l = edicoes.filter((x) => x.fechada && x.ano !== atual.ano);
  if (!l.length) return false;
  const s = secao("Edições anteriores", el("ul", { class: "linhas-adm anteriores" }, l.map((x) => {
    const d = anos[x.ano];
    if (!d) carregarAno(x.ano).then(() => rota()[0] === "admin" && !ocupado() && render());
    return el("li", {}, el("div", {}, el("b", {}, String(x.ano)), el("span", {}, d ? `${new Set(d.votos.map((v) => v.pessoa)).size} votaram` : "Carregando")),
      d && relatorios(EV.bingo && d.bingo.some((b) => b.posicao != null) && relBingo(x, d), relResultado(x, d)));
  })));
  return s;
}
function novaEdicao(ult) {
  const prox = ult ? ult.ano + 1 : new Date().getFullYear();
  // o ano não é digitado: é sempre o seguinte ao da última edição (o banco também confere)
  const nome = el("input", { maxlength: 60, placeholder: EV.nome + " " + prox });
  const ind = el("input", { type: "datetime-local" }), vot = el("input", { type: "datetime-local" });
  return secao("Abrir nova edição", el("p", {}, (!ult ? "Começa com Melhor Filme e Melhor Ator." : EV.indicacoes ? `Começa com as categorias de ${ult.ano}.` : `Começa com as categorias e os indicados de ${ult.ano}.`) + (EV.junto ? " A votação já começa aberta." : " Você muda o que quiser até fechar os indicados.")),
    formulario(async () => {
      if (!(await perguntar(`Abrir a edição ${prox}?`, "Ela aparece para todo mundo na hora.", "Abrir"))) return;
      await chamar(EV.p + "abrir_edicao", { p_ano: prox, p_nome: nome.value, p_indicados_ate: doCampo(ind.value), p_votacao_ate: doCampo(vot.value) });
      toast("Edição aberta");
      await recarregar(prox);
    }, `Abrir a próxima edição ${prox}`, el("label", {}, "Nome (opcional)", nome), !EV.junto && el("label", {}, "Fechar indicados em (opcional)", ind), el("label", {}, "Fechar votação em (opcional)", vot)));
}

// ao lado, junto dos outros ajustes: o que fazer agora e o botão que muda de etapa
function painelPasso(e, d, f) {
  const salvar = (m) => salvarDatas(e, m);
  const vencido = e.votacao_ate && ms(e.votacao_ate) <= agora();
  const acoes = {
    indicados: [bt("Fechar indicados e abrir a votação", async () => {
      if (await perguntar("Fechar os indicados?", "A votação abre na hora. Para mudar os indicados depois, só apagando os votos.", "Fechar e abrir votação")) await salvar({ p_indicados_ate: new Date(agora() - 2000).toISOString(), p_aberta: true });
    })],
    votacao: [bt("Fechar a votação", async () => {
      if (await perguntar("Fechar a votação?", EV.junto ? "Ninguém mais vota nem sugere. Você pode reabrir depois, sem perder nada." : "Ninguém mais vota. Você pode reabrir depois.", "Fechar")) await salvar({ p_aberta: false });
    })],
    encerrada: [
      bt("Fechar a edição", async () => {
        if (!(await perguntar(`Fechar a edição ${e.ano}?`, "Ela vira histórico: nada dela muda nunca mais." + (EV.feitos ? " Os feitos são entregues agora." : ""), "Fechar de vez"))) return;
        const n = await chamar(EV.p + "fechar_edicao", { p_ano: e.ano });
        toast(EV.feitos ? `Edição fechada, ${n} feitos entregues` : "Edição fechada");
        await recarregar(e.ano);
      }),
      bt("Reabrir votação", async () => {
        const n = Object.keys(d.venc).length;
        if (await perguntar("Reabrir a votação?", "Todo mundo volta a poder votar e trocar o voto." + (n ? ` ${n === 1 ? "1 vencedor já apareceu" : n + " vencedores já apareceram"} para a galera.` : ""), "Reabrir")) await salvar({ p_aberta: true, ...(vencido && { p_votacao_ate: null }) });
      }, "vazio"),
    ],
  }[f];
  const frase = { indicados: "Monte as categorias e os indicados.", votacao: "A votação está aberta.", encerrada: EV.junto ? "Aprove os mais votados de filme e ator, escolha os vencedores e feche a edição." : "Escolha os vencedores e feche a edição." }[f];
  const s = secao("Próximo passo", el("p", {}, frase), ...acoes, f !== "indicados" && !EV.junto && bt("Voltar para os indicados", () => voltarEdicao(e, d, false), "vazio com-seta"));
  s.className = "passo-edicao";
  return s;
}
// alto do painel: o nome e em que etapa a edição está
function painelEdicao(e, f) {
  const etapas = [...(EV.junto ? [] : [["indicados", "Indicados"]]), ["votacao", "Votação"], ["encerrada", "Apuração"]];
  return el("header", {}, el("h1", {}, e.nome),
    el("ol", { class: "etapas", "aria-label": "Etapas da edição" }, etapas.map(([k, n]) => el("li", { "aria-current": k === f && "step" }, n))));
}
// volta para a primeira etapa; o banco guarda uma cópia do que sai
async function voltarEdicao(e, d, zerar) {
  const gente = new Set(d.votos.map((v) => v.pessoa)).size, venc = Object.keys(d.venc).length;
  const conta = (n, um, varios) => n > 0 && `${n} ${n === 1 ? um : varios}`;
  const some = [d.votos.length > 0 && `${conta(d.votos.length, "voto", "votos")} de ${conta(gente, "pessoa", "pessoas")}`, conta(venc, "vencedor", "vencedores"), zerar && conta(d.sugestoes.length, "sugestão", "sugestões")].filter(Boolean);
  if (some.length || zerar) {
    const texto = (some.length ? `Apaga ${some.join(", ").replace(/, ([^,]*)$/, " e $1")}.` : "Não há votos nem sugestões para apagar.") + (EV.indicacoes && !zerar ? " As sugestões continuam." : "") + " As categorias continuam.";
    if (!(await perguntar(zerar ? "Recomeçar do zero?" : "Voltar para os indicados?", texto, zerar ? "Recomeçar" : "Voltar"))) return;
  }
  await chamar(EV.p + "voltar", { p_ano: e.ano, ...(EV.indicacoes && { p_zerar: zerar }) });
  toast("De volta aos indicados");
  await recarregar(e.ano);
}
function painelDatas(e) {
  const ind = el("input", { type: "datetime-local", value: paraCampo(e.indicados_ate) }), vot = el("input", { type: "datetime-local", value: paraCampo(e.votacao_ate) });
  const s = secao("Datas", formulario(async () => {
    // data que já passou muda a etapa na hora
    const f = fase(e), passou = (c) => c.value && new Date(c.value) <= agora();
    if (passou(vot) && f !== "encerrada" && !(await perguntar("Fechar a votação agora?", "Essa data já passou, então ninguém mais vota assim que você salvar.", "Fechar"))) return;
    if (!passou(vot) && !EV.junto && f === "indicados" && passou(ind) && !(await perguntar("Abrir a votação agora?", "Essa data já passou, então os indicados fecham assim que você salvar.", "Abrir votação"))) return;
    await salvarDatas(e, { p_indicados_ate: doCampo(ind.value), p_votacao_ate: doCampo(vot.value) });
    toast("Datas salvas");
  }, "Salvar datas", !EV.junto && el("label", {}, "Fechar indicados em", ind), el("label", {}, "Fechar votação em", vot)));
  s.className = "datas";
  return s;
}
const painelApagar = (e) => secao("Apagar edição", bt("Apagar " + e.ano, async () => {
  if (!(await perguntar(`Apagar a edição ${e.ano}?`, "Some com indicados, categorias e datas dela. Não dá para desfazer.", "Apagar"))) return;
  await chamar(EV.p + "apagar_edicao", { p_ano: e.ano });
  delete anos[e.ano];
  toast("Edição apagada");
  await recarregar(0);
}, "vazio perigo"));

// ---------- indicados ----------
function painelIndicados(e, d) {
  const nome = el("input", { maxlength: 60, required: true, placeholder: "Nome da categoria", "aria-label": "Nome da categoria" });
  const tipo = EV.indicacoes && escolherTipo("bolao");
  const criar = formulario(async () => {
    const id = idDe(nome.value);
    if (d.cats.some((c) => c.id === id)) throw new Error("Já existe uma categoria com esse nome.");
    await chamar(EV.p + "salvar_categoria", { p_ano: e.ano, p_id: id, p_nome: nome.value, p_descricao: "", p_ordem: null, ...(tipo && { p_modo: tipo.value }) });
    await recarregar(e.ano);
    location.hash = "#/admin/c/" + id;
  }, "Criar", ...(tipo ? [nome, tipo] : [nome]));
  criar.className = "em-linha";
  criar.append(criar.lastChild.firstChild);
  criar.querySelector(".decisao").remove();
  const vazias = doBolao(d).filter((c) => !indicados(d, c.id).length).length;
  return [secao("Criar categoria", criar),
    el("section", { class: "longa" }, el("div", { class: "cabeca" }, el("h2", {}, "Categorias"), d.inds.length > 0 && limparBt(e, null, "Limpar todos os indicados", d.inds.length)),
      el("p", {}, `${d.cats.length} categorias` + (vazias ? `, ${vazias} sem indicados.` : ".")),
      el("ul", { class: "cats-adm" }, d.cats.map((c) => {
        const l = indicados(d, c.id);
        return el("li", {}, el("a", { href: "#/admin/c/" + c.id }, el("b", {}, c.nome), el("span", {}, livre(c) ? resumoSug(d, c) : l.length ? `${l.length} ${l.length === 1 ? "indicado" : "indicados"}` : "Sem indicados"), l.length > 0 && el("span", { class: "tiras" }, l.slice(0, 7).map((i) => capa(i)))));
      })))];
}
function limparBt(e, cat, texto, n) {
  return bt(texto, async () => {
    const onde = cat ? cat.nome : `todas as categorias de ${e.ano}`;
    if (!(await perguntar("Limpar os indicados?", `${n === 1 ? "Sai 1 indicado" : `Saem ${n} indicados`} de ${onde}. As categorias e os jogos cadastrados continuam, e você pode colocar de novo pela busca.`, "Limpar"))) return;
    const x = await chamar(EV.p + "limpar_indicados", { p_ano: e.ano, p_categoria: cat?.id ?? null });
    toast(x === 1 ? "1 indicado retirado" : `${x} indicados retirados`);
    await recarregar(e.ano);
  }, "vazio perigo");
}
function editarCategoria(e, d, id) {
  const c = d.cats.find((k) => k.id === id);
  if (!c) return naoAchei();
  const lista = indicados(d, id), usados = new Set(lista.map((i) => i.id));
  const historico = new Set(edicoes.filter((k) => k.fechada).flatMap((k) => (anos[k.ano]?.inds || []).map((i) => i.indicado)));
  const nome = el("input", { maxlength: 60, required: true, value: c.nome }), desc = el("textarea", { maxlength: 300 });
  desc.value = c.descricao;
  const busca = el("input", { type: "search", "aria-label": "Buscar um indicado", placeholder: "Buscar jogo ou pessoa já cadastrada" });
  const achados = el("ul", { class: "linhas-adm achados" });
  const por = (f) => async () => { await chamar(EV.p + "por_indicado", { p_ano: e.ano, p_categoria: id, p_indicado: f.id }); await recarregar(e.ano); };
  busca.addEventListener("input", () => {
    const q = idDe(busca.value);
    achados.replaceChildren(...(q.length < 2 ? [] : Object.values(fichas).filter((f) => !usados.has(f.id) && idDe(f.titulo + " " + f.sub).includes(q)).slice(0, 8).map((f) => el("li", {}, capa(f), el("span", {}, el("b", {}, f.titulo), el("span", {}, f.sub)), bt("Colocar", por(f), "vazio")))));
  });
  const tipo = EV.indicacoes && escolherTipo(c.modo), ordem = EV.indicacoes && el("input", { type: "number", min: 0, max: 9999, value: c.ordem, required: true });
  app.replaceChildren(el("div", { class: "admin" },
    el("header", {}, el("a", { class: "volta com-seta", href: "#/admin" }, "Voltar para o painel"), el("h1", {}, c.nome)),
    el("div", { class: "colunas" }, el("div", {}, [
      livre(c) && secao("Sugestões da galera", el("p", {}, resumoSug(d, c) + ". Aprove, deixe de fora ou arraste na página da categoria."), el("a", { class: "bt", href: "#/votar/" + c.id }, "Ver as sugestões")),
      secao("Colocar indicado", el("div", { class: "em-linha" }, busca, bt("Cadastrar novo", () => fichaNova(e, id))), achados),
      el("section", {}, el("div", { class: "cabeca" }, el("h2", {}, "Indicados"), lista.length > 0 && limparBt(e, c, "Limpar", lista.length)),
        lista.length ? el("ul", { class: "linhas-adm" }, lista.map((i) => el("li", {}, capa(i), el("span", {}, el("b", {}, i.titulo), el("span", {}, i.sub)),
          (i.imagem.startsWith("up/") || !i.imagem) && !historico.has(i.id) && bt("Editar", () => fichaNova(e, id, i), "vazio"),
          bt("Tirar", async () => {
            const n = votosDe(d, id, i.id).length;
            if (n && !(await perguntar(`Tirar ${i.titulo}?`, `${n === 1 ? "1 pessoa votou" : n + " pessoas votaram"} nele e ${n === 1 ? "vai" : "vão"} precisar votar de novo nesta categoria.`, "Tirar"))) return;
            await chamar(EV.p + "tirar_indicado", { p_ano: e.ano, p_categoria: id, p_indicado: i.id }); await recarregar(e.ano); }, "vazio")))) : el("p", {}, "Nenhum ainda. Busque ou cadastre acima."))]),
    el("aside", {}, secao("Nome e descrição", formulario(async () => {
      await chamar(EV.p + "salvar_categoria", { p_ano: e.ano, p_id: id, p_nome: nome.value, p_descricao: desc.value, p_ordem: ordem ? +ordem.value : c.ordem, ...(tipo && { p_modo: tipo.value }) });
      toast("Categoria salva");
      await recarregar(e.ano);
    }, "Salvar", el("label", {}, "Nome", nome), el("label", {}, "Descrição", desc), tipo && el("label", {}, "Tipo", tipo), ordem && el("label", {}, "Posição na lista (menor vem antes)", ordem),
      bt("Apagar", async () => {
        if (!(await perguntar(`Apagar ${c.nome}?`, `Ela sai só da edição ${e.ano}.`, "Apagar"))) return;
        await chamar(EV.p + "apagar_categoria", { p_ano: e.ano, p_id: id });
        location.hash = "#/admin";
        await recarregar(e.ano);
      }, "vazio perigo")))))));
}
// imagem quadrada e leve antes de enviar
async function prepararImagem(arq) {
  const img = await createImageBitmap(arq), lado = Math.min(img.width, img.height), t = Math.min(512, lado);
  const c = Object.assign(document.createElement("canvas"), { width: t, height: t });
  c.getContext("2d").drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, t, t);
  const blob = (await new Promise((r) => c.toBlob(r, "image/webp", 0.85))) || (await new Promise((r) => c.toBlob(r, "image/jpeg", 0.85)));
  return blob;
}
// envia e devolve o caminho que vai para o banco
async function enviarImagem(arq, inicio) {
  const blob = await prepararImagem(arq).catch(() => { throw new Error("Não consegui ler essa imagem."); });
  // conexão que cai no meio: tenta mais uma vez antes de avisar
  for (let vez = 1; ; vez++) {
    const caminho = `${inicio}-${agora()}.${blob.type === "image/webp" ? "webp" : "jpg"}`;
    const { error } = await sb.storage.from(BUCKET).upload(caminho, blob, { contentType: blob.type, cacheControl: "31536000" }).catch((e) => ({ error: e }));
    if (!error) return caminho;
    if (!semRede(error.message)) throw new Error("A imagem não subiu: " + error.message);
    if (vez === 2) throw new Error("A imagem não subiu. Sua rede pode estar bloqueando: tente pelos dados do celular.");
    await new Promise((r) => setTimeout(r, 1200));
  }
}
function fichaNova(e, cat, atual) {
  const j = $("#janela");
  const tit = el("input", { maxlength: 90, required: true, value: atual?.titulo }), sub = el("input", { maxlength: 90, value: atual?.sub });
  const arq = el("input", { type: "file", accept: "image/png,image/jpeg,image/webp", required: !atual });
  j.replaceChildren(el("h2", {}, atual ? "Editar indicado" : "Novo indicado"), formulario(async () => {
    let id = atual?.id || idDe(tit.value) || "indicado";
    if (!atual) for (let n = 2, b = id; fichas[id]; n++) id = b + "-" + n;
    let imagem = atual?.imagem || "";
    if (arq.files[0]) imagem = await enviarImagem(arq.files[0], `up/${id}`);
    await chamar(EV.p + "salvar_ficha", { p_id: id, p_titulo: tit.value, p_sub: sub.value, p_imagem: imagem });
    if (!atual) await chamar(EV.p + "por_indicado", { p_ano: e.ano, p_categoria: cat, p_indicado: id });
    j.close();
    await recarregar(e.ano);
  }, "Salvar", el("label", {}, "Nome", tit), el("label", {}, "Estúdio ou detalhe", sub), el("label", {}, "Imagem", arq), el("button", { type: "button", class: "bt vazio", onclick: () => j.close() }, "Cancelar")));
  j.showModal();
}

// ---------- vencedores, gente e bot ----------
function painelVencedores(e, d) {
  return secao("Vencedores", el("ul", { class: "linhas-adm" }, d.cats.map((c) => {
    const s = el("select", { "aria-label": "Vencedor de " + c.nome }, el("option", { value: "" }, "Escolher"), indicados(d, c.id).map((i) => el("option", { value: i.id, selected: d.venc[c.id] === i.id }, i.titulo + (secreta(d, c) ? "" : ` (${votosDe(d, c.id, i.id).length})`))));
    s.addEventListener("change", async () => {
      const novo = s.value && ficha(s.value).titulo, atual = d.venc[c.id] && ficha(d.venc[c.id]).titulo;
      const certo = await (novo
        ? perguntar(`${novo} vence ${c.nome}?`, "Aparece para todo mundo na hora." + (atual ? ` Entra no lugar de ${atual}.` : ""), "Definir vencedor")
        : perguntar(`Tirar o vencedor de ${c.nome}?`, `${atual} deixa de aparecer como vencedor.`, "Tirar"));
      if (!certo) { s.value = d.venc[c.id] || ""; delete app.dataset.mexido; return; }
      s.disabled = true;
      try {
        await chamar(EV.p + "definir_vencedor", { p_ano: e.ano, p_categoria: c.id, p_indicado: s.value || null });
        if (s.value) d.venc[c.id] = s.value; else delete d.venc[c.id];
        delete app.dataset.mexido; // já está salvo
      } catch (x) { toast(x.message); s.value = d.venc[c.id] || ""; }
      s.disabled = false;
    });
    return el("li", {}, el("b", {}, c.nome), livre(c) && EV.junto ? el("div", { class: "aprovar" }, s, el("a", { href: "#/votar/" + c.id }, "Aprovar os mais votados")) : s);
  })));
}
function participantes(e, d) {
  const votou = {}, bolao = d.cats.filter((c) => !secreta(d, c) && (!EV.junto || livre(c) || indicados(d, c.id).length)), abertas = new Set(bolao.map((c) => c.id)), total = bolao.length;
  for (const v of d.votos) if (abertas.has(v.categoria)) (votou[v.pessoa] ??= new Set()).add(v.categoria);
  if (EV.junto) for (const x of d.escolhas) if (abertas.has(x.categoria)) (votou[x.pessoa] ??= new Set()).add(x.categoria);
  const faltam = (p) => bolao.filter((c) => !votou[p.id].has(c.id));
  // quem está mais perto de terminar primeiro; quem já terminou fica no fim
  const l = pessoas.filter((p) => votou[p.id]).map((p) => [p, faltam(p)]).sort(([, a], [, b]) => !a.length - !b.length || a.length - b.length);
  const fora = pessoas.filter((p) => !votou[p.id]);
  return secao(`Quem votou em ${e.ano}`,
    l.length ? paginar("votou" + EV.p + e.ano, l, ([p, f]) => el("li", {}, foto(p, 64), el("div", {}, el("b", {}, p.nick),
      f.length ? el("details", {}, el("summary", {}, `${f.length === 1 ? "Falta 1 categoria" : `Faltam ${f.length} de ${total}`}`), el("ul", {}, f.map((c) => el("li", {}, c.nome)))) : el("span", {}, "Votou em todas")),
      relatorios(relVotos(e, d, p, "Baixar votos", `Baixa os votos de ${p.nick} em uma imagem JPG`))), el("ul", { class: "linhas-adm quem-votou" })) : el("p", {}, "Ninguém ainda."),
    fora.length > 0 && !e.fechada && el("div", { class: "nao-votou" }, el("h3", {}, `Ainda não votaram (${fora.length})`), paginar("faltam" + EV.p + e.ano, fora, (p) => el("li", {}, foto(p, 64), el("b", {}, p.nick)), el("ul", { class: "linhas-adm" }))));
}
function painelBot(b) {
  const chave = el("button", { type: "button", class: "chave", role: "switch", "aria-checked": String(!!b?.ligado), "aria-label": "Avisos no Discord" }, el("i"));
  chave.addEventListener("click", () => tentar(chave, async () => {
    const quer = chave.getAttribute("aria-checked") !== "true";
    if (quer && b?.webhook && !(await perguntar("Ligar o bot?", "Os avisos passam a ir para o canal do Discord.", "Ligar"))) return;
    await chamar(EV.p + "ligar_bot", { p_ligado: quer });
    chave.setAttribute("aria-checked", String(quer));
    toast(quer ? "Bot ligado" : "Bot desligado");
  }));
  // usado nos avisos "Faltam 3 dias" e "Começou o The Game Awards!"
  const quando = el("input", { type: "datetime-local", value: paraCampo(b?.evento) });
  return secao("Bot do Discord", el("div", { class: "linha-bot" }, chave, el("p", {}, b?.webhook ? "Avisa vencedores, BingEx, prazos e lembretes." : "Sem webhook por enquanto, então não tem como enviar nada.")),
    b?.webhook && formulario(async () => { await chamar(EV.p + "bot_evento", { p_em: doCampo(quando.value) }); toast("Data salva"); }, "Salvar data", el("label", {}, "Começo do TGA (opcional)", quando)));
}
