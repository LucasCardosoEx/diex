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
  conta(sessao);
}
const entrar = () =>
  sb.auth.signInWithOAuth({ provider: "discord", options: { redirectTo: location.origin + location.pathname, scopes: "identify" } });
async function sair() {
  try { await sb.auth.signOut({ scope: "local" }); } catch { /* sem conexão: volta para o início do mesmo jeito */ }
  location.replace(RAIZ);
}
function conta(sessao) {
  $("#conta").replaceChildren(
    ...(eu
      ? [eu.admin && el("a", { class: "bt vazio", href: RAIZ + "#/admin", style: null }, "Admin"), el("a", { class: "eu", href: RAIZ + "#/p/" + eu.slug, "aria-label": "Seu perfil" }, foto(eu, 80), el("span", {}, eu.nick))]
      : sessao ? [el("button", { class: "bt vazio", onclick: sair }, "Sair")]
      : [el("button", { class: "bt vazio", onclick: entrar }, "Entrar com Discord")]
    ).filter(Boolean)
  );
}
