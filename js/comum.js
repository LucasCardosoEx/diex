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
// põe o aviso na camada mais alta da tela, acima até das janelas abertas
function porCima(c) {
  if (!c.showPopover) return;
  c.popover = "manual";
  if (c.matches(":popover-open")) c.hidePopover();
  c.showPopover();
}
// falha de conexão vem do navegador em inglês
const semRede = (m) => /networkerror|failed to fetch|load failed|network request failed/i.test(m || "");
function toast(t) {
  const c = $("#toast");
  c.textContent = t;
  c.classList.remove("on");
  porCima(c);
  c.offsetWidth; // para a animação começar de baixo
  c.classList.add("on");
  clearTimeout(tempoToast);
  tempoToast = setTimeout(() => $("#toast").classList.remove("on"), Math.max(3200, t.length * 65));
}
async function chamar(fn, args) {
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data;
}
async function tentar(bt, fn) {
  bt.disabled = true;
  try { await fn(); } catch (e) { toast(semRede(e.message) ? "Sem conexão com o servidor. Confira a internet e tente de novo." : e.message || "Não deu certo. Tente de novo."); }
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
  desenharTopo({ logado: !!sessao, nick: eu?.nick, avatar: eu?.avatar, admin: eu?.admin, noAdmin: /^#\/admin/.test(location.hash), entrar, sair, fotoFalhou });
}
// a foto guardada é a do último login: se a pessoa trocou no Discord, o endereço antigo deixa de existir
let avisouFoto = false;
function fotoFalhou() {
  if (avisouFoto || !eu) return;
  avisouFoto = true;
  const a = el("div", { class: "aviso-foto", role: "status" }, el("span", {}, "Sua foto do Discord mudou."), el("button", { class: "bt", type: "button", onclick: entrar }, "Atualizar foto"),
    el("button", { class: "fecha", type: "button", "aria-label": "Fechar", onclick: () => a.remove() }, desenho("M6 6l12 12M18 6L6 18")));
  document.body.append(a);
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

// janela de confirmação: devolve true só se a pessoa confirmar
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
// excluir à esquerda; cancelar e salvar à direita (css/botoes.css)
function decisao(salvar, excluir, ...cancelar) {
  salvar.classList.add("salva");
  excluir?.classList.add("exclui");
  cancelar = cancelar.filter(Boolean);
  cancelar.forEach((c) => c.classList.add("cancela"));
  return el("div", { class: "decisao" }, salvar, excluir, cancelar);
}
