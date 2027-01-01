"use strict";
let pessoas = [];
let feitos = {};
let ganhos = [];
let pararPiscina = null;
let rolando = [];
let eventos = [];

const DESENHOS = {
  vidente: "M12 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM7 21h10M9 17l-1 4M15 17l1 4M9 8a4 4 0 0 1 3-2",
  "primeiro-a-zerar": "M13 2L4 14h7l-1 8 9-12h-7z",
  gabaritou: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
  "fonte-de-ideias": "M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10c1 1 1 2 1 3h6c0-1 0-2 1-3a6 6 0 0 0-4-10z",
  veterano: "M8 3l4 7 4-7M12 10a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM12 13.5v4",
  "triplice-coroa": "M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5z",
  zerou: "M5 22V3M5 4h13l-3 4 3 4H5",
  "presente-certeiro": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 12h.01",
  "bola-de-cristal": "M12 3v18M3 12h18M6 6l12 12M18 6L6 18",
  aprovado: "M6 3h9l4 4v14H6zM9.5 14l2 2 4-4.5",
  jurado: "M4 12h16v9H4zM8 12V3h8v9M10 7l1.5 1.5L14.5 5.5",
  "na-roda": "M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7c-2-5-7-4-5 0M12 7c2-5 7-4 5 0",
};

// ---------- dados ----------
async function carregar() {
  const gente = (extra) => sb.from("dx_pessoas").select("id,slug,nick,avatar,bio,jogo,titulo" + extra).order("nick");
  const [p, f, g, r, ev] = await Promise.all([
    gente(",vitrine,guardados").then((r) => (r.error ? gente("") : r)),
    sb.from("dx_feitos").select("*"),
    sb.from("dx_ganhos").select("*").order("ano", { ascending: false }),
    sb.rpc("dx_agora"),
    sb.from("dx_eventos").select("*"),
    buscarAtividade(),
  ]);
  // falhou no meio de uma atualização? fica com o que já estava na tela
  pessoas = p.data || pessoas;
  if (f.data) feitos = Object.fromEntries(f.data.map((x) => [x.id, x]));
  ganhos = g.data || ganhos;
  rolando = r.data || rolando;
  eventos = ev.data || eventos;
}

// ---------- rolando agora ----------
const dia = (d) => d.slice(0, 10).split("-").reverse().join("/");
const quando = (t) => new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).format(new Date(t)).replace(", ", " às ");
const pessoasTxt = (n) => (n === 1 ? "1 pessoa" : n + " pessoas");
// cada evento vira { frase, botao, href, medida, rodape, peso }: peso menor aparece primeiro
const AGORA = {
  votacao(x, nome, pasta) {
    const falta = x.total - x.meus;
    const c = { nome, href: pasta, peso: 1 };
    if (x.fase === "indicados") return { ...c, peso: 3, frase: "Os indicados estão sendo definidos. Já dá para mandar sugestões para o BingEx.", botao: "Ver os indicados" };
    if (x.fase === "encerrada") return { ...c, peso: 2, frase: "A votação fechou. Agora é esperar os vencedores.", botao: "Ver os resultados", href: pasta + "#/resultados" };
    return { ...c, medida: eu && x.total ? [x.meus, x.total] : null,
      frase: !eu ? "A votação está aberta." : !x.meus ? "Você ainda não votou." : falta > 0 ? `Você votou em ${x.meus} de ${x.total} categorias.` : "Você já votou em tudo.",
      botao: !eu || !x.meus ? "Votar agora" : falta > 0 ? "Continuar votando" : "Ver meus votos",
      rodape: [x.gente > 0 && pessoasTxt(x.gente) + (x.gente === 1 ? " já votou" : " já votaram"), x.ate && "Fecha " + quando(x.ate)] };
  },
  rezz: (x) => AGORA.votacao(x, "Rezz Academy Awards", "rezz-academy/"),
  awards: (x) => AGORA.votacao(x, "DiEx Awards", "awards/"),
  amigo(x) {
    const c = { nome: "Amigo Oculto", href: "amigo-oculto/", peso: 2 };
    if (x.fase === "inscricao") return { ...c, peso: 1, frase: x.participo ? "Você está dentro. Agora é esperar o sorteio." : "As inscrições estão abertas.", botao: x.participo ? "Ver quem entrou" : "Participar", rodape: [x.gente > 0 && pessoasTxt(x.gente) + (x.gente === 1 ? " entrou" : " entraram"), x.ate && "Fecha " + quando(x.ate)] };
    if (x.fase === "sorteado") return { ...c, peso: x.participo && !x.escolhi ? 0 : 2, frase: !x.participo ? "O sorteio já saiu. Falta a revelação." : x.escolhi ? "Seu presente está pronto. Falta a revelação." : "Você já tirou alguém. Falta escolher o jogo.", botao: x.participo && !x.escolhi ? "Escolher o jogo" : "Abrir", rodape: [x.ate && !x.escolhi && "Escolha até " + quando(x.ate)] };
    if (x.fase === "call") return { ...c, peso: 0, frase: "A revelação está rolando na call!", botao: "Abrir" };
    const s = x.status || {}, zerou = (s.zerado || 0) + (s.atrasado || 0);
    return { ...c, nome: "Desafio do Amigo Oculto", peso: 4, href: "amigo-oculto/#/" + (x.atual ? "progresso" : "resultados"), botao: "Ver o progresso",
      frase: !x.jogo ? zerou === 1 ? `1 de ${x.gente} já zerou o jogo que ganhou.` : `${zerou} de ${x.gente} já zeraram o jogo que ganharam.` : x.meu === "zerado" || x.meu === "atrasado" ? `Você já zerou ${x.jogo}.` : x.meu === "jogando" ? `Você está jogando ${x.jogo}.` : x.meu === "desistiu" ? `Você desistiu de ${x.jogo}.` : `Falta você começar ${x.jogo}.`,
      corrida: [["zerou", zerou, zerou === 1 ? "zerou" : "zeraram"], ["joga", s.jogando || 0, "jogando"], ["nada", s.nao_comecou || 0, "não começaram"], ["saiu", s.desistiu || 0, s.desistiu === 1 ? "desistiu" : "desistiram"]].filter((y) => y[1]),
      rodape: ["Até " + dia(x.prazo)] };
  },
};
// ---------- próximos eventos ----------
// as contas usam só a data, pelo calendário de Brasília
const hojeBR = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const emDias = (d) => Date.parse(d + "T00:00:00Z") / 864e5;
function proximaData(x) {
  const hoje = emDias(hojeBR()), d = emDias(x.dia);
  if (d >= hoje) return d;
  return x.semanal ? d + Math.ceil((hoje - d) / 7) * 7 : null; // passou e não repete: sai da lista
}
const parteData = (n, o) => new Intl.DateTimeFormat("pt-BR", { ...o, timeZone: "UTC" }).format(new Date(n * 864e5)).replace(".", "");
const nomeLimpo = (t) => t.normalize("NFD").replace(/[^a-z0-9]/gi, "").toLowerCase();
// eventos criados no Discord entram sozinhos; se já existe um igual cadastrado aqui, os dois viram um só
function comServidor() {
  const hoje = emDias(hojeBR()), br = (t, o) => new Intl.DateTimeFormat("en-CA", { ...o, timeZone: "America/Sao_Paulo" }).format(new Date(t));
  // começou há pouco e ninguém apertou "iniciar" no Discord? vale como rolando por 4 horas
  const rolou = (s) => { const t = Date.now() - Date.parse(s.inicio); return !!s.ativo || (t >= 0 && t < 4 * 36e5); };
  const do_discord = (ativ.servidor || []).map((s) => ({ ...s, ativo: rolou(s) })).map((s) => ({ nome: s.nome, texto: s.texto, ativo: s.ativo, link: linkBom(s.link, /^https:\/\/(discord\.com|discord\.gg)\//),
    d: Math.max(emDias(br(s.inicio)), s.ativo ? hoje : 0), hora: br(s.inicio, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) })).filter((s) => s.d >= hoje);
  const usados = new Set();
  const daqui = eventos.map((x) => {
    const n = nomeLimpo(x.nome), s = do_discord.find((y) => nomeLimpo(y.nome).includes(n) || (nomeLimpo(y.nome).length > 5 && n.includes(nomeLimpo(y.nome))));
    if (!s) return { ...x, d: proximaData(x) };
    usados.add(s);
    return { ...x, d: s.d, hora: s.hora, ativo: s.ativo, nome: s.nome.length > x.nome.length ? s.nome : x.nome, link: x.link || s.link, discord: s.link };
  });
  return [...daqui, ...do_discord.filter((s) => !usados.has(s))];
}
// no dia do evento ele vai para o destaque, com o banner de quem tem
const BANNERS = { cineshowdiex: { img: "img/cineshow.webp", alt: "Hoje tem Filmaço", botao: "Ver os filmes" } };
const ehHoje = (x) => x.ativo || x.d === emDias(hojeBR());
const horaTxt = (t) => { const [h, m] = t.split(":"); return `${+h}h${m === "00" ? "" : m}`; };
function destaque() {
  const l = comServidor().filter(ehHoje);
  return el("div", { class: "destaque" }, l.map((x) => {
    const b = Object.entries(BANNERS).find(([n]) => nomeLimpo(x.nome).includes(n))?.[1];
    return el("article", { class: "dia" + (b ? " com-banner" : "") }, b && el("img", { src: b.img, alt: b.alt, width: 1280, height: 801 }),
      el("div", {}, el("strong", {}, x.ativo ? "Rolando agora" : "Hoje" + (x.hora ? " às " + horaTxt(x.hora) : "")), el("h3", {}, x.nome), x.texto && el("p", {}, x.texto),
        el("div", { class: "ev-pe" }, x.discord && el("a", { class: "bt", href: x.discord, target: "_blank", rel: "noopener" }, "Ver no Discord"),
          x.link && x.link !== x.discord && el("a", { class: "bt" + (x.discord ? " vazio" : ""), href: x.link, target: "_blank", rel: "noopener" }, b?.botao || "Abrir"))));
  }));
}
function proximosEventos() {
  const hoje = emDias(hojeBR());
  const l = comServidor().filter((x) => x.d != null && !ehHoje(x)).sort((a, b) => a.d - b.d || (a.hora || "").localeCompare(b.hora || "")).slice(0, 5);
  if (!l.length) return null;
  const falta = (n) => (n === 0 ? "Hoje" : n === 1 ? "Amanhã" : `Faltam ${n} dias`);
  return el("section", { class: "proximos" }, el("h2", {}, "Próximos eventos"), el("ul", {}, l.map((x) => {
    const [h, m] = (x.hora || "").split(":");
    return el("li", { class: x.d - hoje < 2 ? "perto" : "" },
      el("time", { datetime: new Date(x.d * 864e5).toISOString().slice(0, 10) }, el("b", {}, parteData(x.d, { day: "2-digit" })), el("span", {}, parteData(x.d, { month: "short" }))),
      el("div", {}, el("h3", {}, x.nome), x.texto && el("p", {}, x.texto)),
      el("div", { class: "px-lado" }, el("strong", {}, x.ativo ? "Agora" : falta(x.d - hoje)), el("small", {}, parteData(x.d, { weekday: "long" }) + (h ? ` às ${+h}h${m === "00" ? "" : m}` : ""))),
      x.link && el("a", { class: "bt vazio", href: x.link, target: "_blank", rel: "noopener", "aria-label": "Abrir " + x.nome }, "Abrir"));
  })));
}
function painelEventos() {
  const sec = el("section", {}), ordem = [...eventos].sort((a, b) => (proximaData(a) ?? 1e9) - (proximaData(b) ?? 1e9));
  const formulario = (x = {}) => {
    const nome = el("input", { maxlength: 60, required: true, value: x.nome }), texto = el("input", { maxlength: 160, value: x.texto });
    const dia = el("input", { type: "date", required: true, value: x.dia }), hora = el("input", { type: "time", value: x.hora?.slice(0, 5) });
    const sem = el("input", { type: "checkbox", checked: !!x.semanal }), link = el("input", { type: "url", maxlength: 300, placeholder: "https://", value: x.link });
    const salvar = el("button", { class: "bt" }, x.id ? "Salvar" : "Criar evento");
    const apagar = x.id && el("button", { type: "button", class: "bt vazio", onclick: async () => {
      if (!(await perguntar(`Excluir "${x.nome}"?`, "Ele sai dos próximos eventos.", "Excluir"))) return;
      tentar(apagar, async () => { await chamar("dx_apagar_evento", { p_id: x.id }); await carregar(); render(); toast("Evento excluído"); });
    } }, "Excluir");
    return el("form", { onsubmit: (e) => { e.preventDefault(); tentar(salvar, async () => {
      await chamar("dx_salvar_evento", { p_id: x.id || null, p_nome: nome.value, p_texto: texto.value, p_dia: dia.value, p_hora: hora.value || null, p_semanal: sem.checked, p_link: link.value });
      await carregar(); render(); toast(x.id ? "Evento salvo" : "Evento criado");
    }); } }, el("label", {}, "Nome", nome), el("label", {}, "Descrição curta", texto),
      el("div", { class: "dupla" }, el("label", {}, "Dia", dia), el("label", {}, "Hora (opcional)", hora)),
      el("label", { class: "marca-sem" }, sem, "Repete toda semana"), el("label", {}, "Link (opcional)", link), decisao(salvar, apagar));
  };
  sec.append(el("h2", {}, "Próximos eventos"), ...ordem.map((x) => {
    const d = proximaData(x);
    return el("details", { class: "ev-adm" }, el("summary", {}, el("b", {}, x.nome), el("small", {}, d == null ? "já passou" : parteData(d, { day: "2-digit", month: "2-digit" }) + (x.semanal ? ", toda semana" : ""))), formulario(x));
  }), el("details", { class: "ev-adm" }, el("summary", {}, el("b", {}, "Novo evento")), formulario()));
  return sec;
}
function rolandoAgora() {
  const prova = rolando.find((x) => x.k === "provex");
  const itens = rolando.filter((x) => AGORA[x.k]).map((x) => ({ ...AGORA[x.k](x), k: x.k })).sort((a, b) => a.peso - b.peso);
  if (!itens.length) { // nada aberto: lembra o último resultado
    const g = ganhos.find((x) => x.feito === "vidente"), p = g && pessoas.find((x) => x.id === g.pessoa);
    if (p) itens.push({ k: "awards", nome: "DiEx Awards " + g.ano, frase: `Nenhum evento aberto agora. No último, ${p.nick} foi quem mais acertou: ${g.detalhe}.`, botao: "Ver os resultados", href: "awards/#/resultados" });
  }
  const hoje = destaque();
  if (!itens.length && !prova && !hoje.children.length) return null;
  const cartao = (c, i) => el("a", { class: `evento ev-${c.k}` + (i ? "" : " principal"), href: c.href },
    c.k === "rezz" ? el("img", { class: "ev-arte", src: "rezz-academy/img/trofeu.webp", alt: "" }) : c.k === "awards" ? el("img", { class: "ev-arte", src: "img/trofeu.webp", alt: "" }) : c.k === "amigo" && el("div", { class: "ev-fundo", "aria-hidden": "true" }, [...CAPAS, ...CAPAS, ...CAPAS, ...CAPAS].map(capaAntiga)),
    el("h3", {}, c.nome), el("p", { class: "ev-frase" }, c.frase),
    c.medida && el("div", { class: "medidor", role: "img", "aria-label": `${c.medida[0]} de ${c.medida[1]}` }, Array.from({ length: c.medida[1] }, (_, n) => el("i", { class: n < c.medida[0] ? "sim" : "" }))),
    c.corrida && el("div", { class: "corrida" }, el("div", { class: "medidor", "aria-hidden": "true" }, c.corrida.flatMap(([cl, n]) => Array.from({ length: n }, () => el("i", { class: cl })))),
      el("p", {}, c.corrida.map(([cl, n, t]) => el("span", { class: cl }, `${n} ${t}`)))),
    el("div", { class: "ev-pe" }, el("span", { class: "bt" + (i ? " vazio" : "") }, c.botao), (c.rodape || []).filter(Boolean).map((t) => el("small", {}, t))));
  return el("section", { class: "rolando" }, el("h2", {}, "Rolando agora no DiEx"), hoje,
    itens.length > 0 && el("div", { class: "eventos n" + Math.min(itens.length, 3) }, itens.map(cartao)),
    prova && el("a", { class: "ev-prova", href: "provex/" }, el("span", {}, "Você ainda não fez o ProvEx. Quem passa ganha o cargo no servidor."), el("b", {}, "Fazer a prova")));
}
// ---------- início ----------
const capaAntiga = (c) => { const i = el("img", { src: `amigo-oculto/img/historico/${c}-capa.webp`, alt: "", loading: "lazy" }); i.addEventListener("error", () => i.remove(), { once: true }); return i; };
const CAPAS = ["2025-dragao", "2025-kamurakun", "2024-arthasex", "2024-lironai", "2025-alazard", "2025-fran", "2024-kamurakun", "2025-arthasex", "2024-alazard", "2025-robs", "2024-unundark", "2024-robs"];
const ARTES = {
  "awards/": () => el("img", { class: "arte", src: "img/trofeu.webp", alt: "", loading: "lazy" }),
  "rezz-academy/": () => el("img", { class: "estatueta", src: "rezz-academy/img/trofeu.webp", alt: "", loading: "lazy" }),
  "amigo-oculto/": (capas) => capas,
  "provex/": () => el("div", { class: "nota", "aria-hidden": "true" }, "10"),
  // a galera junta: quem tem mais feitos na frente
  "#/familias": () => el("div", { class: "roda", "aria-hidden": "true" }, [...pessoas].filter((p) => p.avatar).sort((a, b) => feitosDe(b) - feitosDe(a)).slice(0, 7).map((p) => foto(p, 256))),
};
function porta(s, arte) {
  if (s.pasta) return el("a", { class: "porta" + (s.pasta === "rezz-academy/" ? " porta-rezz" : ""), href: s.pasta }, arte, el("h3", {}, s.nome));
  const dono = s.de && pessoas.find((p) => p.slug === s.de);
  return el("div", { class: "porta breve" }, dono ? foto(dono, 512) : !s.de && el("div", { class: "nota", "aria-hidden": "true" }, "1º"), el("p", {}, "Em breve"), el("h3", {}, s.nome));
}
function inicio() {
  const capas = el("div", { class: "capas", "aria-hidden": "true" }, [...CAPAS, ...CAPAS.slice(0, 8)].map(capaAntiga));
  app.replaceChildren(
    el("section", { class: "capa" },
      el("h1", {}, "DiEx"),
      el("div", { class: "emb" }, el("img", { src: "img/embaixadora.webp", alt: "A embaixadora do DiEx" }))),
    ...[rolandoAgora(), aoVivoAgora(), proximosEventos()].filter(Boolean),
    ...DX_GRUPOS.map(([titulo, itens]) => {
      const abertas = itens.filter((s) => s.pasta), breve = itens.filter((s) => !s.pasta);
      // muita coisa em breve ganha a própria fileira, para não espremer as que já abrem
      const fileiras = breve.length > 1 ? [abertas, breve] : [itens];
      return el("section", { class: "grupo" }, el("h2", {}, titulo), fileiras.map((f) =>
        el("div", { class: "portas" + (f.some((s) => s.pasta) ? "" : " baixas") + (f.length === 1 ? " unica" : "") }, f.map((s) => porta(s, ARTES[s.pasta]?.(capas))))));
    })
  );
  if (pessoas.length) {
    const palco = el("div", { class: "palco" });
    const modos = el("div", { class: "modos", role: "group", "aria-label": "Como ver os membros" },
      Object.keys(VISTAS).map((m) => el("button", { "data-m": m, onclick: () => trocar(m) }, VISTAS[m][0])));
    const trocar = (m, guardar = true) => {
      pararPiscina?.();
      pararPiscina = null;
      if (guardar) try { localStorage.setItem("dx-membros", m); } catch { /* sem armazenamento: só não lembra */ }
      modos.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.m === m));
      VISTAS[m][1](palco);
    };
    app.append(el("section", { class: "membros" }, el("div", { class: "cabeca" }, el("h2", {}, "Membros"), modos), palco));
    trocar(vistaSalva(), false);
  }
}

// três jeitos de ver os membros; a escolha fica guardada no navegador
const VISTAS = { bolinhas: ["Bolinhas", verBolinhas], lista: ["Lista", verLista], carrossel: ["Carrossel", verCarrossel] };
function vistaSalva() {
  let m;
  try { m = localStorage.getItem("dx-membros"); } catch { /* segue no padrão */ }
  return VISTAS[m] ? m : matchMedia("(prefers-reduced-motion: reduce)").matches ? "lista" : "bolinhas";
}
const tituloDe = (p) => feitos[p.titulo]?.titulo;
const feitosDe = (p) => new Set(ganhos.filter((g) => g.pessoa === p.id).map((g) => g.feito)).size;
const quantos = (n) => (n ? n + (n === 1 ? " feito" : " feitos") : "Sem feitos ainda");
function verBolinhas(palco) {
  const piscina = el("div", { class: "piscina", "aria-hidden": "true" });
  palco.replaceChildren(piscina, el("ul", { class: "nomes" }, pessoas.map((p) => el("li", {}, el("a", { href: "#/p/" + p.slug }, p.nick)))));
  pararPiscina = ligarPiscina(piscina);
}
function verLista(palco) {
  palco.replaceChildren(paginar("membros", pessoas, (p) =>
    el("li", {}, el("a", { href: "#/p/" + p.slug }, foto(p, 128), el("b", {}, p.nick), el("span", { class: "tit" }, tituloDe(p) || ""), el("span", {}, quantos(feitosDe(p))))), el("ul", { class: "linhas" })));
}
function verCarrossel(palco) {
  const trilho = el("ul", { class: "trilho" }, pessoas.map((p) =>
    el("li", {}, el("a", { href: "#/p/" + p.slug, draggable: "false" }, foto(p, 128), foto(p, 256), el("b", {}, p.nick), el("span", {}, tituloDe(p) || quantos(feitosDe(p)))))));
  const andar = (d) => trilho.scrollBy({ left: d * trilho.clientWidth * 0.8, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  const seta = (d, nome) => el("button", { class: "seta " + (d < 0 ? "volta" : "vai"), "aria-label": nome, onclick: () => andar(d) }, desenho(d < 0 ? "M15 4l-8 8 8 8" : "M9 4l8 8-8 8"));
  const volta = seta(-1, "Voltar"), vai = seta(1, "Avançar");
  palco.replaceChildren(el("div", { class: "carrossel" }, trilho, volta, vai));
  // cada seta some quando não há mais nada daquele lado
  const conferir = () => {
    volta.hidden = trilho.scrollLeft < 8;
    vai.hidden = trilho.scrollLeft > trilho.scrollWidth - trilho.clientWidth - 8;
  };
  trilho.addEventListener("scroll", conferir, { passive: true });
  new ResizeObserver(conferir).observe(trilho);
  // no toque o navegador já arrasta; com o mouse, a gente arrasta
  let ini = null, andou = 0;
  trilho.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse" && e.button === 0) { ini = { x: e.clientX, s: trilho.scrollLeft }; andou = 0; } });
  trilho.addEventListener("pointermove", (e) => {
    if (!ini) return;
    if (!e.buttons) return soltar();
    andou = Math.max(andou, Math.abs(e.clientX - ini.x));
    if (andou > 5) { trilho.classList.add("puxando"); trilho.scrollLeft = ini.s - (e.clientX - ini.x); }
  });
  const soltar = () => { ini = null; trilho.classList.remove("puxando"); };
  trilho.addEventListener("pointerup", soltar);
  trilho.addEventListener("pointerleave", soltar);
  trilho.addEventListener("click", (e) => { if (andou > 5) { e.preventDefault(); andou = 0; } });
}

// membros como bolas: dá para pegar, arremessar e clicar
function ligarPiscina(caixa) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  let W = caixa.clientWidth, H = caixa.clientHeight, vivo = true, visivel = false, solto = false;
  const base = Math.max(27, Math.min(52, W / 19));
  // o nome de quem está embaixo do mouse (ou do dedo): em cima da bolinha e aceso na lista
  const placa = el("b", { class: "nome-bola" });
  placa.hidden = true;
  let alvo = null;
  const mostrar = (b) => {
    alvo?.no.classList.remove("alvo");
    alvo = b;
    placa.hidden = !b;
    if (b) { placa.textContent = b.p.nick; b.no.classList.add("alvo"); seguir(); }
    caixa.parentNode?.querySelectorAll(".nomes a").forEach((a) => a.classList.toggle("aceso", a.getAttribute("href") === "#/p/" + b?.p.slug));
  };
  const seguir = () => {
    const L = placa.offsetWidth / 2 + 8, alto = placa.offsetHeight + 10, cima = alvo.y - alvo.R - alto;
    placa.style.transform = `translate(${Math.max(L, Math.min(W - L, alvo.x)) - L + 8}px,${cima < 6 ? alvo.y + alvo.R + 10 : cima}px)`;
  };
  const bolas = pessoas.map((p, i) => {
    const n = ganhos.filter((g) => g.pessoa === p.id).length;
    const R = base + Math.min(n, 9) * 1.8; // quem tem mais feitos fica maior
    const no = el("div", { class: "bola" }, foto(p, 160));
    no.style.width = no.style.height = R * 2 + "px";
    caixa.append(no);
    const b = { p, no, R, x: R + Math.random() * (W - 2 * R), y: -R - i * 46, vx: (Math.random() - 0.5) * 5, vy: 0, a: 0, pego: false };
    no.addEventListener("pointerenter", () => { if (!alvo?.pego) mostrar(b); });
    no.addEventListener("pointerleave", () => { if (alvo === b) mostrar(null); });
    no.addEventListener("pointerdown", (e) => {
      mostrar(b);
      no.setPointerCapture(e.pointerId);
      Object.assign(b, { pego: true, andou: 0, ex: e.clientX, ey: e.clientY, vx: 0, vy: 0 });
    });
    no.addEventListener("pointermove", (e) => {
      if (!b.pego) return;
      const dx = e.clientX - b.ex, dy = e.clientY - b.ey;
      Object.assign(b, { x: b.x + dx, y: b.y + dy, vx: dx, vy: dy, ex: e.clientX, ey: e.clientY });
      b.andou += Math.abs(dx) + Math.abs(dy);
    });
    const largar = () => (b.pego = false);
    no.addEventListener("pointerup", () => { if (b.pego && b.andou < 6) location.hash = "#/p/" + p.slug; largar(); });
    no.addEventListener("pointercancel", largar);
    return b;
  });
  function passo() {
    for (const b of bolas) {
      if (!b.pego) { b.vy += 0.42; b.vx *= 0.994; b.x += b.vx; b.y += b.vy; }
      if (b.x < b.R) { b.x = b.R; b.vx = Math.abs(b.vx) * 0.7; }
      if (b.x > W - b.R) { b.x = W - b.R; b.vx = -Math.abs(b.vx) * 0.7; }
      if (b.y > H - b.R) { b.y = H - b.R; b.vy = Math.abs(b.vy) < 1 ? 0 : -b.vy * 0.55; b.vx *= 0.97; }
      b.a += b.vx / b.R;
    }
    for (let k = 0; k < 3; k++)
      for (let i = 0; i < bolas.length; i++)
        for (let j = i + 1; j < bolas.length; j++) {
          const a = bolas[i], b = bolas[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, s = a.R + b.R - d;
          if (s <= 0) continue;
          const nx = dx / d, ny = dy / d, pa = a.pego ? 0 : b.pego ? 1 : 0.5;
          a.x -= nx * s * pa; a.y -= ny * s * pa; b.x += nx * s * (1 - pa); b.y += ny * s * (1 - pa);
          const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (v < 0) { const f = v * 0.75; a.vx += f * nx; a.vy += f * ny; b.vx -= f * nx; b.vy -= f * ny; }
        }
    for (const b of bolas) b.no.style.transform = `translate(${b.x - b.R}px,${b.y - b.R}px) rotate(${b.a}rad)`;
    if (alvo) seguir();
  }
  function laco() {
    if (!vivo) return;
    if (visivel && !document.hidden) passo();
    requestAnimationFrame(laco);
  }
  caixa.append(placa);
  passo();
  const olho = new IntersectionObserver(([e]) => (visivel = e.isIntersecting), { threshold: solto ? 0 : 0.25 });
  olho.observe(caixa);
  const medir = () => { W = caixa.clientWidth; H = caixa.clientHeight; };
  addEventListener("resize", medir);
  requestAnimationFrame(laco);
  return () => { vivo = false; olho.disconnect(); removeEventListener("resize", medir); };
}

// ---------- perfil ----------
const PESO = { lendario: 0, epico: 1, raro: 2, comum: 3 };
function carta(f, lista) {
  const det = lista.map((g) => (g.detalhe ? `${g.detalhe} (${g.ano})` : String(g.ano)));
  const c = el("button", { class: "carta " + f.raridade, "aria-pressed": "false", "aria-label": `${f.nome}: ${f.descricao}. ${det.join(", ")}` },
    el("div", { class: "lado frente" }, DESENHOS[f.id] ? desenho(DESENHOS[f.id]) : el("div", { class: "emoji" }, f.icone), el("strong", {}, f.nome), el("span", {}, det[0])),
    el("div", { class: "lado tras" }, el("strong", {}, f.descricao), det.map((d) => el("span", {}, d))));
  const li = el("li", { "data-f": f.id }, c);
  c.addEventListener("click", () => li.classList.toggle("virada", c.getAttribute("aria-pressed") !== "true") ? c.setAttribute("aria-pressed", "true") : c.setAttribute("aria-pressed", "false"));
  c.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    const r = c.parentElement.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    c.classList.add("mexendo");
    c.style.setProperty("--px", x * 100 + "%");
    c.style.setProperty("--py", y * 100 + "%");
    c.style.setProperty("--ry", (x - 0.5) * 26 + "deg");
    c.style.setProperty("--rx", (0.5 - y) * 20 + "deg");
  });
  c.addEventListener("pointerleave", () => {
    c.classList.remove("mexendo");
    for (const k of ["--px", "--py", "--rx", "--ry"]) c.style.removeProperty(k);
  });
  return li;
}
// ordem escolhida pela pessoa; o que ela ainda não organizou entra no fim
function separar(p, ids) {
  const guardados = (p.guardados || []).filter((i) => ids.includes(i));
  const vitrine = (p.vitrine || []).filter((i) => ids.includes(i) && !guardados.includes(i));
  return { guardados, vitrine: [...vitrine, ...ids.filter((i) => !vitrine.includes(i) && !guardados.includes(i))] };
}
const VOLTAR = "M12 20V5M6 11l6-6 6 6";

// inventário: arrasta para organizar, lixinho para guardar
function inventario(p, meus, { vitrine, guardados }) {
  const cima = el("ul", { class: "cartas", "aria-label": "Feitos no perfil" });
  const baixo = el("ul", { class: "cartas guardados", "aria-label": "Feitos guardados" });
  const dica = el("p", {}, "Arraste uma carta para cá, ou clique nela e depois no lixinho.");
  const ids = (ul) => [...ul.children].map((li) => li.dataset.f);
  const arrumar = () => {
    dica.hidden = baixo.children.length > 0;
    for (const li of [...cima.children, ...baixo.children]) {
      const fora = li.parentElement === baixo, b = li.querySelector(".lixo"), nome = feitos[li.dataset.f].nome;
      b.replaceChildren(desenho(fora ? VOLTAR : LIXO));
      b.setAttribute("aria-label", fora ? `Mostrar ${nome} no perfil` : `Tirar ${nome} do perfil`);
      if (fora) { li.classList.remove("virada"); li.querySelector(".carta").setAttribute("aria-pressed", "false"); }
    }
  };
  // um salvamento por vez, sempre com a arrumação mais recente
  let salvando = false, denovo = false;
  async function salvar() {
    arrumar();
    p.vitrine = ids(cima);
    p.guardados = ids(baixo);
    if (salvando) return (denovo = true);
    salvando = true;
    try {
      do { denovo = false; await chamar("dx_salvar_vitrine", { p_vitrine: p.vitrine, p_guardados: p.guardados }); } while (denovo);
    } catch (e) { toast("Não salvou: " + e.message); }
    salvando = false;
  }
  const mover = (li, fn) => { const antes = medidas(); fn(); deslizar(antes, li); };
  const medidas = () => new Map([...cima.children, ...baixo.children].map((l) => [l, l.getBoundingClientRect()]));
  function deslizar(antes, menos) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const [l, a] of antes) {
      if (l === menos) continue;
      const d = l.getBoundingClientRect(), x = a.left - d.left, y = a.top - d.top;
      if (x || y) l.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: "none" }], { duration: 230, easing: "cubic-bezier(.2,.8,.2,1)" });
    }
  }
  for (const [ul, l] of [[cima, vitrine], [baixo, guardados]]) for (const i of l) {
    const li = carta(feitos[i], meus[i]), c = li.querySelector(".carta");
    li.append(el("button", { type: "button", class: "lixo", onclick: () => {
      const guardar = li.parentElement === cima;
      mover(li, () => (guardar ? baixo : cima).append(li));
      salvar();
      toast(guardar ? "Guardado. Você pode mostrar de novo quando quiser" : "De volta ao perfil");
    } }));
    // no teclado: Shift + setas muda a posição
    c.addEventListener("keydown", (e) => {
      const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key], viz = d && (d < 0 ? li.previousElementSibling : li.nextElementSibling);
      if (!e.shiftKey || !viz) return;
      e.preventDefault();
      mover(null, () => (d < 0 ? viz.before(li) : viz.after(li)));
      c.focus();
      salvar();
    });
    arrastar(li, c, { aoMover: (x, y) => encaixar(li, x, y), aoSoltar: salvar });
    ul.append(li);
  }
  function encaixar(li, x, y) {
    const alvo = document.elementFromPoint(x, y), outro = alvo?.closest(".inventario .cartas > li"), ul = alvo?.closest(".inventario .cartas") || (alvo?.closest(".guarda") && baixo);
    if (outro === li || (!outro && (!ul || ul === li.parentElement))) return;
    if (outro?.getAnimations().length) return; // ainda está deslizando
    mover(li, () => {
      if (!outro) return ul.append(li);
      const depois = outro.parentElement === li.parentElement && li.compareDocumentPosition(outro) & Node.DOCUMENT_POSITION_FOLLOWING;
      depois ? outro.after(li) : outro.before(li);
    });
  }
  arrumar();
  return el("div", { class: "inventario" }, cima, el("section", { class: "guarda" }, el("h2", {}, "Guardados"), dica, baixo));
}

// catálogo: tudo o que existe e quem já ganhou
function catalogo(slug) {
  const p = pessoas.find((x) => x.slug === slug) || pessoas.find((x) => x.id === eu?.id);
  const lista = Object.values(feitos).sort((a, b) => PESO[a.raridade] - PESO[b.raridade] || a.ordem - b.ordem);
  const donos = (f) => { const s = new Set(ganhos.filter((g) => g.feito === f.id).map((g) => g.pessoa)); return pessoas.filter((x) => s.has(x.id)); };
  const tem = p ? lista.filter((f) => donos(f).includes(p)).length : 0;
  app.replaceChildren(el("div", { class: "catalogo" },
    el("h1", {}, "Todos os feitos"),
    p && el("p", {}, el("a", { href: "#/p/" + p.slug }, p.id === eu?.id ? `Você tem ${tem} de ${lista.length}` : `${p.nick} tem ${tem} de ${lista.length}`)),
    el("ul", {}, lista.map((f) => {
      const d = donos(f);
      return el("li", { class: p && !d.includes(p) && "falta" },
        el("div", { class: "mini " + f.raridade, "aria-hidden": "true" }, el("div", { class: "lado frente" }, DESENHOS[f.id] ? desenho(DESENHOS[f.id]) : el("div", { class: "emoji" }, f.icone))),
        el("div", {}, el("b", {}, f.nome), el("p", {}, f.descricao), el("div", { class: "donos" }, d.length
          ? d.map((x) => el("a", { href: "#/p/" + x.slug, title: x.nick, "aria-label": x.nick, class: x === p && "eu-tenho" }, foto(x, 64)))
          : el("span", {}, "Ninguém tem ainda"))));
    }))));
}
function perfil(slug) {
  // quem está escondido da lista ainda vê o próprio perfil
  const escondido = eu?.slug === slug && !eu.visivel;
  const p = pessoas.find((x) => x.slug === slug) || (escondido ? { ...eu, bio: "", jogo: "" } : null);
  if (!p) return app.replaceChildren(el("div", { class: "admin" }, el("div", {}, el("h2", {}, "Esse perfil não existe"), el("p", {}, "O link pode estar errado ou a pessoa ainda não entrou no site."), el("a", { class: "bt", href: "#/" }, "Ver os membros"))));
  const meus = Object.groupBy ? Object.groupBy(ganhos.filter((g) => g.pessoa === p.id), (g) => g.feito) : ganhos.filter((g) => g.pessoa === p.id).reduce((o, g) => ((o[g.feito] ||= []).push(g), o), {});
  const ids = Object.keys(meus).filter((i) => feitos[i]).sort((a, b) => PESO[feitos[a].raridade] - PESO[feitos[b].raridade] || feitos[a].ordem - feitos[b].ordem);
  const meu = eu?.id === p.id;
  const partes = separar(p, ids), zer = el("section", { class: "zerou-topo" }), foi = el("section", { class: "foi" });
  app.replaceChildren(el("article", { class: "perfil" },
    el("div", { class: "faixa", "aria-hidden": "true" }, foto(p, 128)),
    el("div", { class: "quem" }, foto(p, 512),
      el("div", {}, el("h1", {}, p.nick), p.titulo && feitos[p.titulo] && el("p", { class: "titulo" }, feitos[p.titulo].titulo)),
      meu && el("span", { class: "linha" }, !escondido && el("button", { class: "bt", onclick: () => editar(p, ids) }, "Editar perfil"))),
    escondido && el("div", { class: "sobre" }, el("p", {}, "Este perfil está escondido. Só você vê.")),
    !escondido && jogandoDe(p),
    (p.bio || p.jogo) && el("div", { class: "sobre" }, p.bio && el("p", {}, p.bio), p.jogo && el("p", { class: "jogo" }, "Jogo favorito: " + p.jogo)),
    el("div", { class: "feitos-topo" }, el("h2", {}, "Feitos"), el("a", { class: "bt vazio", href: "#/feitos/" + p.slug }, "Ver todos os feitos")),
    ids.length ? (meu && !escondido ? inventario(p, meus, partes) : el("ul", { class: "cartas", "aria-label": "Feitos" }, partes.vitrine.map((i) => carta(feitos[i], meus[i]))))
      : el("p", { class: "vazio-msg" }, meu ? "Você ainda não tem feitos. Entre no próximo Amigo Oculto ou faça o ProvEx." : "Ainda sem feitos."),
    foi, zer));
  eventosNoPerfil(p, foi);
  zeradosNoPerfil(p, zer);
}
function editar(p, ids) {
  const j = $("#janela");
  const bio = el("textarea", { maxlength: 200 });
  bio.value = p.bio;
  const jogo = el("input", { maxlength: 80, value: p.jogo });
  const tit = el("select", {}, el("option", { value: "" }, "Sem título"), ids.filter((i) => feitos[i].titulo).map((i) => el("option", { value: i, selected: p.titulo === i }, feitos[i].titulo)));
  const ok = el("button", { class: "bt" }, "Salvar");
  j.replaceChildren(el("form", { onsubmit: (e) => {
    e.preventDefault();
    tentar(ok, async () => {
      await chamar("dx_salvar_perfil", { p_bio: bio.value, p_jogo: jogo.value, p_titulo: tit.value });
      await carregar();
      j.close();
      render();
      toast("Perfil salvo");
    });
  } }, el("label", {}, "Título", tit), el("label", {}, "Bio", bio), el("label", {}, "Jogo favorito", jogo),
    decisao(ok, null, el("button", { class: "bt vazio", type: "button", onclick: () => j.close() }, "Cancelar"))));
  j.showModal();
}

// ---------- admin ----------
function admin() {
  if (!eu?.admin) { if (eu) zoar(); return app.replaceChildren(el("p", { class: "vazio-msg admin" }, eu ? "Boa tentativa kkkkk. Essa parte é só do admin." : "Essa parte é só do admin. Se for você, entre com o Discord.")); }
  const opc = (l, v, t) => l.map((x) => el("option", { value: x[v] }, x[t]));
  const todos = Object.values(feitos).sort((a, b) => a.ordem - b.ordem);
  const conferir = el("button", { class: "bt", onclick: () => tentar(conferir, async () => {
    const n = await chamar("dx_conferir_feitos");
    await carregar();
    toast(n ? `${n} feitos novos` : "Nenhum feito novo");
  }) }, "Conferir feitos agora");
  const quem = el("select", {}, opc(pessoas, "id", "nick")), qual = el("select", {}, opc(todos, "id", "nome"));
  const ano = el("input", { type: "number", min: 2020, max: 2100, value: new Date().getFullYear() }), det = el("input", { maxlength: 140 });
  const dar = el("button", { class: "bt" }, "Dar feito");
  const nome = el("input", { maxlength: 40, required: true }), desc = el("input", { maxlength: 160 }), ico = el("input", { maxlength: 8, value: "🏅" }), tit = el("input", { maxlength: 40 });
  const rar = el("select", {}, [["comum", "Comum"], ["raro", "Raro"], ["epico", "Épico"], ["lendario", "Lendário"]].map(([v, t]) => el("option", { value: v }, t)));
  const criar = el("button", { class: "bt" }, "Criar feito");
  const bots = el("section", {}), contas = el("section", {});
  // o principal no meio; ao lado, janelas menores (padrão dos painéis do site)
  app.replaceChildren(el("div", { class: "admin duas" },
    el("div", { class: "meio" }, el("section", {}, el("h2", {}, "Dar um feito"), el("form", { onsubmit: (e) => {
      e.preventDefault();
      tentar(dar, async () => { await chamar("dx_dar_feito", { p_feito: qual.value, p_pessoa: quem.value, p_ano: +ano.value, p_detalhe: det.value }); await carregar(); toast("Feito entregue"); });
    } }, el("label", {}, "Pessoa", quem), el("label", {}, "Feito", qual), el("label", {}, "Ano", ano), el("label", {}, "Detalhe", det), decisao(dar))), painelEventos(), contas),
    el("aside", {}, el("section", {}, el("h2", {}, "Feitos automáticos"), conferir), el("section", {}, el("h2", {}, "Criar um feito"), el("form", { onsubmit: (e) => {
      e.preventDefault();
      const id = nome.value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
      if (feitos[id]) return toast("Já existe um feito com esse nome");
      tentar(criar, async () => { await chamar("dx_salvar_feito", { p_id: id, p_nome: nome.value, p_descricao: desc.value, p_icone: ico.value, p_raridade: rar.value, p_secao: "comunidade", p_titulo: tit.value }); await carregar(); render(); toast("Feito criado"); });
    } }, el("label", {}, "Nome", nome), el("label", {}, "Como se ganha", desc), el("label", {}, "Emoji", ico), el("label", {}, "Raridade", rar), el("label", {}, "Título no perfil (opcional)", tit), decisao(criar))), bots)));
  painelBots(bots, contas);
}

// ---------- rotas ----------
const rota = () => location.hash.replace(/^#\/?/, "").split("?")[0].split("/");
function render() {
  // o retorno do login chega em #access_token=...; o supabase cuida dele
  const [r, x] = rota();
  if (r === "awards") return location.replace("awards/"); // endereço antigo
  // a foto do topo, em qualquer página, aponta para cá
  if (r === "eu") return eu ? location.replace("#/p/" + eu.slug) : location.replace("#/");
  mexido = false;
  pararPiscina?.();
  pararPiscina = null;
  const nome = r === "p" ? "perfil" : ["admin", "feitos", "familias", "config"].includes(r) ? r : "inicio";
  document.body.dataset.rota = nome;
  document.title = nome === "perfil" ? (pessoas.find((p) => p.slug === x)?.nick || "Perfil") + " no DiEx" : "DiEx";
  dispatchEvent(new Event("rota"));
  if (nome === "perfil") perfil(x);
  else if (nome === "admin") admin();
  else if (nome === "feitos") catalogo(x);
  else if (nome === "familias") familias();
  else if (nome === "config") configuracoes();
  else inicio();
}
// alguém entrou, mudou o perfil ou ganhou um feito: busca e só redesenha se mudou mesmo
let espera, mexido = false;
app.addEventListener("input", () => (mexido = true));
const agendar = (ms) => { espera ??= setTimeout(() => { espera = null; sincronizar(); }, ms); };
async function sincronizar() {
  const retrato = () => JSON.stringify([pessoas, feitos, ganhos]);
  const ocupado = () => mexido || $("#janela")?.open || document.documentElement.matches(".arrastando");
  if (document.hidden) return;
  if (ocupado()) return agendar(3000);
  const antes = retrato(), aqui = location.hash;
  try { await carregar(); } catch { return; }
  if (antes === retrato() || location.hash !== aqui) return;
  if (ocupado()) return; // os dados já estão certos; a tela muda na próxima
  const y = scrollY;
  render();
  scrollTo(0, y);
}
function aoVivo() {
  let ligou = false;
  sb.channel("dx_aovivo").on("postgres_changes", { event: "UPDATE", schema: "public", table: "dx_pulso", filter: "tema=eq.dx" }, () => agendar(1500))
    .subscribe((s) => { if (s === "SUBSCRIBED") { if (ligou) agendar(100); ligou = true; } });
  document.addEventListener("visibilitychange", () => !document.hidden && agendar(300));
}
// lives e jogo do momento: confere a cada 2 minutos, só com a página à vista, e troca só esse pedaço
setInterval(async () => {
  const velho = $("#atividade");
  if (document.hidden || !velho) return;
  const antes = JSON.stringify(ativ);
  await buscarAtividade().catch(() => {});
  if (!velho.isConnected) return;
  velho.replaceWith(aoVivoAgora());
  $(".destaque")?.replaceWith(destaque());
  const px = $(".proximos"), novo = antes !== JSON.stringify(ativ) && proximosEventos();
  if (px && novo) px.replaceWith(novo);
}, 120000);
addEventListener("hashchange", () => { render(); scrollTo(0, 0); app.focus({ preventScroll: true }); });
(async () => {
  conta(null);
  const { data } = await sb.auth.getSession();
  await identificar(data.session);
  await carregar();
  voltouDaFoto();
  render();
  aoVivo();
})().finally(() => window.fimCarregamento());
