"use strict";
// Painel do Awards. Toda regra é conferida de novo no banco.
const paraCampo = (d) => { if (!d) return ""; const x = new Date(d); return new Date(x - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
const doCampo = (v) => (v ? new Date(v).toISOString() : null);
const idDe = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
const secao = (titulo, ...f) => el("section", {}, el("h2", {}, titulo), ...f);
const formulario = (fn, botao, ...campos) => {
  const ok = el("button", { class: "bt" }, botao);
  const outro = campos.at(-1)?.matches?.(".bt") && campos.pop(); // segundo botão vai para o outro lado
  return el("form", { onsubmit: (e) => { e.preventDefault(); tentar(ok, fn); } }, ...campos, outro ? el("div", { class: "linha pontas" }, ok, outro) : ok);
};

async function admin(x, y) {
  if (!eu?.admin) return naoAchei();
  const e = edicoes[0], d = anos[e.ano] || (await carregarAno(e.ano), anos[e.ano]), f = fase(e);
  if (x === "c" && f === "indicados") return editarCategoria(e, d, y);
  const { data: bot } = await sb.rpc("aw_bot_estado");
  app.replaceChildren(el("div", { class: "admin" },
    el("div", { class: "barra" }, el("div", { class: "relatorios" }, baixarBt("Resultado", () => baixarResultado(e, d)), baixarBt("Cartela", () => baixarBingo(e, d)))),
    f === "fechada" ? novaEdicao(e) : [painelEdicao(e, d, f), f === "indicados" && painelIndicados(e, d), f === "encerrada" && painelVencedores(e, d)],
    participantes(e, d), painelBot(bot)));
}

function novaEdicao(ult) {
  const ano = el("input", { type: "number", min: ult.ano + 1, max: 2100, value: ult.ano + 1, required: true });
  const nome = el("input", { maxlength: 60, placeholder: "DiEx Awards " + (ult.ano + 1) });
  const ind = el("input", { type: "datetime-local" }), vot = el("input", { type: "datetime-local" });
  return secao("Abrir nova edição", el("p", {}, `Começa com as categorias e os indicados de ${ult.ano}. Você muda o que quiser até fechar os indicados.`),
    formulario(async () => {
      await chamar("aw_abrir_edicao", { p_ano: +ano.value, p_nome: nome.value, p_indicados_ate: doCampo(ind.value), p_votacao_ate: doCampo(vot.value) });
      toast("Edição aberta");
      await recarregar(+ano.value);
    }, "Abrir edição", el("label", {}, "Ano", ano), el("label", {}, "Nome (opcional)", nome), el("label", {}, "Fechar indicados em (opcional)", ind), el("label", {}, "Encerrar votação em (opcional)", vot)));
}

function painelEdicao(e, d, f) {
  const salvar = (m) => chamar("aw_salvar_datas", { p_ano: e.ano, p_indicados_ate: e.indicados_ate, p_votacao_ate: e.votacao_ate, p_aberta: e.votacao_aberta, ...m }).then(() => recarregar(e.ano));
  const ind = el("input", { type: "datetime-local", value: paraCampo(e.indicados_ate) }), vot = el("input", { type: "datetime-local", value: paraCampo(e.votacao_ate) });
  const vencido = e.votacao_ate && ms(e.votacao_ate) <= agora();
  const acoes = {
    indicados: [bt("Fechar indicados e abrir a votação", async () => {
      if (await perguntar("Fechar os indicados?", "A votação abre na hora. Depois do primeiro voto, os indicados não mudam mais.", "Fechar e abrir votação")) await salvar({ p_indicados_ate: new Date(agora() - 2000).toISOString(), p_aberta: true });
    })],
    votacao: [bt("Encerrar votação agora", async () => {
      if (await perguntar("Encerrar a votação?", "Ninguém mais vota. Você pode reabrir depois.", "Encerrar")) await salvar({ p_aberta: false });
    })],
    encerrada: [
      bt("Fechar a edição", async () => {
        if (!(await perguntar(`Fechar a edição ${e.ano}?`, "Ela vira histórico: votos, vencedores e BinGEx não mudam nunca mais. Os feitos são entregues agora.", "Fechar de vez"))) return;
        const n = await chamar("aw_fechar_edicao", { p_ano: e.ano });
        toast(`Edição fechada, ${n} feitos entregues`);
        await recarregar(e.ano);
      }),
      bt("Reabrir votação", () => salvar({ p_aberta: true, ...(vencido && { p_votacao_ate: null }) }), "vazio"),
    ],
  }[f];
  return secao(e.nome, el("p", {}, { indicados: "Etapa atual: escolha dos indicados.", votacao: "Etapa atual: votação aberta.", encerrada: "Etapa atual: apuração. Escolha os vencedores e feche a edição." }[f]),
    el("div", { class: "linha" }, acoes, bt("Apagar edição", async () => {
      if (!(await perguntar(`Apagar a edição ${e.ano}?`, "Some com indicados, BinGEx e datas dela. Só funciona se ninguém além de você votou. Não dá para desfazer.", "Apagar"))) return;
      await chamar("aw_apagar_edicao", { p_ano: e.ano });
      delete anos[e.ano];
      toast("Edição apagada");
      await recarregar(0);
    }, "vazio")),
    formulario(async () => {
      await salvar({ p_indicados_ate: doCampo(ind.value), p_votacao_ate: doCampo(vot.value) });
      toast("Datas salvas");
    }, "Salvar datas", el("label", {}, "Fechar indicados em", ind), el("label", {}, "Encerrar votação em", vot)));
}

// ---------- indicados ----------
function painelIndicados(e, d) {
  const nome = el("input", { maxlength: 60, required: true, placeholder: "Nome da categoria", "aria-label": "Nome da categoria" });
  return secao("Categorias e indicados", el("ul", { class: "linhas-adm" }, d.cats.map((c) => el("li", {}, el("a", { href: "#/admin/c/" + c.id }, el("b", {}, c.nome), el("span", {}, indicados(d, c.id).map((i) => i.titulo).join(", ") || "Sem indicados"))))),
    formulario(async () => {
      const id = idDe(nome.value);
      if (d.cats.some((c) => c.id === id)) throw new Error("Já existe uma categoria com esse nome.");
      await chamar("aw_salvar_categoria", { p_ano: e.ano, p_id: id, p_nome: nome.value, p_descricao: "", p_ordem: null });
      await recarregar(e.ano);
      location.hash = "#/admin/c/" + id;
    }, "Criar categoria", nome));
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
  const por = (f) => async () => { await chamar("aw_por_indicado", { p_ano: e.ano, p_categoria: id, p_indicado: f.id }); await recarregar(e.ano); };
  busca.addEventListener("input", () => {
    const q = idDe(busca.value);
    achados.replaceChildren(...(q.length < 2 ? [] : Object.values(fichas).filter((f) => !usados.has(f.id) && idDe(f.titulo + " " + f.sub).includes(q)).slice(0, 8).map((f) => el("li", {}, capa(f), el("span", {}, el("b", {}, f.titulo), el("span", {}, f.sub)), bt("Colocar", por(f), "vazio")))));
  });
  app.replaceChildren(el("div", { class: "admin" }, el("a", { class: "volta", href: "#/admin" }, "Voltar para o painel"),
    secao(c.nome, el("ul", { class: "linhas-adm" }, lista.map((i) => el("li", {}, capa(i), el("span", {}, el("b", {}, i.titulo), el("span", {}, i.sub)),
      i.imagem.startsWith("up/") && !historico.has(i.id) && bt("Editar", () => fichaNova(e, id, i), "vazio"),
      bt("Tirar", async () => { await chamar("aw_tirar_indicado", { p_ano: e.ano, p_categoria: id, p_indicado: i.id }); await recarregar(e.ano); }, "vazio"))))),
    secao("Colocar indicado", busca, achados, el("div", { class: "linha" }, bt("Cadastrar um novo", () => fichaNova(e, id)))),
    secao("Categoria", formulario(async () => {
      await chamar("aw_salvar_categoria", { p_ano: e.ano, p_id: id, p_nome: nome.value, p_descricao: desc.value, p_ordem: c.ordem });
      toast("Categoria salva");
      await recarregar(e.ano);
    }, "Salvar categoria", el("label", {}, "Nome", nome), el("label", {}, "Descrição", desc),
      bt("Apagar categoria", async () => {
        if (!(await perguntar(`Apagar ${c.nome}?`, `Ela sai só da edição ${e.ano}.`, "Apagar"))) return;
        await chamar("aw_apagar_categoria", { p_ano: e.ano, p_id: id });
        location.hash = "#/admin";
        await recarregar(e.ano);
      }, "vazio")))));
}
// imagem quadrada e leve antes de enviar
async function prepararImagem(arq) {
  const img = await createImageBitmap(arq), lado = Math.min(img.width, img.height), t = Math.min(512, lado);
  const c = Object.assign(document.createElement("canvas"), { width: t, height: t });
  c.getContext("2d").drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, t, t);
  const blob = (await new Promise((r) => c.toBlob(r, "image/webp", 0.85))) || (await new Promise((r) => c.toBlob(r, "image/jpeg", 0.85)));
  return blob;
}
function fichaNova(e, cat, atual) {
  const j = $("#janela");
  const tit = el("input", { maxlength: 90, required: true, value: atual?.titulo }), sub = el("input", { maxlength: 90, value: atual?.sub });
  const arq = el("input", { type: "file", accept: "image/png,image/jpeg,image/webp", required: !atual });
  j.replaceChildren(el("h2", {}, atual ? "Editar indicado" : "Novo indicado"), formulario(async () => {
    let id = atual?.id || idDe(tit.value) || "indicado";
    if (!atual) for (let n = 2, b = id; fichas[id]; n++) id = b + "-" + n;
    let imagem = atual?.imagem || "";
    if (arq.files[0]) {
      const blob = await prepararImagem(arq.files[0]).catch(() => { throw new Error("Não consegui ler essa imagem."); });
      imagem = `up/${id}-${agora()}.${blob.type === "image/webp" ? "webp" : "jpg"}`;
      const { error } = await sb.storage.from(BUCKET).upload(imagem, blob, { contentType: blob.type, cacheControl: "31536000" });
      if (error) throw new Error("A imagem não subiu: " + error.message);
    }
    await chamar("aw_salvar_ficha", { p_id: id, p_titulo: tit.value, p_sub: sub.value, p_imagem: imagem });
    if (!atual) await chamar("aw_por_indicado", { p_ano: e.ano, p_categoria: cat, p_indicado: id });
    j.close();
    await recarregar(e.ano);
  }, "Salvar", el("label", {}, "Nome", tit), el("label", {}, "Estúdio ou detalhe", sub), el("label", {}, "Imagem (fica quadrada)", arq)), el("button", { class: "bt vazio", onclick: () => j.close() }, "Cancelar"));
  j.showModal();
}

// ---------- vencedores, gente e bot ----------
function painelVencedores(e, d) {
  return secao("Vencedores", el("ul", { class: "linhas-adm" }, d.cats.map((c) => {
    const s = el("select", { "aria-label": "Vencedor de " + c.nome }, el("option", { value: "" }, "Escolher"), indicados(d, c.id).map((i) => el("option", { value: i.id, selected: d.venc[c.id] === i.id }, `${i.titulo} (${votosDe(d, c.id, i.id).length})`)));
    s.addEventListener("change", async () => {
      s.disabled = true;
      try {
        await chamar("aw_definir_vencedor", { p_ano: e.ano, p_categoria: c.id, p_indicado: s.value || null });
        if (s.value) d.venc[c.id] = s.value; else delete d.venc[c.id];
      } catch (x) { toast(x.message); s.value = d.venc[c.id] || ""; }
      s.disabled = false;
    });
    return el("li", {}, el("b", {}, c.nome), s);
  })));
}
function participantes(e, d) {
  const n = {};
  for (const v of d.votos) n[v.pessoa] = (n[v.pessoa] || 0) + 1;
  const l = pessoas.filter((p) => n[p.id]).sort((a, b) => n[b.id] - n[a.id]);
  return secao(`Quem votou em ${e.ano}`, l.length ? el("ul", { class: "linhas-adm" }, l.map((p) => el("li", {}, foto(p, 64), el("b", {}, p.nick), el("span", {}, n[p.id] === d.cats.length ? "Todas" : `Faltam ${d.cats.length - n[p.id]}`), bt("Baixar", () => baixarVotos(e, d, p), "vazio")))) : el("p", {}, "Ninguém ainda."));
}
function painelBot(b) {
  const chave = el("button", { type: "button", class: "chave", role: "switch", "aria-checked": String(!!b?.ligado), "aria-label": "Avisos no Discord" }, el("i"));
  chave.addEventListener("click", () => tentar(chave, async () => {
    const quer = chave.getAttribute("aria-checked") !== "true";
    await chamar("aw_ligar_bot", { p_ligado: quer });
    chave.setAttribute("aria-checked", String(quer));
    toast(quer ? "Bot ligado" : "Bot desligado");
  }));
  return secao("Bot do Discord", el("div", { class: "linha-bot" }, chave, el("p", {}, b?.webhook ? "Avisa vencedores, BinGEx e edição nova." : "Sem webhook por enquanto, então não tem como enviar nada.")));
}
