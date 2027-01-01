"use strict";
// O que os bots do servidor mandam: lives, jogando agora, eventos, jogos zerados e famílias da Steam.
let ativ = { servidor: [] };
const zeradosDe = {}; // já buscados nesta visita

async function buscarAtividade() {
  const { data } = await sb.rpc("dx_atividade");
  if (data) ativ = data;
}
// só https e só dos lugares conhecidos
const linkBom = (u, re) => (re.test(u || "") ? u : null);
const LOJA = /^https:\/\/store\.steampowered\.com\//, LIVE = /^https:\/\/(www\.)?(twitch\.tv|youtube\.com)\//, CAPA = /^https:\/\/([a-z0-9.-]+\.steamstatic\.com|cdn\.discordapp\.com\/app-assets)\//, ROSTO = /^https:\/\/(static-cdn\.jtvnw\.net|yt3\.(ggpht|googleusercontent)\.com)\//;
function capaJogo(u) {
  if (!linkBom(u, CAPA)) return null;
  const i = el("img", { class: "capa-jogo", src: u, alt: "", loading: "lazy" });
  i.addEventListener("error", () => i.remove(), { once: true });
  return i;
}
function faz(segundos) {
  const m = Math.max(0, Math.round(segundos / 60));
  return m < 2 ? "agora mesmo" : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.floor(m / 60)}h` : m < 2880 ? "há 1 dia" : `há ${Math.floor(m / 1440)} dias`;
}
const agoraS = () => Date.now() / 1000;
const juntar = (l) => (l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " e " + l.at(-1));
const pessoaDe = (id) => pessoas.find((p) => p.id === id);

// canais cadastrados no bot; o banco já tira quem está em live. Um cartão por pessoa, com os links de onde ela transmite
function canaisFora() {
  const donos = new Map();
  for (const c of ativ.canais || []) {
    if (!linkBom(c.url, LIVE)) continue;
    const d = donos.get(c.pessoa || c.url) || { p: pessoaDe(c.pessoa), nome: c.nome.trim(), links: [] };
    d.links.push(c);
    donos.set(c.pessoa || c.url, d);
  }
  return [...donos.values()].sort((a, b) => (a.p?.nick || a.nome).localeCompare(b.p?.nick || b.nome, "pt-BR"));
}
const umCanal = ({ p, nome, links }) => el("li", {},
  p ? el("a", { class: "rosto", href: "#/p/" + p.slug, tabindex: "-1", "aria-hidden": "true" }, foto(p, 128)) : el("span", { class: "rosto letra", "aria-hidden": "true" }, nome.slice(0, 1).toUpperCase()),
  el("div", {}, el("b", {}, p?.nick || nome), el("span", { class: "offline" }, "Offline"),
    el("small", {}, links.map((c) => { const onde = c.url.includes("twitch.tv") ? "Twitch" : "YouTube"; return el("a", { href: c.url, target: "_blank", rel: "noopener", "aria-label": `${p?.nick || nome} no ${onde}` }, onde); }))));

function aoVivoAgora() {
  const caixa = el("div", { class: "atividade", id: "atividade" });
  const lives = (ativ.lives || []).filter((x) => linkBom(x.url, LIVE));
  // quem está no mesmo jogo aparece junto
  const jogos = new Map();
  for (const x of ativ.jogando || []) {
    const p = pessoaDe(x.pessoa);
    if (!p) continue;
    const chave = nomeLimpo(x.jogo) || x.jogo, g = jogos.get(chave) || { ...x, gente: [] };
    g.gente.push(p);
    g.desde = Math.min(g.desde, x.desde);
    jogos.set(chave, g);
  }
  if (ativ.jogando && !jogos.size) caixa.append(el("h3", {}, "Jogando agora"), el("p", { class: "ninguem" }, "Ninguém jogando nada agora"));
  if (jogos.size) caixa.append(el("h3", {}, "Jogando agora"), el("div", { class: "jogando" }, [...jogos.values()].sort((a, b) => b.gente.length - a.gente.length).map((g) => {
    const um = g.gente.length === 1;
    return el("div", { class: "jogo" }, capaJogo(g.capa),
      el("div", { class: "jogo-gente" }, g.gente.slice(0, 5).map((p) => el("a", { href: "#/p/" + p.slug, "aria-label": p.nick }, foto(p, 64)))),
      el("b", {}, linkBom(g.link, LOJA) ? el("a", { href: g.link, target: "_blank", rel: "noopener" }, g.jogo) : g.jogo),
      el("small", {}, um ? g.gente[0].nick + (g.desde ? ", " + faz(agoraS() - g.desde) : "") : juntar(g.gente.map((p) => p.nick))));
  })));
  if (ativ.lives && !lives.length) caixa.append(el("h3", {}, "Ao vivo"), el("p", { class: "ninguem" }, "Ninguém ao vivo agora"));
  if (lives.length) caixa.append(el("h3", {}, "Ao vivo"), el("div", { class: "lives" }, lives.map((x) => {
    const p = pessoaDe(x.pessoa), onde = x.plataforma === "twitch" ? "Twitch" : "YouTube";
    let rosto = p && foto(p, 128);
    if (!rosto && linkBom(x.avatar, ROSTO)) { rosto = el("img", { class: "foto", src: x.avatar, alt: "" }); rosto.addEventListener("error", () => rosto.remove(), { once: true }); }
    return el("a", { class: "live", href: x.url, target: "_blank", rel: "noopener" }, el("div", { class: "no-ar" }, rosto),
      el("div", {}, el("b", {}, p?.nick || x.nome), el("p", {}, x.titulo || "Ao vivo"),
        el("small", {}, [onde, x.jogo, x.espectadores != null && (x.espectadores === 1 ? "1 assistindo" : x.espectadores + " assistindo")].filter(Boolean).map((t) => el("span", {}, t)))));
  })));
  const fora = canaisFora();
  if (fora.length) caixa.append(el("ul", { class: "canais" }, fora.map(umCanal)));
  caixa.hidden = !caixa.children.length;
  return caixa;
}

// ---------- perfil ----------
function jogandoDe(p) {
  const x = (ativ.jogando || []).find((j) => j.pessoa === p.id);
  return x && el("p", { class: "jogando-agora" }, `Jogando ${x.jogo} agora`);
}
function zeradosNoPerfil(p, onde) {
  const mostrar = (z) => {
    if (!z.jogos?.length) return;
    onde.replaceChildren(el("h2", {}, "Jogos zerados"), el("p", {}, z.jogos.length === 1 ? "1 jogo na lista" : z.jogos.length + " jogos na lista",
      z.jogando?.length > 0 && `. Jogando: ${juntar(z.jogando.slice(0, 5))}.`),
      paginar("zerados-" + p.slug, z.jogos, (j) => el("li", {}, el("b", {}, j.nota ? j.n.replace(/\s*\([\d.,]+\/10\)$/, "") : j.n), j.nota && el("span", {}, j.nota)), el("ul", { class: "zerados" }), { oque: "Quantos jogos mostrar" }));
  };
  if (zeradosDe[p.id]) return mostrar(zeradosDe[p.id]);
  if (eu) sb.rpc("dx_zerados", { p_pessoa: p.id }).then(({ data }) => { if (data) { zeradosDe[p.id] = data; mostrar(data); } });
}

// ---------- famílias da Steam ----------
async function familias() {
  const corpo = el("div", {}), pagina = el("div", { class: "familias" }, el("h1", {}, "Famílias Steam"), corpo);
  app.replaceChildren(pagina);
  if (!eu) return corpo.append(el("p", {}, "Entre com o Discord para ver as famílias."));
  const { data, error } = await sb.rpc("dx_familias");
  if (error) return corpo.replaceChildren(el("p", {}, "Não consegui carregar as famílias. Tente de novo."));
  if (!data?.length) return corpo.replaceChildren(el("p", {}, "Nenhuma família por aqui ainda."));
  corpo.replaceChildren(...data.map((f) => {
    const gente = f.membros.map(pessoaDe).filter(Boolean), resto = f.total - gente.length;
    return el("section", { class: "familia" }, el("h2", {}, f.nome),
      el("ul", { class: "fam-gente" }, gente.map((p) => el("li", {}, el("a", { href: "#/p/" + p.slug }, foto(p, 128), el("span", {}, p.nick)))), resto > 0 && el("li", { class: "resto" }, `e mais ${resto}`)),
      el("h3", {}, "Comprados nos últimos 2 meses"),
      f.compras.length ? el("ul", { class: "compras" }, f.compras.map((c) => el("li", {}, capaJogo(c.capa),
        el("div", {}, linkBom(c.link, LOJA) ? el("a", { href: c.link, target: "_blank", rel: "noopener" }, c.jogo) : el("b", {}, c.jogo), el("small", {}, `${pessoaDe(c.pessoa)?.nick || "Alguém"}, ${faz(agoraS() - c.em)}`)),
        c.divide != null && el("span", { class: c.divide ? "sim" : "nao" }, c.divide ? "Dá para compartilhar" : "Não compartilha")))) : el("p", {}, "Nenhuma compra recente."));
  }));
}

// ---------- configurações ----------
// fica guardado no navegador: dá para desligar no celular e manter no computador
function chaveAnima() {
  const c = el("input", { type: "checkbox", role: "switch", id: "animacoes", checked: !("calmo" in document.documentElement.dataset) });
  c.addEventListener("change", () => {
    try { c.checked ? localStorage.removeItem("dx-calmo") : localStorage.setItem("dx-calmo", "1"); } catch { c.checked = true; return toast("Este navegador não deixa guardar a escolha."); }
    location.reload(); // a chuva e a cortina só ligam ou desligam ao abrir a página
  });
  return c;
}
function escolhaMembros() {
  const m = el("div", { class: "modos", role: "group", "aria-label": "Como abrir a lista de membros" }, Object.entries(VISTAS).map(([k, [nome]]) =>
    el("button", { type: "button", "aria-pressed": String(vistaSalva() === k), onclick: (e) => {
      try { localStorage.setItem("dx-membros", k); } catch { return toast("Este navegador não deixa guardar a escolha."); }
      m.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === e.currentTarget)));
      toast(`Os membros abrem em ${nome.toLowerCase()}`);
    } }, nome)));
  return m;
}
// a foto só vem no login; na volta, a pessoa cai de novo nas Configurações
function atualizarFoto() {
  try { sessionStorage.setItem("dx-foto", "1"); } catch { /* volta para o início */ }
  entrar();
}
function voltouDaFoto() {
  try { if (!sessionStorage.getItem("dx-foto")) return; sessionStorage.removeItem("dx-foto"); } catch { return; }
  if (!eu) return;
  history.replaceState(null, "", "#/config");
  setTimeout(() => toast("Foto atualizada"), 900);
}
function configuracoes() {
  if (!eu) return app.replaceChildren(el("div", { class: "config" }, el("h1", {}, "Configurações"), el("p", {}, "Entre com o Discord para mudar as suas configurações.")));
  const liga = el("input", { type: "checkbox", role: "switch", id: "mostrar-ativ", checked: ativ.mostrar !== false });
  liga.addEventListener("change", async () => {
    liga.disabled = true;
    try {
      await chamar("dx_salvar_atividade", { p_mostrar: liga.checked });
      for (const k in zeradosDe) delete zeradosDe[k];
      await buscarAtividade();
      toast(liga.checked ? "Sua atividade aparece no site" : "Sua atividade está escondida");
    } catch (e) { liga.checked = !liga.checked; toast(semRede(e.message) ? "Sem conexão com o servidor. Tente de novo." : e.message); }
    liga.disabled = false;
  });
  const linha = (chave, nome, texto) => el("label", { class: "chave-linha", for: chave.id }, el("span", {}, el("b", {}, nome), el("small", {}, texto)), chave);
  const grupo = (nome, texto, lado) => el("div", { class: "chave-linha quebra" }, el("span", {}, el("b", {}, nome), el("small", {}, texto)), lado);
  app.replaceChildren(el("div", { class: "config" }, el("h1", {}, "Configurações"),
    linha(liga, "Mostrar minha atividade", "Jogo do momento, lives, jogos zerados e compras na Steam. Só quem entrou com o Discord vê."), linha(chaveAnima(), "Animações", "Chuva, cortina, pó dourado e movimentos do site. Vale só para este aparelho."),
    grupo("Lista de membros", "Como ela abre na página inicial, neste aparelho.", escolhaMembros()),
    grupo("Foto do Discord", "Trocou a foto lá? Entre de novo para trazer a nova.", el("div", { class: "cfg-foto" }, foto(eu, 128), el("button", { class: "bt vazio", type: "button", onclick: atualizarFoto }, "Atualizar foto")))));
}

// ---------- admin: chaves e donos das contas ----------
const BOTS = { steam: ["elestaodeolhoemnois", "Jogando agora, eventos do servidor e famílias"], lives: ["Bot de lives", "Quem está ao vivo"], planilha: ["Bot da planilha", "Jogos zerados"] };
async function painelBots(caixaBots, caixaContas) {
  let d;
  try { d = await chamar("dx_bot_painel"); } catch { return caixaBots.append(el("p", {}, "Não consegui carregar os bots.")); }
  caixaBots.replaceChildren(el("h2", {}, "Bots do servidor"), ...Object.entries(BOTS).map(([id, [nome, oque]]) => {
    const b = d.bots[id];
    const bt = el("button", { class: "bt vazio", onclick: async () => {
      if (b.chave && !(await perguntar("Gerar outra chave?", `A chave atual do ${nome} para de funcionar na hora.`, "Gerar outra"))) return;
      tentar(bt, async () => { mostrarChave(nome, await chamar("dx_bot_chave", { p_bot: id })); painelBots(caixaBots, caixaContas); });
    } }, b.chave ? "Gerar outra chave" : "Gerar chave");
    return el("div", { class: "um-bot" }, el("b", {}, nome), el("p", {}, oque),
      el("small", { class: b.em ? "ok" : "" }, b.em ? "Enviou " + faz(agoraS() - Date.parse(b.em) / 1000) : b.chave ? "Com chave, ainda não enviou nada" : "Sem chave"), bt);
  }));
  const linha = (c) => {
    const s = el("select", { "aria-label": "De quem é " + c.nome }, el("option", { value: "" }, "Ninguém do site"), pessoas.map((p) => el("option", { value: p.id, selected: p.id === c.pessoa }, p.nick)));
    s.addEventListener("change", async () => {
      s.disabled = true;
      try { await chamar("dx_bot_ligar", { p_bot: c.bot, p_conta: c.conta, p_pessoa: s.value || null }); toast("Conta ligada"); } catch (e) { toast(e.message); }
      for (const k in zeradosDe) delete zeradosDe[k];
      s.disabled = false;
    });
    return el("label", { class: "conta-bot" }, el("span", {}, c.nome, el("small", {}, c.bot === "planilha" ? "Planilha" : c.conta.startsWith("tw:") ? "Twitch" : "YouTube")), s);
  };
  caixaContas.replaceChildren(el("h2", {}, "De quem é cada conta"), d.contas.length
    ? el("div", { class: "contas-bot" }, d.contas.map(linha))
    : el("p", {}, "Os canais e as planilhas aparecem aqui quando os bots começarem a enviar."));
}
function mostrarChave(nome, chave) {
  const j = $("#janela"), texto = "SITE_CHAVE=" + chave;
  const copiar = el("button", { class: "bt", type: "button", onclick: async () => { try { await navigator.clipboard.writeText(texto); toast("Copiado"); } catch { toast("Não deu para copiar. Selecione o texto e copie."); } } }, "Copiar");
  j.replaceChildren(el("div", { class: "chave-bot" }, el("h2", {}, "Chave do " + nome), el("p", {}, "Cole esta linha no .env do bot, no Discloud, e reinicie. Ela só aparece agora."), el("code", {}, texto),
    decisao(copiar, null, el("button", { class: "bt vazio", type: "button", onclick: () => j.close() }, "Fechar"))));
  if (!j.open) j.showModal();
}

// ---------- perfil: eventos de que participou ----------
const participouDe = {};
const EVENTOS_PERFIL = {
  amigo: ["Amigo Oculto", "amigo-oculto/", ({ jogo, status, andamento } = {}) => andamento ? "Está dentro" : !jogo ? "Participou" : `${jogo}, ${{ zerado: "zerou", atrasado: "zerou depois do prazo", jogando: "jogando", desistiu: "desistiu" }[status] || "não começou"}`],
  awards: ["DiEx Awards", "awards/", (d) => votosTxt(d) + (d.acertos != null ? `, ${d.acertos} ${d.acertos === 1 ? "acerto" : "acertos"}` : "")],
  rezz: ["Rezz Academy Awards", "rezz-academy/", (d) => votosTxt(d)],
  provex: ["ProvEx", "provex/", () => "Aprovado"],
};
const votosTxt = (d) => (d.votos >= d.total ? "Votou em tudo" : `Votou em ${d.votos} de ${d.total}`);
function eventosNoPerfil(p, onde) {
  const mostrar = ({ itens, desde }) => {
    const grupos = Object.entries(EVENTOS_PERFIL).map(([k, v]) => [v, itens.filter((x) => x.e === k)]).filter(([, l]) => l.length);
    onde.replaceChildren(el("h2", {}, "Participou de"),
      desde && el("p", {}, "No site desde " + new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" }).format(new Date(desde))),
      grupos.length ? el("div", { class: "participou" }, grupos.map(([[nome, link, texto], l]) =>
        el("section", {}, el("h3", {}, el("a", { href: link }, nome)), el("ul", {}, l.map((x) => el("li", {}, el("b", {}, x.ano), el("span", {}, texto(x.d || undefined))))))))
        : el("p", { class: "nada" }, "Ainda não participou de nenhum evento."));
  };
  if (participouDe[p.id]) mostrar(participouDe[p.id]);
  sb.rpc("dx_participou", { p_pessoa: p.id }).then(({ data }) => { if (data) { participouDe[p.id] = data; mostrar(data); } });
}
