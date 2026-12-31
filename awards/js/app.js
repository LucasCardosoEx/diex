"use strict";
// Awards: indicados, votação, resultados e BingEx, separados por edição.
let edicoes = []; // mais nova primeiro
let pessoas = [];
let fichas = {};
const anos = {}; // ano -> { cats, inds, venc, votos, bingo, ocultas }
// Este código serve a mais de um evento: cada página pode definir window.EVENTO antes (veja rezz-academy/js/evento.js)
const EV = { p: "aw_", nome: "DiEx Awards", curto: "Awards", balde: "aw-imagens", sigla: "DiEx Awards", baixarVenc: "Baixar resultados do TGA", bingo: true, bot: true, feitos: true, ...window.EVENTO };
const BUCKET = EV.balde;
// categoria em que a galera sugere os indicados: tem voto, mas não conta nos acertos do bolão
const livre = (c) => c.modo === "indicacao";
// nela os votos são secretos: o banco só entrega os da própria pessoa, menos para o dono do evento
const secreta = (d, c) => livre(c) && !d.veVotos;
const f0 = (e) => fase(e) === "indicados";
const doBolao = (d) => d.cats.filter((c) => !livre(c));

// ---------- dados ----------
const agora = () => Date.now();
const ms = (d) => (d ? new Date(d).getTime() : null);
// mesma conta da função aw_fase do banco (é ele quem decide de verdade)
function fase(e) {
  if (e.fechada) return "fechada";
  if (!EV.junto && (!e.indicados_ate || agora() < ms(e.indicados_ate))) return "indicados";
  return e.votacao_aberta && (!e.votacao_ate || agora() < ms(e.votacao_ate)) ? "votacao" : "encerrada";
}
const edicao = (ano) => edicoes.find((e) => e.ano === ano);
const pessoa = (id) => pessoas.find((p) => p.id === id);
const saiu = (e) => ["encerrada", "fechada"].includes(fase(e));

async function todas(montar) {
  // o Supabase devolve no máximo 1000 linhas por vez
  const linhas = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await montar().range(i, i + 999);
    if (error) throw error;
    linhas.push(...data);
    if (data.length < 1000) return linhas;
  }
}
// "so" diz o que mudou: busca só essa parte e aproveita o resto que já está na página
async function baixarAno(ano, so) {
  const d = anos[ano];
  const de = (t, c, o) => () => sb.from(t).select(c).eq("ano", ano).order(o);
  const pega = (parte, chave, buscar) => (so && d && !so.has(parte) ? d[chave] : buscar());
  const ind = EV.indicacoes, visao = (v) => v.data || {};
  const [cats, inds, venc, votos, bingo, ocultas, sugestoes, apoios, escolhas, v] = await Promise.all([
    pega("cats", "cats", () => todas(de(EV.p + "categorias", "*", "ordem"))),
    pega("inds", "inds", () => todas(() => de(EV.p + "indicados", "categoria,indicado", "categoria")().order("indicado"))),
    pega("venc", "venc", () => todas(de(EV.p + "vencedores", "categoria,indicado", "categoria")).then((l) => Object.fromEntries(l.map((x) => [x.categoria, x.indicado])))),
    pega("votos", "votos", () => todas(() => de(EV.p + "votos", "pessoa,categoria,indicado", "pessoa")().order("categoria"))),
    EV.bingo ? pega("bingo", "bingo", () => todas(de(EV.p + "bingo", "*", "id"))) : [],
    EV.bingo ? pega("bingo", "ocultas", () => sb.rpc(EV.p + "bingo_ocultas", { p_ano: ano }).then((r) => r.data || [])) : [],
    ind ? pega("sug", "sugestoes", () => todas(de(EV.p + "sugestoes", "id,ano,categoria,chave,titulo,fora,imagem", "id")).catch(() => [])) : [],
    ind ? pega("sug", "apoios", () => todas(() => de(EV.p + "apoios", "sugestao,pessoa", "sugestao")().order("pessoa")).catch(() => [])) : [],
    ind && eu ? pega("sug", "escolhas", () => todas(() => de(EV.p + "escolhas", "categoria,pessoa,sugestao", "categoria")().order("pessoa")).catch(() => [])) : [],
    ind ? pega("sug", "visao", () => sb.rpc(EV.p + "visao", { p_ano: ano }).then(visao)) : {},
  ]);
  return { cats, inds, venc, votos, bingo, ocultas, sugestoes, apoios, escolhas, visao: v, veVotos: !!v.ve, autores: v.autores || {} };
}
// guarda o que chegou nos mesmos objetos, porque os botões da tela apontam para eles
function guardarAno(ano, n) {
  const visiveis = new Set(pessoas.map((p) => p.id));
  if (eu) visiveis.add(eu.id);
  n.votos = n.votos.filter((v) => visiveis.has(v.pessoa));
  const d = anos[ano];
  if (!d) return void (anos[ano] = n);
  const antes = new Map(d.bingo.map((b) => [b.id, b]));
  n.bingo = n.bingo.map((b) => (antes.has(b.id) ? Object.assign(antes.get(b.id), b) : b));
  Object.assign(d, n);
}
const carregarAno = async (ano) => guardarAno(ano, await baixarAno(ano));
const baixarBase = () => Promise.all([
  todas(() => sb.from(EV.p + "edicoes").select("*").order("ano", { ascending: false })),
  todas(() => sb.from("dx_pessoas").select("id,slug,nick,avatar").order("nick")),
  todas(() => sb.from(EV.p + "fichas").select("*").order("titulo")),
]);
function guardarBase([e, p, f]) {
  edicoes = e;
  pessoas = p;
  fichas = Object.fromEntries(f.map((x) => [x.id, x]));
}
const carregarBase = async () => guardarBase(await baixarBase());

// O que a pessoa faz aparece na hora e vai para o banco em fila.
// "mexeu" conta essas mudanças: resposta que saiu do banco antes delas é velha e não vale mais.
let fila = Promise.resolve(), naFila = 0, mexeu = 0;
function enviar(fn, aoFalhar) {
  mexeu++;
  naFila++;
  return (fila = fila.then(fn).catch((x) => { toast(x.message); aoFalhar?.(); }).finally(() => { naFila--; mexeu++; }));
}
async function recarregar(ano = anoDaTela()) {
  let base, novo, m;
  do {
    await fila;
    m = mexeu;
    [base, novo] = await Promise.all([baixarBase(), ano ? baixarAno(ano) : null]);
  } while (m !== mexeu);
  guardarBase(base);
  if (novo && edicao(ano)) guardarAno(ano, novo);
  return render();
}
const ficha = (id) => fichas[id] || { id, titulo: id, sub: "", imagem: "" };
const urlImg = (f) => (!f.imagem ? "" : f.imagem.startsWith("up/") ? `${SUPA_URL}/storage/v1/object/public/${BUCKET}/${f.imagem}` : RAIZ + "img/awards/" + f.imagem);
function capa(f, extra = {}) {
  const u = urlImg(f);
  if (!u) return el("span", { class: "semcapa", "aria-hidden": "true" }, f.titulo.slice(0, 2));
  return el("img", { src: u, alt: "", loading: "lazy", ...extra });
}
const indicados = (d, cat) => d.inds.filter((i) => i.categoria === cat).map((i) => ficha(i.indicado)).sort((a, b) => a.titulo.localeCompare(b.titulo, "pt"));
const votosDe = (d, cat, ind) => d.votos.filter((v) => v.categoria === cat && (!ind || v.indicado === ind));
const meuVoto = (d, cat) => eu && d.votos.find((v) => v.categoria === cat && v.pessoa === eu.id)?.indicado;
function acertos(d) {
  const r = {};
  const conta = new Set(doBolao(d).map((c) => c.id));
  for (const v of d.votos) if (conta.has(v.categoria)) r[v.pessoa] = (r[v.pessoa] || 0) + (d.venc[v.categoria] === v.indicado);
  return Object.entries(r).map(([id, n]) => ({ p: pessoa(id), n })).filter((x) => x.p).sort((a, b) => b.n - a.n || a.p.nick.localeCompare(b.p.nick));
}

// ---------- pecinhas ----------
const dataCurta = (d) => new Date(d).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", " às");
function falta(d) {
  const s = Math.max(0, ms(d) - agora()) / 1000;
  const dias = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return dias > 1 ? `${dias} dias` : dias === 1 ? `1 dia e ${h} h` : h ? `${h} h e ${m} min` : `${Math.max(1, m)} min`;
}
const bt = (texto, fn, classe = "") => {
  const b = el("button", { type: "button", class: ("bt " + classe).trim() }, texto);
  b.addEventListener("click", () => tentar(b, () => fn(b)));
  return b;
};
function perguntar(titulo, texto, ok) {
  const j = $("#janela");
  return new Promise((r) => {
    const fim = (v) => { j.onclose = null; j.close(); r(v); };
    j.onclose = () => r(false);
    j.replaceChildren(el("h2", {}, titulo), el("p", {}, texto), decisao(
      el("button", { class: "bt", onclick: () => fim(true) }, ok), null, el("button", { class: "bt vazio", onclick: () => fim(false) }, "Cancelar")));
    j.showModal();
  });
}
function rostos(ids, max = 9) {
  const g = ids.map(pessoa).filter(Boolean);
  return el("span", { class: "rostos" }, g.slice(0, max).map((p) => { const f = foto(p, 64); f.alt = p.nick; f.title = p.nick; return f; }), g.length > max && el("small", {}, "+" + (g.length - max)));
}
function trocaAno(ano, base, lista) {
  if (lista.length < 2) return null;
  return el("nav", { class: "anos", "aria-label": "Edições" }, lista.map((e) => el("a", { href: `#/${base}/${e.ano}`, "aria-current": e.ano === ano && "page" }, String(e.ano))));
}

// ---------- votação ----------
function inicio(e, d) {
  const f = fase(e);
  if (saiu(e)) return encerrada(e, d);
  // enquanto monta os indicados, as categorias de sugestão têm um bloco só delas
  const livres = f === "indicados" || EV.junto ? d.cats.filter(livre) : [], bolao = livres.length ? doBolao(d) : d.cats;
  // tudo junto: a estrela de vencedor também conta, e categoria ainda sem indicado não segura ninguém
  const contam = EV.junto ? [...livres, ...bolao.filter((c) => indicados(d, c.id).length)] : bolao, total = contam.length;
  const votei = (c) => !!(livre(c) && EV.junto ? minhaEscolha(d, c.id) : meuVoto(d, c.id));
  const feitos = eu ? contam.filter(votei).length : 0;
  const prox = contam.find((c) => !votei(c)) || contam[0];
  const frase = {
    indicados: e.indicados_ate ? `Os indicados fecham em ${falta(e.indicados_ate)}. Depois a votação abre.` : "Os indicados ainda estão sendo escolhidos.",
    votacao: e.votacao_ate ? `A votação fecha em ${falta(e.votacao_ate)}.` : "Votação aberta.",
  }[f];
  const palco = abertura(e, frase, f === "votacao" && total > 0 ? [feitos === 0 ? "Começar a votar" : feitos < total ? "Continuar votando" : "Rever meus votos", "#/votar/" + prox.id]
    : livres.length ? ["Sugerir indicados", "#/votar/" + livres[0].id] : null, f === "votacao" && eu && total > 0 && medidor(feitos, total));
  app.replaceChildren(...palco, el("div", { class: "edicao" },
    trocaAno(e.ano, "votacao", edicoes),
    palco.length > 0 && feitos > 0 && frase1("", relVotos(e, d, eu, "Baixar meus votos")),
    !palco.length && el("header", { class: "abre" }, el("h1", {}, f === "indicados" && !EV.indicacoes ? "Indicados " + e.ano : e.nome), frase1(frase, feitos > 0 && relVotos(e, d, eu, "Baixar meus votos")),
      f === "votacao" && total > 0 && (eu
        ? el("div", { class: "andamento" }, medidor(feitos, total), el("a", { class: "bt", href: "#/votar/" + prox.id }, feitos === 0 ? "Começar a votar" : feitos < total ? "Continuar votando" : "Rever meus votos"))
        : el("button", { class: "bt", onclick: entrar }, "Entrar com Discord para votar"))),
    livres.length > 0 && blocoSugerir(d, livres),
    livres.length > 0 && el("h2", { class: "titulo-bloco" }, "Bolão"),
    livres.length > 0 && !bolao.length && el("p", { class: "aviso" }, "As categorias do bolão chegam em breve."),
    el("ul", { class: "cats" }, bolao.map((c) => {
      const meu = meuVoto(d, c.id), inds = indicados(d, c.id);
      return quadro("#/votar/" + c.id, meu ? capa(ficha(meu)) : mosaico(inds), c.nome, el("span", {}, meu ? "Seu voto: " + ficha(meu).titulo : inds.length + " indicados"), meu && "votada");
    }))));
}
// evento com entrada própria (window.ABERTURA): ela entra no lugar do título, só na edição atual
const abertura = (e, frase, botao, extra) => (window.ABERTURA && e === edicoes[0] ? [ABERTURA(e, frase, !eu ? el("button", { class: "bt", onclick: entrar }, "Entrar com Discord") : botao && el("a", { class: "bt", href: botao[1] }, botao[0]), extra)] : []);
// troféu do evento: só aparece em quem já venceu
const trofeu = (grande) => EV.trofeu && el("img", { class: "trofeu", src: RAIZ + (grande ? EV.trofeu : EV.trofeuPequeno || EV.trofeu), alt: "" });
// embaixo do título: a frase à esquerda e, à direita, o que vale para a página inteira (baixar)
const frase1 = (texto, ...botoes) => { const b = botoes.flat().filter(Boolean); return el("div", { class: "linha-frase" }, texto && el("p", {}, texto), b.length > 0 && relatorios(...b)); };
const relatorios = (...botoes) => el("div", { class: "relatorios" }, botoes.flat().filter(Boolean));
// o que vem em cada download, no tooltip
const DICA_BAIXAR = {
  "Baixar meus votos": "Baixa os seus votos em uma imagem JPG",
  "Baixar quem mais acertou": "Baixa o ranking de acertos em uma imagem JPG",
  "Baixar cartela": "Baixa a cartela do BingEx em uma imagem JPG",
  [EV.baixarVenc]: "Baixa os vencedores de todas as categorias em uma imagem JPG",
};
const baixarBt = (texto, fn, dica = DICA_BAIXAR[texto]) => { const b = bt(texto, fn, "vazio"); if (dica) b.dataset.dica = dica; b.prepend(desenho("M12 4v11M7 11l5 5 5-5M5 20h14")); return b; };
// só para o admin, e só no evento que tem bot
const postarBt = (texto, tipo, oque, e, gerar, p) => {
  if (!EV.bot || !eu?.admin) return false;
  const b = bt(texto, () => postar(e, tipo, oque, gerar, p), "discord");
  b.dataset.dica = "Posta no Discord em forma de relatório JPG";
  return b;
};
// cada relatório: postar (admin) e baixar
const relResultado = (e, d) => [postarBt("Postar resultados do TGA", "resultados", "os resultados do TGA", e, (f) => baixarResultado(e, d, f)), baixarBt(EV.baixarVenc, () => baixarResultado(e, d))];
const relAcertos = (e, d) => [postarBt("Postar quem mais acertou", "acertos", "quem mais acertou", e, (f) => baixarAcertos(e, d, f)), baixarBt("Baixar quem mais acertou", () => baixarAcertos(e, d))];
const relBingo = (e, d) => [postarBt("Postar cartela", "bingex", "a cartela do BingEx", e, (f) => baixarBingo(e, d, f)), baixarBt("Baixar cartela", () => baixarBingo(e, d))];
const relVotos = (e, d, p, texto, dica) => [postarBt(texto.replace("Baixar", "Postar"), "votos", p === eu ? "os seus votos" : "os votos de " + p.nick, e, (f) => baixarVotos(e, d, p, f), p), baixarBt(texto, () => baixarVotos(e, d, p), dica)];
function quadro(href, arte, nome, linhas, classe = "") {
  return el("li", {}, el("a", { class: ("cat " + classe).trim(), href }, el("span", { class: "arte" }, arte), el("span", { class: "legenda" }, el("b", {}, nome), linhas)));
}
// todas as capas dos indicados, sem deixar buraco na última fileira
function mosaico(inds) {
  const n = inds.length, solto = n % 3, meias = solto === 2 ? 2 : solto === 1 && n > 1 ? 4 : 0;
  return el("span", { class: "leque" }, inds.map((i, k) => { const c = capa(i); c.classList.add(n === 1 ? "cheia" : k >= n - meias ? "meia" : "terco"); return c; }));
}
// votação encerrada: em cada quadro, o vencedor e o voto da pessoa
function encerrada(e, d) {
  const bolao = doBolao(d), votou = eu && d.cats.some((c) => meuVoto(d, c.id));
  const certos = bolao.filter((c) => d.venc[c.id] && meuVoto(d, c.id) === d.venc[c.id]).length;
  const linha = (rotulo, id, vazio, cor) => el("span", { class: "voto " + cor }, el("i", {}, rotulo), el("span", {}, id ? ficha(id).titulo : vazio));
  const frase = votou ? `Você acertou ${certos} de ${bolao.length}.` : eu ? "Você não votou nesta edição." : "Entre para ver os seus votos ao lado dos vencedores.";
  const palco = abertura(e, frase, ["Ver os resultados", "#/resultados"]);
  app.replaceChildren(...palco, el("div", { class: "edicao" },
    trocaAno(e.ano, "votacao", edicoes),
    palco.length > 0 && votou && frase1("", relVotos(e, d, eu, "Baixar meus votos")),
    !palco.length && el("header", { class: "abre" }, el("h1", {}, "Votação " + e.ano),
      frase1(frase, votou && relVotos(e, d, eu, "Baixar meus votos")),
      !eu && el("button", { class: "bt", onclick: entrar }, "Entrar com Discord")),
    el("ul", { class: "cats" }, d.cats.map((c) => {
      const v = d.venc[c.id], m = meuVoto(d, c.id), cor = !m || !v || livre(c) ? "nada" : m === v ? "acertou" : "errou";
      return quadro(`#/ver/${e.ano}/${c.id}`, v ? [capa(ficha(v)), trofeu()] : mosaico(indicados(d, c.id)), c.nome,
        [linha("Vencedor", v, "Ainda não saiu", v ? "acertou" : "nada"), eu && linha(cor === "errou" ? "Seu voto (errou)" : cor === "acertou" ? "Seu voto (acertou)" : "Seu voto", m, "Não votou", cor)], eu && !livre(c) ? "q-" + cor : "");
    }))));
}
function medidor(n, t) {
  const m = el("div", { class: "medidor", role: "img", "aria-label": `${n} de ${t} categorias votadas` }, el("i"), el("b", {}, `${n} de ${t}`));
  m.style.setProperty("--w", (t ? (n / t) * 100 : 0) + "%");
  return m;
}
// o nome da categoria com as setas para a anterior e a próxima
function nomeComSetas(e, d, c) {
  const i = d.cats.indexOf(c), n = d.cats.length, base = e === edicoes[0] ? "#/votar/" : `#/ver/${e.ano}/`;
  const seta = (k, nome, desenhoSeta) => { const v = d.cats[(i + k + n) % n]; return el("a", { class: "passo", href: base + v.id, "aria-label": `${nome}: ${v.nome}` }, el("i", {}, desenho(desenhoSeta)), el("span", {}, v.nome)); };
  return el("div", { class: "cat-nome" }, n > 1 ? seta(-1, "Anterior", "M15 4l-8 8 8 8") : el("span"), el("h1", {}, c.nome), n > 1 && seta(1, "Próxima", "M9 4l8 8-8 8"));
}
function categoria(e, d, id) {
  const i = d.cats.findIndex((c) => c.id === id);
  if (i < 0) return naoAchei();
  if (livre(d.cats[i]) && (f0(e) || (EV.junto && (fase(e) === "votacao" || (fase(e) === "encerrada" && eu?.admin))))) return telaSugerir(e, d, d.cats[i]);
  const c = d.cats[i], f = fase(e), venc = d.venc[id], meu = meuVoto(d, id);
  let lista = indicados(d, id);
  if (saiu(e)) lista = lista.sort((a, b) => (b.id === venc) - (a.id === venc) || votosDe(d, id, b.id).length - votosDe(d, id, a.id).length);
  const card = (n) => {
    const quem = secreta(d, c) ? [] : votosDe(d, id, n.id).map((v) => v.pessoa);
    const dentro = [capa(n, { loading: "eager" }), el("span", { class: "pe" }, el("b", {}, n.titulo), n.sub && el("span", {}, n.sub), n.id === venc && trofeu(), n.id === venc && el("em", {}, "Vencedor"), n.id === meu && el("em", { class: !venc ? "meu" : n.id === venc ? "certo" : "errado" }, "Seu voto"), quem.length > 0 && rostos(quem))];
    const classe = "indicado" + (n.id === venc ? " venceu" : "") + (n.id === meu ? " escolhido" + (venc && n.id !== venc ? " errado" : "") : "");
    if (f !== "votacao") return el("li", {}, el("div", { class: classe }, dentro));
    return el("li", {}, el("button", { class: classe, "aria-pressed": String(n.id === meu), onclick: () => (eu ? votar(e, d, id, n.id === meu ? null : n.id) : entrar()) }, dentro));
  };
  app.replaceChildren(el("div", { class: "edicao" },
    el("header", { class: "abre cat-topo" }, el("a", { class: "volta com-seta", href: e === edicoes[0] ? "#/" : "#/votacao/" + e.ano }, "Todas as categorias"),
      nomeComSetas(e, d, c), livre(c) ? f === "votacao" && el("p", {}, "Estes são os indicados. Agora vote em quem deve vencer.") : c.descricao && el("p", {}, c.descricao)),
    lista.length ? el("ul", { class: "indicados" }, lista.map(card)) : el("p", { class: "aviso" }, saiu(e) ? "Ainda não saiu." : "Os indicados ainda não foram colocados.")));
}
async function votar(e, d, cat, ind) {
  d.votos = d.votos.filter((v) => !(v.categoria === cat && v.pessoa === eu.id));
  if (ind) d.votos.push({ pessoa: eu.id, categoria: cat, indicado: ind });
  let falhou = false;
  const envio = enviar(() => chamar(EV.p + "votar", { p_ano: e.ano, p_categoria: cat, p_indicado: ind }), () => { falhou = true; recarregar(e.ano); });
  render();
  await envio;
  if (!falhou && ind && d.cats.every((c) => meuVoto(d, c.id))) toast("Você votou em todas as categorias");
}

// ---------- resultados ----------
function resultados(e, d) {
  const saindo = d.cats.some((c) => d.venc[c.id]), prim = d.cats[0], goty = prim && d.venc[prim.id] && ficha(d.venc[prim.id]);
  const resto = goty ? d.cats.slice(1) : d.cats;
  const rank = acertos(d), max = Math.max(1, doBolao(d).length);
  app.replaceChildren(el("article", { class: "edicao" },
    trocaAno(e.ano, "resultados", edicoes),
    goty ? el("div", { class: "goty" }, el("div", {}, el("p", {}, `${prim.nome} ${e.ano}`), el("h1", {}, goty.titulo)), goty.imagem || EV.trofeu ? el("div", { class: "goty-arte" }, goty.imagem && capa(goty, { loading: "eager" }), trofeu(true)) : null)
      : el("header", { class: "abre" }, el("h1", {}, "Resultados " + e.ano), frase1(saindo ? "Os vencedores estão saindo." : "Ainda não saiu. Os vencedores aparecem aqui depois que a votação encerrar.")),
    saindo && rank.length > 0 && el("section", { class: "bloco" }, el("div", { class: "linha-titulo" }, el("h2", {}, "Quem mais acertou"), relatorios(relAcertos(e, d))), paginar("placar" + EV.p + e.ano, rank, ({ p, n }) => {
      const barra = el("i", {}, String(n));
      barra.style.setProperty("--w", (n / max) * 100 + "%");
      return el("li", {}, foto(p, 80), el("a", { href: RAIZ + "#/p/" + p.slug }, p.nick), barra);
    }, el("ol", { class: "placar" }))),
    resto.length > 0 && el("section", { class: "bloco" }, saindo && el("div", { class: "linha-titulo" }, el("h2", {}, "Vencedores"), relatorios(relResultado(e, d))), el("ul", { class: "cats" }, resto.map((c) => {
      const v = d.venc[c.id] && ficha(d.venc[c.id]);
      return quadro(`#/ver/${e.ano}/${c.id}`, v ? [capa(v), trofeu()] : mosaico(indicados(d, c.id)), c.nome, el("span", { class: v ? null : "falta" }, v ? v.titulo : "Ainda não saiu"), v ? "" : "sem-venc");
    })))));
}

// ---------- BingEx ----------
const LINHAS = [0, 1, 2, 3, 4].flatMap((i) => [[0, 1, 2, 3, 4].map((j) => i * 5 + j), [0, 1, 2, 3, 4].map((j) => j * 5 + i)]).concat([[0, 6, 12, 18, 24], [4, 8, 12, 16, 20]]);
function linhasFeitas(d) {
  const m = new Set(d.bingo.filter((b) => b.marcada).map((b) => b.posicao));
  return LINHAS.filter((l) => l.every((x) => m.has(x)));
}
const IC = { tirar: "M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3", ok: "M5 13l4 4L19 7", nao: "M6 6l12 12M18 6L6 18", olho: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" };
IC.fechado = IC.olho + "M4 20L20 4";
const icone = (classe, nome, dentro, fn) => el("button", { type: "button", class: "ic " + classe, title: nome, "aria-label": nome, onclick: fn }, dentro);
const olhoBt = (b) => icone("olho" + (b.oculta ? " fechado" : ""), b.oculta ? "Mostrar para todos" : "Esconder de todos", desenho(b.oculta ? IC.fechado : IC.olho), () => mudarBingo(b, { oculta: !b.oculta }));
let controles = false; // no toque não existe "passar o mouse": um botão mostra os controles
// só troca na tela o que mudou: nada pisca, o mouse não perde os controles e o texto digitado fica
function bingex(e, d) {
  const novo = telaBingo(e, d), velho = app.firstElementChild;
  if (velho?.dataset.tela !== novo.dataset.tela) return app.replaceChildren(novo);
  const igual = (a, b) => a.outerHTML === b.outerHTML;
  for (const s of [".linha-frase", ".dica", "[data-st=pendente]", "[data-st=recusada]"]) {
    const a = velho.querySelector(s), b = novo.querySelector(s);
    if (a && b && !igual(a, b)) a.replaceWith(b);
  }
  const casas = [...novo.querySelectorAll("[data-casa]")];
  velho.querySelectorAll("[data-casa]").forEach((a, i) => {
    const b = casas[i];
    if (igual(a, b)) return;
    if (!a.dataset.id || a.dataset.id !== b.dataset.id) return a.replaceWith(b);
    for (const q of [".casa", ".olho"]) {
      const x = a.querySelector(q), y = b.querySelector(q);
      if (!x || igual(x, y)) continue;
      for (const { name, value } of y.attributes) x.setAttribute(name, value);
      x.replaceChildren(...y.childNodes);
    }
  });
}
function telaBingo(e, d) {
  const f = fase(e), adm = eu?.admin && f !== "fechada";
  const feitas = linhasFeitas(d), acesas = new Set(feitas.flat());
  const casas = Array.from({ length: 25 }, (_, i) => {
    const b = d.bingo.find((x) => x.posicao === i), autor = b && pessoa(b.autor);
    const oculta = !b && d.ocultas.some((o) => o.posicao === i);
    const cl = "casa" + (b?.marcada ? " marcada" : "") + (acesas.has(i) ? " linha-feita" : "") + (b?.oculta ? " escondida" : "") + (b || oculta ? "" : " livre") + (oculta ? " misterio" : "") + (b?.texto.length > 32 ? " longa-txt" : "");
    const dentro = b ? [el("b", {}, b.texto), autor && rostos([b.autor]), b.contador > 0 && el("small", { title: `Aconteceu ${b.contador} ${b.contador === 1 ? "vez" : "vezes"}` }, "×" + b.contador)] : oculta ? "?" : "";
    if (!adm || !b) return el("li", { "data-casa": i }, el("div", { class: cl, title: autor ? "Sugerido por " + autor.nick : null }, dentro));
    const no = el("button", { type: "button", class: cl, "aria-pressed": String(b.marcada), title: b.marcada ? "Dois cliques para desmarcar" : "Dois cliques quando acontecer" }, dentro);
    let antes = 0;
    no.addEventListener("click", (ev) => {
      if (ev.detail && ev.timeStamp - antes > 400) return (antes = ev.timeStamp); // teclado marca direto
      antes = 0;
      mudarBingo(b, { marcada: !b.marcada });
    });
    pegarBingo(e, d, b, no, no);
    return el("li", { "data-casa": i, "data-id": b.id }, no,
      icone("tirar", "Tirar da cartela (volta para esperando aprovação)", desenho(IC.tirar), () => moverBingo(e, d, b, "pendente", null)), olhoBt(b),
      icone("menos", "Contador −1", "−1", () => b.contador > 0 && mudarBingo(b, { contador: b.contador - 1 })),
      icone("mais", "Contador +1", "+1", () => mudarBingo(b, { contador: b.contador + 1 })));
  });
  const grupo = (titulo, st, vazio) => {
    const l = d.bingo.filter((b) => b.status === st);
    return el("section", { "data-st": st, hidden: !l.length && !adm }, el("h2", {}, titulo), l.length ? el("ul", { class: "sugestoes" }, l.map((b) => {
      const p = pessoa(b.autor);
      const alca = el("div", { class: "alca" }, p ? foto(p, 64) : el("span"), el("span", {}, el("b", {}, b.texto), p && el("small", {}, "sugerido por " + p.nick)));
      if (!adm) return el("li", {}, alca);
      const li = el("li", { "data-id": b.id, class: b.oculta && "escondida" }, alca, el("div", { class: "acoes-sug" },
        st === "pendente" ? [
          icone("ok", "Aprovar (vai para a cartela)", desenho(IC.ok), () => {
            const casa = casas.findIndex((_, i) => !d.bingo.some((x) => x.posicao === i));
            casa < 0 ? toast("A cartela está cheia: tire uma casa antes.") : moverBingo(e, d, b, "aprovada", casa);
          }),
          icone("nao", "Deixar de fora", desenho(IC.nao), () => moverBingo(e, d, b, "recusada", null)),
        ] : icone("tirar", "Restaurar (volta para esperando aprovação)", desenho(IC.tirar), () => moverBingo(e, d, b, "pendente", null)),
        olhoBt(b), icone("apagar", "Excluir", desenho(LIXO), () => excluirBingo(b))));
      pegarBingo(e, d, b, li, alca);
      return li;
    })) : el("p", {}, vazio));
  };
  const txt = el("input", { maxlength: 60, required: true, "aria-label": "Sua sugestão", placeholder: "Ex.: Anunciam Half-Life 3" });
  const ok = el("button", { class: "bt" }, "Sugerir");
  const cheias = d.bingo.filter((b) => b.status === "aprovada").length, total = cheias + (eu?.admin ? 0 : d.ocultas.length);
  const marcadas = `${d.bingo.filter((b) => b.marcada).length} de 25 casas marcadas.`;
  const sugerir = ["indicados", "votacao"].includes(f) && el("section", {}, el("h2", {}, "Sugestões"), eu
    ? el("form", { class: "sugerir", onsubmit: (ev) => { ev.preventDefault(); tentar(ok, async () => { await chamar(EV.p + "bingo_sugerir", { p_ano: e.ano, p_texto: txt.value }); txt.value = ""; toast("Sugestão enviada"); await recarregar(e.ano); }); } }, txt, ok)
    : el("button", { class: "bt", onclick: entrar }, "Entrar com Discord para sugerir"));
  const espera = grupo("Esperando aprovação", "pendente", "Nada esperando."), fora = grupo("Ficaram de fora", "recusada", "Ninguém por enquanto.");
  const cartela = el("ol", { class: "cartela" + (controles ? " com-controles" : "") }, casas);
  const modo = adm && el("button", { type: "button", class: "bt vazio modo-toque", "aria-pressed": String(controles), onclick: () => {
    controles = !controles;
    cartela.classList.toggle("com-controles", controles);
    modo.setAttribute("aria-pressed", String(controles));
    modo.textContent = controles ? "Esconder controles" : "Mostrar controles";
  } }, controles ? "Esconder controles" : "Mostrar controles");
  return el("div", { class: "edicao", "data-tela": ["bingex", e.ano, f, !!adm, !!eu, edicoes.length].join() },
    trocaAno(e.ano, "bingex", edicoes),
    el("header", { class: "abre" }, el("h1", {}, "BingEx " + e.ano),
      frase1(feitas.length ? `${feitas.length} ${feitas.length === 1 ? "linha fechada" : "linhas fechadas"}, ${marcadas}` : total ? marcadas : "A cartela ainda está vazia. Mande a primeira sugestão.", total > 0 && relBingo(e, d))),
    el("div", { class: "bingo" }, el("div", {}, cartela, modo, adm && el("p", { class: "dica" }, `Arraste para montar. Dois cliques marcam o que aconteceu. ${cheias} de 25 casas preenchidas.`)),
      el("aside", {}, sugerir, espera, fora)),
    adm && el("div", { class: "lixeira", "aria-hidden": "true" }, desenho(LIXO), "Solte aqui para excluir"));
}
function gravarBingo(e, mudar, gravar) {
  mudar();
  const envio = enviar(gravar, () => recarregar(e.ano));
  render();
  return envio;
}
function mudarBingo(b, m) {
  return gravarBingo(edicao(anoDaTela()), () => Object.assign(b, m), ((x) => () => chamar(EV.p + "bingo_mudar", x))({ p_id: b.id, p_status: b.status, p_posicao: b.posicao ?? null, p_marcada: b.marcada, p_oculta: b.oculta, p_contador: b.contador, ...Object.fromEntries(Object.entries(m).map(([k, v]) => ["p_" + k, v])) }));
}
function moverBingo(e, d, b, st, casa) {
  if (st === b.status && casa === (b.posicao ?? null)) return;
  return gravarBingo(e, () => {
    const outro = casa !== null && d.bingo.find((k) => k.posicao === casa);
    if (outro) Object.assign(outro, { status: b.status, posicao: b.posicao, marcada: outro.marcada && b.status === "aprovada" });
    Object.assign(b, { status: st, posicao: casa, marcada: b.marcada && st === "aprovada" });
  }, () => chamar(EV.p + "bingo_mover", { p_id: b.id, p_status: st, p_posicao: casa }));
}
// admin: arrasta entre a cartela, a espera e os de fora; casa ocupada troca de lugar
function pegarBingo(e, d, b, no, alca) {
  let alvo = null;
  const limpar = () => { alvo?.classList.remove("alvo"); alvo = null; };
  arrastar(no, alca, {
    aoMover(x, y) {
      const n = document.elementFromPoint(x, y)?.closest("[data-casa], [data-st], .lixeira") || null;
      if (n === alvo) return;
      limpar();
      alvo = n;
      alvo?.classList.add("alvo");
    },
    aoSoltar(x) {
      const n = x === undefined ? null : alvo;
      limpar();
      if (!n) return;
      if (n.matches(".lixeira")) return excluirBingo(b);
      const casa = n.dataset.casa === undefined ? null : +n.dataset.casa;
      moverBingo(e, d, b, casa === null ? n.dataset.st : "aprovada", casa);
    },
  });
}
async function excluirBingo(b) {
  if (!(await perguntar("Excluir esta sugestão?", `"${b.texto}" some de vez. Se é só para não entrar, deixe em "Ficaram de fora".`, "Excluir"))) return;
  const e = edicao(anoDaTela()), d = anos[e.ano];
  await gravarBingo(e, () => (d.bingo = d.bingo.filter((k) => k !== b)), () => chamar(EV.p + "bingo_apagar", { p_id: b.id }));
}

// ---------- rotas ----------
const rota = () => location.hash.replace(/^#\/?/, "").split("?")[0].split("/");
function anoDaTela() {
  const [r, x] = rota();
  const dado = ["votacao", "resultados", "bingex", "ver"].includes(r) ? +x : 0;
  if (edicao(dado)) return dado;
  return edicoes[0]?.ano;
}
const naoAchei = () => app.replaceChildren(el("div", { class: "edicao" }, el("header", { class: "abre" }, el("h1", {}, "Não tem nada aqui"), el("a", { class: "bt com-seta", href: "#/" }, "Voltar para o " + EV.curto))));
function abas() {
  const [r] = rota(), e = edicoes[0], f = fase(e);
  const l = [["", f === "indicados" ? "Indicados" : "Votação", ["", "votar", "votacao", "ver"]]];
  if (edicoes.length) l.push(["resultados", "Resultados", ["resultados"]]);
  if (EV.bingo) l.push(["bingex", "BingEx", ["bingex"]]);
  $("#abas").replaceChildren(...l.map(([h, t, rs]) => el("a", { href: "#/" + h, "aria-current": rs.includes(r) && "page" }, t)));
}
let virada;
async function render() {
  delete app.dataset.mexido;
  if (!edicoes.length) {
    $("#abas").replaceChildren();
    if (eu?.admin) return app.replaceChildren(el("div", { class: "admin" }, el("header", {}, el("h1", {}, EV.curto), el("p", {}, "Nenhuma edição aberta.")), el("div", { class: "colunas" }, el("div", {}, novaEdicao(null)))));
    return app.replaceChildren(el("div", { class: "edicao" }, el("header", { class: "abre" }, el("h1", {}, EV.curto), el("p", {}, "Nenhuma edição por enquanto."))));
  }
  const ano = anoDaTela();
  if (!anos[ano]) await carregarAno(ano);
  const e = edicao(ano), d = anos[ano], [r, x, y] = rota();
  abas();
  document.title = `${EV.nome} ${ano}`;
  if (r === "votar") categoria(e, d, x);
  else if (r === "ver") categoria(e, d, y);
  else if (r === "resultados") resultados(e, d);
  else if (r === "bingex" && EV.bingo) bingex(e, d);
  else if (r === "admin") await admin(x, y);
  else inicio(e, d);
  // quando um prazo vence com a página aberta, a tela muda sozinha
  clearTimeout(virada);
  const prox = [ms(edicoes[0].indicados_ate), ms(edicoes[0].votacao_ate)].filter((t) => t && t > agora()).sort((a, b) => a - b)[0];
  if (prox && prox - agora() < 2e9) virada = setTimeout(() => recarregar().catch(() => {}), prox - agora() + 1500);
}
addEventListener("hashchange", () => render().then(() => { scrollTo(0, 0); app.focus({ preventScroll: true }); }));

// mudou algo no banco: atualiza sem atrapalhar quem está digitando
let espera, sujo = new Set(), tudo = false;
// sem "partes" busca tudo; várias mudanças seguidas viram uma busca só, sem ficar adiando
function agendar(ms = 700, partes) {
  if (partes) partes.forEach((p) => sujo.add(p)); else tudo = true;
  espera ??= setTimeout(() => { espera = null; sincronizar(); }, ms);
}
const denovo = (ms) => { espera ??= setTimeout(() => { espera = null; sincronizar(); }, ms); };
// no painel: alguém começou a preencher algo e ainda não salvou
app.addEventListener("input", () => (app.dataset.mexido = "1"));
// ocupado agora: tenta de novo daqui a pouco, em vez de perder a novidade
const ocupado = () => naFila > 0 || (rota()[0] === "admin" && !!app.dataset.mexido) || $("#janela").open || document.documentElement.matches(".arrastando") ||
  (rota()[0] !== "bingex" && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && !!document.activeElement.value);
async function sincronizar() {
  if (document.hidden) return; // ao voltar para a aba, busca tudo
  if (ocupado()) return denovo(1500);
  const ano = anoDaTela(), m = mexeu;
  if (!ano) { // sem edição: só interessa saber se abriu uma
    await carregarBase().catch(() => {});
    return edicoes.length ? recarregar().catch(() => {}) : undefined;
  }
  const so = tudo ? null : sujo, completo = tudo;
  sujo = new Set();
  tudo = false;
  const devolve = (ms) => { tudo ||= completo; so?.forEach((p) => sujo.add(p)); denovo(ms); };
  let base, novo;
  try { [base, novo] = await Promise.all([!so || so.has("base") ? baixarBase() : null, baixarAno(ano, so)]); } catch { return devolve(8000); }
  if (m !== mexeu || ocupado() || ano !== anoDaTela()) return devolve(700);
  const antes = JSON.stringify([edicoes, anos[ano], pessoas, fichas]);
  if (base) guardarBase(base);
  guardarAno(ano, novo);
  if (antes === JSON.stringify([edicoes, anos[ano], pessoas, fichas])) return; // é o que já está na tela
  const y = scrollY, dono = (n) => n.closest("li")?.querySelector("b")?.textContent, abertos = [...app.querySelectorAll("details[open]")].map(dono);
  await render();
  app.querySelectorAll("details").forEach((n) => { if (abertos.includes(dono(n))) n.open = true; });
  scrollTo(0, y);
}
// o que buscar quando cada tabela muda; "edicoes" e o sinal do evento buscam tudo
const PARTES = { votos: ["votos"], vencedores: ["venc"], bingo: ["bingo"], indicados: ["inds", "votos", "base"], sugestoes: ["sug", "base"] };
function aoVivo() {
  const canal = sb.channel(EV.p + "aovivo");
  for (const t of ["edicoes", "votos", "vencedores", ...(EV.bingo ? ["bingo"] : ["indicados"]), ...(EV.indicacoes ? ["sugestoes"] : [])]) canal.on("postgres_changes", { event: "*", schema: "public", table: EV.p + t }, () => agendar(700, PARTES[t]));
  // sinal do banco (sql/ao-vivo.sql). Voto secreto chega só para quem organiza, e sem dizer de quem é
  canal.on("postgres_changes", { event: "UPDATE", schema: "public", table: "dx_pulso" }, ({ new: x }) => {
    if (x.tema === EV.p.slice(0, 2) + "-secreto") agendar(500, ["sug", "votos"]);
    else if (x.tema === EV.p.slice(0, 2)) agendar();
  });
  let ligou = false;
  canal.subscribe((s) => { if (s === "SUBSCRIBED") { if (ligou) agendar(100); ligou = true; } }); // caiu e voltou: busca o que perdeu
  // ao voltar para a aba: a conexão pode ter caído no segundo plano
  document.addEventListener("visibilitychange", () => !document.hidden && agendar(100));
}

(async () => {
  conta(null);
  const { data } = await sb.auth.getSession();
  await Promise.all([carregarBase(), identificar(data.session)]);
  await render();
  aoVivo();
})()
  .catch((e) => {
    console.error(e);
    app.replaceChildren(el("div", { class: "edicao" }, el("header", { class: "abre" }, el("h1", {}, EV.curto), el("p", {}, "Não deu para carregar. Atualize a página."))));
  })
  .finally(() => window.fimCarregamento());
