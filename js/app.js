"use strict";
let pessoas = [];
let feitos = {};
let ganhos = [];
let pararPiscina = null;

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
  const [p, f, g] = await Promise.all([
    gente(",vitrine,guardados").then((r) => (r.error ? gente("") : r)),
    sb.from("dx_feitos").select("*"),
    sb.from("dx_ganhos").select("*").order("ano", { ascending: false }),
  ]);
  pessoas = p.data || [];
  feitos = Object.fromEntries((f.data || []).map((x) => [x.id, x]));
  ganhos = g.data || [];
}
// ---------- início ----------
const CAPAS = ["2025-dragao", "2025-kamurakun", "2024-arthasex", "2024-lironai", "2025-alazard", "2025-fran", "2024-kamurakun", "2025-arthasex", "2024-alazard", "2025-robs", "2024-unundark", "2024-robs"];
function inicio() {
  const primeiro = ganhos.find((g) => g.feito === "primeiro-a-zerar");
  const dono = primeiro && pessoas.find((p) => p.id === primeiro.pessoa);
  const capas = el("div", { class: "capas", "aria-hidden": "true" }, [...CAPAS, ...CAPAS.slice(0, 8)].map((c) => el("img", { src: `amigo-oculto/img/historico/${c}-capa.webp`, alt: "", loading: "lazy" })));
  capas.querySelectorAll("img").forEach((i) => i.addEventListener("error", () => i.remove()));
  app.replaceChildren(
    el("section", { class: "capa" },
      el("h1", {}, "DiEx"),
      el("div", { class: "emb" }, el("img", { src: "img/embaixadora.webp", alt: "A embaixadora do DiEx" })),
      el("div", { class: "agora" },
        dono && el("a", { href: "#/p/" + dono.slug }, `${dono.nick} já zerou ${primeiro.detalhe}. E você?`),
        el("a", { class: "bt", href: "amigo-oculto/", style: null }, "Ver o Amigo Oculto"))),
    el("section", { class: "portas", "aria-label": "Seções" },
      el("a", { class: "porta", href: "awards/" }, el("img", { class: "arte", src: "img/trofeu.webp", alt: "", loading: "lazy" }), el("h2", {}, "Awards")),
      el("a", { class: "porta", href: "amigo-oculto/" }, capas, el("h2", {}, "Amigo Oculto")),
      el("a", { class: "porta", href: "provex/" }, el("div", { class: "nota", "aria-hidden": "true" }, "10"), el("h2", {}, "ProvEx")))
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
  app.append(rodape());
}
const rodape = () => el("footer", {}, "Feito por ArthasEx para o DiEx.");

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
  palco.replaceChildren(el("ul", { class: "linhas" }, pessoas.map((p) =>
    el("li", {}, el("a", { href: "#/p/" + p.slug }, foto(p, 128), el("b", {}, p.nick), el("span", { class: "tit" }, tituloDe(p) || ""), el("span", {}, quantos(feitosDe(p))))))));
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
  const bolas = pessoas.map((p, i) => {
    const n = ganhos.filter((g) => g.pessoa === p.id).length;
    const R = base + Math.min(n, 9) * 1.8; // quem tem mais feitos fica maior
    const no = el("div", { class: "bola", title: p.nick }, foto(p, 160));
    no.style.width = no.style.height = R * 2 + "px";
    caixa.append(no);
    const b = { p, no, R, x: R + Math.random() * (W - 2 * R), y: -R - i * 46, vx: (Math.random() - 0.5) * 5, vy: 0, a: 0, pego: false };
    no.addEventListener("pointerdown", (e) => {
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
  }
  function laco() {
    if (!vivo) return;
    if (visivel && !document.hidden) passo();
    requestAnimationFrame(laco);
  }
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
const LIXO = "M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13M10.5 11v5M13.5 11v5", VOLTAR = "M12 20V5M6 11l6-6 6 6";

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
    arrastavel(li, c);
    ul.append(li);
  }
  function arrastavel(li, c) {
    let ini = null, voo = null, espera, y = 0, x = 0, rolar, arrastou = false;
    const comecar = () => {
      const r = li.getBoundingClientRect();
      ini.dx = ini.x - r.left; ini.dy = ini.y - r.top;
      voo = li.cloneNode(true);
      voo.classList.remove("virada");
      voo.classList.add("voando");
      voo.querySelector(".carta").setAttribute("aria-pressed", "false");
      voo.style.width = r.width + "px";
      li.parentElement.parentElement.closest(".perfil").append(voo);
      li.classList.add("vaga");
      document.documentElement.classList.add("arrastando");
      arrastou = true;
      seguir();
      rolar = setInterval(() => { const v = y < 90 ? -14 : y > innerHeight - 90 ? 14 : 0; if (v) { scrollBy(0, v); encaixar(); } }, 16);
    };
    const seguir = () => (voo.style.transform = `translate(${x - ini.dx}px,${y - ini.dy}px) rotate(3deg)`);
    const encaixar = () => {
      const alvo = document.elementFromPoint(x, y), outro = alvo?.closest(".inventario .cartas > li"), ul = alvo?.closest(".inventario .cartas") || (alvo?.closest(".guarda") && baixo);
      if (outro === li || (!outro && (!ul || ul === li.parentElement))) return;
      if (outro?.getAnimations().length) return; // ainda está deslizando
      mover(li, () => {
        if (!outro) return ul.append(li);
        const depois = outro.parentElement === li.parentElement && li.compareDocumentPosition(outro) & Node.DOCUMENT_POSITION_FOLLOWING;
        depois ? outro.after(li) : outro.before(li);
      });
    };
    const mexer = (e) => {
      if (e.pointerId !== ini?.id) return;
      x = e.clientX; y = e.clientY;
      if (!voo) {
        const longe = Math.hypot(x - ini.x, y - ini.y) > 7;
        if (longe && ini.toque) return acabar(); // era rolagem da página
        if (!longe || ini.toque) return;
        comecar();
      }
      seguir();
      encaixar();
    };
    const acabar = () => {
      clearTimeout(espera);
      clearInterval(rolar);
      removeEventListener("pointermove", mexer);
      removeEventListener("pointerup", acabar);
      removeEventListener("pointercancel", acabar);
      if (voo) {
        voo.remove();
        li.classList.remove("vaga");
        document.documentElement.classList.remove("arrastando");
        salvar();
      }
      voo = ini = null;
    };
    c.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || ini) return;
      arrastou = false;
      x = e.clientX; y = e.clientY;
      ini = { id: e.pointerId, x, y, toque: e.pointerType !== "mouse" };
      if (ini.toque) espera = setTimeout(comecar, 320); // no celular, segurar a carta
      addEventListener("pointermove", mexer);
      addEventListener("pointerup", acabar);
      addEventListener("pointercancel", acabar);
    });
    li.addEventListener("touchmove", (e) => voo && e.preventDefault(), { passive: false });
    c.addEventListener("contextmenu", (e) => arrastou && e.preventDefault());
    c.addEventListener("dragstart", (e) => e.preventDefault());
    // soltar depois de arrastar não vira a carta
    c.addEventListener("click", (e) => { if (arrastou) { e.stopImmediatePropagation(); arrastou = false; } }, true);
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
  const partes = separar(p, ids);
  app.replaceChildren(el("article", { class: "perfil" },
    el("div", { class: "faixa", "aria-hidden": "true" }, foto(p, 128)),
    el("div", { class: "quem" }, foto(p, 512),
      el("div", {}, el("h1", {}, p.nick), p.titulo && feitos[p.titulo] && el("p", { class: "titulo" }, feitos[p.titulo].titulo)),
      meu && el("span", { class: "linha" }, !escondido && el("button", { class: "bt", onclick: () => editar(p, ids) }, "Editar perfil"))),
    escondido && el("div", { class: "sobre" }, el("p", {}, "Este perfil está escondido. Só você vê.")),
    (p.bio || p.jogo) && el("div", { class: "sobre" }, p.bio && el("p", {}, p.bio), p.jogo && el("p", { class: "jogo" }, "Jogo favorito: " + p.jogo)),
    el("div", { class: "feitos-topo" }, el("h2", {}, "Feitos"), el("a", { class: "bt vazio", href: "#/feitos/" + p.slug }, "Ver todos os feitos")),
    ids.length ? (meu && !escondido ? inventario(p, meus, partes) : el("ul", { class: "cartas", "aria-label": "Feitos" }, partes.vitrine.map((i) => carta(feitos[i], meus[i]))))
      : el("p", { class: "vazio-msg" }, meu ? "Você ainda não tem feitos. Entre no próximo Amigo Oculto ou faça o ProvEx." : "Ainda sem feitos.")));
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
    el("div", { class: "linha" }, ok, el("button", { class: "bt vazio", type: "button", onclick: () => j.close() }, "Cancelar"))));
  j.showModal();
}

// ---------- admin ----------
function admin() {
  if (!eu?.admin) return app.replaceChildren(el("p", { class: "vazio-msg admin" }, "Essa parte é só do admin."));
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
  app.replaceChildren(el("div", { class: "admin" },
    el("section", {}, el("h2", {}, "Feitos automáticos"), conferir),
    el("section", {}, el("h2", {}, "Dar um feito"), el("form", { onsubmit: (e) => {
      e.preventDefault();
      tentar(dar, async () => { await chamar("dx_dar_feito", { p_feito: qual.value, p_pessoa: quem.value, p_ano: +ano.value, p_detalhe: det.value }); await carregar(); toast("Feito entregue"); });
    } }, el("label", {}, "Pessoa", quem), el("label", {}, "Feito", qual), el("label", {}, "Ano", ano), el("label", {}, "Detalhe", det), dar)),
    el("section", {}, el("h2", {}, "Criar um feito"), el("form", { onsubmit: (e) => {
      e.preventDefault();
      const id = nome.value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
      if (feitos[id]) return toast("Já existe um feito com esse nome");
      tentar(criar, async () => { await chamar("dx_salvar_feito", { p_id: id, p_nome: nome.value, p_descricao: desc.value, p_icone: ico.value, p_raridade: rar.value, p_secao: "comunidade", p_titulo: tit.value }); await carregar(); render(); toast("Feito criado"); });
    } }, el("label", {}, "Nome", nome), el("label", {}, "Como se ganha", desc), el("label", {}, "Emoji", ico), el("label", {}, "Raridade", rar), el("label", {}, "Título no perfil (opcional)", tit), criar))));
}

// ---------- rotas ----------
const rota = () => location.hash.replace(/^#\/?/, "").split("?")[0].split("/");
function render() {
  // o retorno do login chega em #access_token=...; o supabase cuida dele
  const [r, x] = rota();
  if (r === "awards") return location.replace("awards/"); // endereço antigo
  // a foto do topo, em qualquer página, aponta para cá
  if (r === "eu") return eu ? location.replace("#/p/" + eu.slug) : location.replace("#/");
  pararPiscina?.();
  pararPiscina = null;
  const nome = r === "p" ? "perfil" : ["admin", "feitos"].includes(r) ? r : "inicio";
  document.body.dataset.rota = nome;
  document.title = nome === "perfil" ? (pessoas.find((p) => p.slug === x)?.nick || "Perfil") + " no DiEx" : "DiEx";
  dispatchEvent(new Event("rota"));
  if (nome === "perfil") perfil(x);
  else if (nome === "admin") admin();
  else if (nome === "feitos") catalogo(x);
  else inicio();
}
addEventListener("hashchange", () => { render(); scrollTo(0, 0); app.focus({ preventScroll: true }); });
(async () => {
  conta(null);
  const { data } = await sb.auth.getSession();
  await identificar(data.session);
  await carregar();
  render();
})().finally(() => window.fimCarregamento());
