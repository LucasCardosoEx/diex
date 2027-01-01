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
  const INSPECAO = [
    "Oloco, quer inspecionar o quê?",
    "Sai pra lá, mané",
    "Ain, me inspecionaah vaaih",
    "Eu tô te vendo, hein 👀",
  ];
  // sorteia sem repetir a anterior
  const sorteio = (lista) => { let ultima = -1; return () => { let n; do n = Math.floor(Math.random() * lista.length); while (n === ultima); return lista[(ultima = n)]; }; };
  const frase = sorteio(FRASES), fraseF12 = sorteio(["F12 éh? Ele leu o manual", "F12, é? Boa tentativa kkkkk", ...INSPECAO]), fraseInspecao = sorteio(INSPECAO);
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
  // baixar imagem pesa no navegador e no servidor: no máximo 5 por minuto (vale para todas as abas)
  window.podeBaixar = () => {
    const agora = Date.now();
    let l = [];
    try { l = JSON.parse(localStorage.getItem("dx-baixou")) || []; } catch { l = podeBaixar.l || []; }
    l = (Array.isArray(l) ? l : []).filter((t) => t <= agora && agora - t < 60000);
    if (l.length >= 5) { zoar("Calma, The Flash kkkkk. Espera um minuto para baixar de novo"); return false; }
    l.push(agora);
    podeBaixar.l = l;
    try { localStorage.setItem("dx-baixou", JSON.stringify(l)); } catch { /* sem armazenamento: conta só nesta aba */ }
    return true;
  };

  // atalhos de inspecionar do Chrome, Edge, Firefox e Mac: abrem normal, mas levam o recado
  addEventListener("keydown", (e) => {
    const k = e.code || "", ctrl = e.ctrlKey || e.metaKey;
    if (e.key === "F12") zoar(fraseF12());
    else if ((ctrl && (e.shiftKey || (e.metaKey && e.altKey)) && /^Key[IJCKEM]$/.test(k)) || (ctrl && !e.shiftKey && !e.altKey && k === "KeyU") || (e.metaKey && e.altKey && k === "KeyU")) zoar(fraseInspecao());
  });
  // botão direito > Inspecionar: o navegador não conta qual opção foi escolhida. Mas se logo depois
  // a página encolhe sem a janela mudar de tamanho nem de zoom, foi o painel que abriu
  let direito = 0, medida = null;
  const medir = () => ({ l: innerWidth, a: innerHeight, fora: outerWidth + "x" + outerHeight, zoom: devicePixelRatio });
  addEventListener("contextmenu", () => { direito = Date.now(); medida = medir(); }, true);
  addEventListener("resize", () => {
    if (!medida || Date.now() - direito > 10000) return;
    const m = medir();
    if (m.fora !== medida.fora || m.zoom !== medida.zoom) return;
    if (medida.l - m.l > 150 || medida.a - m.a > 110) { medida = null; zoar(fraseInspecao()); }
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
