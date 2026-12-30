"use strict";
// ---------- estado ----------
const EDICOES = { 2025: E2025, 2026: E2026 };
let ED,
  CATS,
  votos,
  atual = 0,
  ocupada = false;
function abrir(ano) {
  if (ocupada) {
    return;
  }
  noAr?.();
  ED = EDICOES[ano];
  CATS = ED.cats;
  votos = {};
  atual = 0;
  try {
    votos = JSON.parse(localStorage.getItem(ED.chave)) || {};
  } catch {}
  // voto em carta que saiu da lista não vale mais
  for (const id in votos) {
    const c = CATS.find((x) => x.id === id);
    if (!c || !achar(c, votos[id])) {
      delete votos[id];
    }
  }
  document.title = ED.titulo;
  document.body.classList.toggle("neon", !!ED.neon);
  const botoes = Object.keys(EDICOES).map((a) => {
    const b = el("button", { type: "button", onclick: () => abrir(a) }, a);
    b.setAttribute("aria-pressed", String(a === String(ano)));
    return b;
  });
  if (ED.neon) {
    botoes.push(botaoSom());
  }
  $("edicoes").replaceChildren(...botoes);
  votacao();
}
const guardar = () => {
  try {
    localStorage.setItem(ED.chave, JSON.stringify(votos));
  } catch {}
};
// mesma conta do Awards: um ponto por categoria acertada
const pontos = (v) =>
  CATS.filter((c) => v[c.id] && v[c.id] === ED.venc[c.id]).length;

// ---------- tela ----------
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...filhos) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...filhos.filter(Boolean));
  return n;
};
const bt = (texto, onclick, classe = "") =>
  el("button", { type: "button", className: "bt " + classe, onclick }, texto);
const achar = (c, id) => c.inds.find((i) => i[0] === id);
