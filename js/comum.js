"use strict";
// Usado pela página inicial e pelo Awards: conexão, login e pecinhas de tela.
// chave publishable: pública de propósito; quem protege os dados são as regras do banco
const SUPA_URL = "https://rydvehgbtjnfbrxffamu.supabase.co";
const SUPA_KEY = "sb_publishable_cjgE7h2DKXNn7v4zriGKGQ_PNUsOjP5";
const RAIZ = new URL("..", document.currentScript.src).pathname; // pasta principal do site

const $ = (s) => document.querySelector(s);
const app = $("#app");
const sb = window.supabase.createClient(SUPA_URL, SUPA_KEY);
let eu = null;

// ---------- utilidades ----------
function el(tag, props = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else if (k === "class") n.className = v;
    else n.setAttribute(k, v === true ? "" : v);
  }
  n.append(...filhos.flat().filter((f) => f != null && f !== false));
  return n;
}
function desenho(d) {
  const ns = "http://www.w3.org/2000/svg";
  const s = document.createElementNS(ns, "svg");
  const p = document.createElementNS(ns, "path");
  const at = { viewBox: "0 0 24 24", fill: "none", "stroke-width": "1.2", "stroke-linecap": "round", "stroke-linejoin": "round", class: "desenho", "aria-hidden": "true" };
  for (const k in at) s.setAttribute(k, at[k]);
  p.setAttribute("d", d);
  s.append(p);
  return s;
}
function foto(p, tam = 256) {
  const ok = /^https:\/\/cdn\.discordapp\.com\/(avatars|embed)\//.test(p?.avatar || "");
  const src = ok ? p.avatar + (p.avatar.includes("/embed/") ? "" : "?size=" + tam) : RAIZ + "img/icone-180.png";
  const i = el("img", { class: "foto", src, alt: "", draggable: "false" });
  i.addEventListener("error", () => (i.src = RAIZ + "img/icone-180.png"), { once: true });
  return i;
}
let tempoToast;
function toast(t) {
  $("#toast").textContent = t;
  $("#toast").classList.add("on");
  clearTimeout(tempoToast);
  tempoToast = setTimeout(() => $("#toast").classList.remove("on"), 3200);
}
async function chamar(fn, args) {
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data;
}
async function tentar(bt, fn) {
  bt.disabled = true;
  try { await fn(); } catch (e) { toast(e.message || "Não deu certo. Tente de novo."); }
  bt.disabled = false;
}

// ---------- login ----------
async function identificar(sessao) {
  eu = null;
  if (sessao) try { eu = await chamar("dx_entrar"); } catch { /* o site segue aberto para leitura */ }
  // evento com organizador próprio: ali ele tem o painel, mesmo sem ser admin do site
  if (eu && window.EVENTO?.organiza) eu.admin = !!(await chamar(EVENTO.organiza).catch(() => false));
  conta(sessao);
}
const entrar = () =>
  sb.auth.signInWithOAuth({ provider: "discord", options: { redirectTo: location.origin + location.pathname, scopes: "identify" } });
async function sair() {
  try { await sb.auth.signOut({ scope: "local" }); } catch { /* sem conexão: volta para o início do mesmo jeito */ }
  location.replace(RAIZ);
}
let sessaoAtual = null;
function conta(sessao = sessaoAtual) {
  sessaoAtual = sessao;
  desenharTopo({ logado: !!sessao, nick: eu?.nick, avatar: eu?.avatar, admin: eu?.admin, noAdmin: /^#\/admin/.test(location.hash), entrar, sair });
}
addEventListener("hashchange", () => conta());

const LIXO = "M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13M10.5 11v5M13.5 11v5";
// Arrastar um elemento com o mouse ou, no toque, segurando um instante.
// aoMover(x, y) roda enquanto arrasta; aoSoltar(x, y) no fim (sem coordenadas se foi cancelado).
function arrastar(no, alca, { aoPegar, aoMover, aoSoltar }) {
  let ini = null, voo = null, espera, x = 0, y = 0, rolar, arrastou = false;
  const comecar = () => {
    const r = no.getBoundingClientRect();
    ini.dx = ini.x - r.left; ini.dy = ini.y - r.top;
    voo = no.cloneNode(true);
    voo.classList.remove("virada");
    voo.classList.add("voando");
    voo.querySelector("[aria-pressed]")?.setAttribute("aria-pressed", "false");
    voo.style.width = r.width + "px";
    app.append(voo);
    no.classList.add("vaga");
    document.documentElement.classList.add("arrastando");
    arrastou = true;
    aoPegar?.();
    seguir();
    rolar = setInterval(() => {
      const v = y < 70 ? -12 : y > innerHeight - 70 ? 12 : 0;
      if (!v || pertoDaLixeira()) return;
      scrollBy(0, v);
      aoMover(x, y);
    }, 16);
  };
  // indo para a lixeira a página fica parada
  const pertoDaLixeira = () => {
    const r = document.querySelector(".lixeira")?.getBoundingClientRect();
    return !!r?.width && x > r.left - 110 && x < r.right + 110 && y > r.top - 60;
  };
  const seguir = () => (voo.style.transform = `translate(${x - ini.dx}px,${y - ini.dy}px) rotate(3deg)`);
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
    aoMover(x, y);
  };
  const acabar = (e) => {
    clearTimeout(espera);
    clearInterval(rolar);
    removeEventListener("pointermove", mexer);
    removeEventListener("pointerup", acabar);
    removeEventListener("pointercancel", acabar);
    const foi = !!voo;
    voo?.remove();
    voo = ini = null;
    if (!foi) return;
    no.classList.remove("vaga");
    document.documentElement.classList.remove("arrastando");
    e?.type === "pointerup" ? aoSoltar(x, y) : aoSoltar();
  };
  alca.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || ini) return;
    arrastou = false;
    x = e.clientX; y = e.clientY;
    ini = { id: e.pointerId, x, y, toque: e.pointerType !== "mouse" };
    if (ini.toque) espera = setTimeout(comecar, 320);
    addEventListener("pointermove", mexer);
    addEventListener("pointerup", acabar);
    addEventListener("pointercancel", acabar);
  });
  no.addEventListener("touchmove", (e) => voo && e.preventDefault(), { passive: false });
  alca.addEventListener("contextmenu", (e) => arrastou && e.preventDefault());
  alca.addEventListener("dragstart", (e) => e.preventDefault());
  // soltar depois de arrastar não conta como clique
  alca.addEventListener("click", (e) => { if (arrastou) { e.stopImmediatePropagation(); arrastou = false; } }, true);
}

// excluir à esquerda; cancelar e salvar à direita (css/botoes.css)
function decisao(salvar, excluir, ...cancelar) {
  salvar.classList.add("salva");
  excluir?.classList.add("exclui");
  cancelar = cancelar.filter(Boolean);
  cancelar.forEach((c) => c.classList.add("cancela"));
  return el("div", { class: "decisao" }, salvar, excluir, cancelar);
}

// Lista de pessoas em páginas: 5 por vez, com setas ou arrastando para o lado. Só monta (e baixa a foto de) quem está na tela.
// As opções de quantidade aparecem conforme a lista cresce; a última é sempre "Todos".
const paginaDe = {};
function paginar(chave, itens, montar, lista) {
  const guardado = "dx-por-pagina", total = itens.length, passos = [5, 10, 50, 100].filter((n) => n < total);
  if (!passos.length) { lista.append(...itens.map(montar)); return lista; }
  let por = 5;
  try { por = +localStorage.getItem(guardado) || 5; } catch {}
  if (!passos.includes(por)) por = por >= total ? Infinity : 5;
  let pag = paginaDe[chave] || 0;
  const conta = el("span", { "aria-live": "polite" }), modos = el("div", { class: "seg", role: "group", "aria-label": "Quantas pessoas mostrar" });
  const seta = (nome, d, k) => el("button", { type: "button", class: "seta-pag", "aria-label": nome, onclick: () => ir(pag + k) }, desenho(d));
  const volta = seta("Anteriores", "M15 4l-8 8 8 8", -1), vai = seta("Próximas", "M9 4l8 8-8 8", 1), nums = el("div", { class: "nums-pag" }), setas = el("nav", { class: "setas-pag", "aria-label": "Páginas" }, volta, nums, vai);
  const ultima = () => (por === Infinity ? 0 : Math.ceil(total / por) - 1);
  function mostrar(lado) {
    pag = paginaDe[chave] = Math.max(0, Math.min(pag, ultima()));
    const ini = por === Infinity ? 0 : pag * por, fim = Math.min(total, ini + por);
    // a última página é menor: mantém a altura para as setas não pularem
    lista.style.minHeight = lado && lista.children.length === por ? lista.offsetHeight + "px" : lado ? lista.style.minHeight : "";
    lista.replaceChildren(...itens.slice(ini, fim).map((x, i) => montar(x, ini + i)));
    if (lado && !matchMedia("(prefers-reduced-motion: reduce)").matches) lista.animate([{ translate: lado * 40 + "px 0", opacity: 0 }, {}], { duration: 220, easing: "ease-out" });
    conta.textContent = `${ini + 1} a ${fim} de ${total}`;
    // 1 2 3 4; com muitas páginas, 1 2 3 4 … 20 ou 1 … 9 10 11 … 20
    const u = ultima(), de = Math.min(pag - 1, u - 3), ate = Math.max(pag + 1, 3);
    const perto = [...Array(u + 1).keys()].filter((n) => u < 6 || n === 0 || n === u || (n >= de && n <= ate));
    nums.replaceChildren(...perto.flatMap((n, i) => [i && n - perto[i - 1] > 1 ? el("span", { "aria-hidden": "true" }, "…") : null,
      el("button", { type: "button", "aria-label": "Página " + (n + 1), "aria-current": n === pag && "page", onclick: () => n !== pag && ir(n) }, String(n + 1))]).filter(Boolean));
    volta.disabled = pag === 0;
    vai.disabled = pag === ultima();
    setas.hidden = por === Infinity;
    modos.replaceChildren(...[...passos, Infinity].map((n) => el("button", { type: "button", "aria-pressed": String(n === por), onclick: () => {
      pag = por === Infinity || n === Infinity ? 0 : Math.floor((pag * por) / n);
      por = n;
      try { localStorage.setItem(guardado, n === Infinity ? 1e6 : n); } catch {}
      mostrar();
    } }, n === Infinity ? `Todos (${total})` : String(n))));
  }
  const ir = (n) => { const antes = pag; if (n < 0 || n > ultima()) return; pag = n; mostrar(Math.sign(n - antes)); };
  // arrastar para o lado, com o dedo ou o mouse
  let x0 = null, y0 = 0, dx = 0;
  lista.classList.add("arrasta-lado");
  lista.addEventListener("pointerdown", (ev) => { if (ev.button === 0 && por !== Infinity) { x0 = ev.clientX; y0 = ev.clientY; dx = 0; } });
  lista.addEventListener("pointermove", (ev) => {
    if (x0 === null) return;
    dx = ev.clientX - x0;
    if (Math.abs(dx) < 8 || Math.abs(ev.clientY - y0) > Math.abs(dx)) return;
    if (!lista.hasPointerCapture(ev.pointerId)) lista.setPointerCapture(ev.pointerId);
    const ponta = (dx > 0 && pag === 0) || (dx < 0 && pag === ultima());
    lista.style.translate = dx * (ponta ? 0.15 : 0.5) + "px 0";
  });
  const soltar = (ev) => {
    if (x0 === null) return;
    x0 = null;
    lista.style.translate = "";
    if (ev.type === "pointerup" && Math.abs(dx) > 60 && lista.hasPointerCapture(ev.pointerId)) ir(pag - Math.sign(dx));
  };
  lista.addEventListener("pointerup", soltar);
  lista.addEventListener("pointercancel", soltar);
  lista.addEventListener("click", (ev) => { if (Math.abs(dx) > 8) { ev.preventDefault(); ev.stopPropagation(); dx = 0; } }, true);
  lista.addEventListener("dragstart", (ev) => ev.preventDefault());
  mostrar();
  return el("div", { class: "paginada" }, lista, el("div", { class: "rodape-pag" }, setas, conta, modos));
}
