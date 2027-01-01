"use strict";
// Recado para quem vem fuçar. Quem protege de verdade são as regras do banco; isto aqui é só a piada.
(() => {
  const FRASES = [
    "Boa tentativa kkkkk",
    "Boa tentativa kkkkk. Faltou só ser admin",
    "Boa tentativa kkkkk. Isso não cai no ProvEx",
    "Boa tentativa kkkkk. O servidor nem sentiu",
    "Boa tentativa kkkkk. Volta pro tutorial",
    "Boa tentativa kkkkk. Nem com DLC você passa daqui",
  ];
  let ultima = -1;
  const frase = () => { let n; do n = Math.floor(Math.random() * FRASES.length); while (n === ultima); return FRASES[(ultima = n)]; };
  const caixa = document.createElement("div");
  caixa.className = "zoeira";
  caixa.setAttribute("role", "status");
  let tempo, quando = 0;
  function zoar(texto = frase()) {
    if (Date.now() - quando < 1500) return texto;
    quando = Date.now();
    if (!caixa.isConnected) document.body.append(caixa);
    caixa.textContent = texto;
    if (caixa.showPopover) { caixa.popover = "manual"; if (caixa.matches(":popover-open")) caixa.hidePopover(); caixa.showPopover(); }
    clearTimeout(tempo);
    tempo = setTimeout(() => { caixa.hidePopover?.(); caixa.textContent = ""; }, 4200);
    return texto;
  }
  window.zoar = zoar;
  window.fraseZoeira = frase;

  // F12, Ctrl+Shift+I/J/C e Ctrl+U: abre normal, mas leva o recado
  addEventListener("keydown", (e) => {
    const k = (e.key || "").toLowerCase();
    if (e.key === "F12" || ((e.ctrlKey || e.metaKey) && (e.shiftKey || e.altKey) && "ijc".includes(k) && k.length === 1) || (e.ctrlKey && !e.shiftKey && k === "u")) zoar("F12, é? Boa tentativa kkkkk");
  });
  // texto com cara de ataque nos campos ou no endereço
  const ATAQUE = /<\s*(script|img|svg|iframe)\b|\bon(error|load|click)\s*=|javascript:|['"]\s*(or|and)\s+['"\d][^=]*=|union\s+select|drop\s+table|;\s*--/i;
  document.addEventListener("change", (e) => { if (/^(INPUT|TEXTAREA)$/.test(e.target?.tagName) && ATAQUE.test(e.target.value || "")) zoar(); }, true);
  const endereco = () => {
    let u = location.search + location.hash;
    try { u = decodeURIComponent(u); } catch { /* endereço torto: testa como veio */ }
    if (ATAQUE.test(u) || /[?&](admin|root|debug)=/i.test(u)) zoar();
  };
  endereco();
  addEventListener("hashchange", endereco);

  // iscas para quem abre o console
  for (const nome of ["virarAdmin", "souAdmin", "hackear", "votarDeNovo", "verVotosSecretos"]) window[nome] = () => zoar();
  console.log("%cBoa tentativa kkkkk", "font:800 44px system-ui;color:#ff7a33;text-shadow:0 2px 0 #7a3010");
  console.log("%cAqui não tem senha, voto secreto nem atalho: quem decide tudo é o banco, e ele não cai na sua conversa.\nMas já que veio até aqui, tenta virarAdmin() pra ver o que acontece.\n\nAgora sério: se alguém mandou você colar algo aqui, não cole. É golpe para roubar a sua conta.", "font:15px/1.5 system-ui");
})();
