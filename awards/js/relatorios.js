"use strict";
// Relatórios em imagem, desenhados no navegador e baixados na hora.
function pincel(w, h) {
  const c = Object.assign(document.createElement("canvas"), { width: w, height: h }), x = c.getContext("2d");
  const [escuro, luz1, luz2] = EV.tinta || ["#06141b", "255,122,51", "47,149,163"];
  x.fillStyle = escuro;
  x.fillRect(0, 0, w, h);
  for (const [px, py, cor] of [[0, h * 0.35, luz1], [w, h * 0.1, luz2]]) {
    const g = x.createRadialGradient(px, py, 0, px, py, Math.max(w, 900) * 0.62);
    g.addColorStop(0, `rgba(${cor},.5)`);
    g.addColorStop(1, `rgba(${cor},0)`);
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
  }
  return [c, x];
}
const carregarImg = (src) => new Promise((r) => {
  if (!src) return r(null);
  const i = new Image();
  i.crossOrigin = "anonymous";
  i.onload = () => r(i);
  i.onerror = () => r(null);
  i.src = src;
});
const fonte = (p, t, titulo) => `${p} ${t}px ${titulo ? "Bricolage" : "Inter"}, sans-serif`;
function escrever(x, texto, px, py, larg, linhas, alt) {
  const saida = [];
  let l = "";
  for (const p of String(texto).split(" ")) {
    if (x.measureText(l + p).width > larg && l) { saida.push(l.trim()); l = ""; }
    l += p + " ";
  }
  saida.push(l.trim());
  if (saida.length > linhas) saida[linhas - 1] += "…";
  saida.slice(0, linhas).forEach((s, i) => {
    while (x.measureText(s).width > larg && s.length > 2) s = s.slice(0, -2) + "…";
    x.fillText(s, px, py + i * alt);
  });
  return Math.min(saida.length, linhas);
}
const caixa = (x, a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); };
function metal(x, a, b) {
  const g = x.createLinearGradient(a, 0, b, 0);
  (EV.metal || [[0, "#ff8a45"], [0.4, "#ffd9b0"], [0.55, "#fff4e6"], [0.75, "#9fdbe2"], [1, "#2f95a3"]]).forEach(([p, c]) => g.addColorStop(p, c));
  return g;
}
function cabecalho(x, w, titulo, sub) {
  x.textBaseline = "alphabetic";
  x.font = fonte(800, 84, true);
  x.fillStyle = metal(x, 60, 60 + Math.min(w - 120, x.measureText(titulo).width));
  x.fillText(titulo, 60, 128, w - 120);
  x.font = fonte(600, 28);
  x.fillStyle = "#a7bcc1";
  x.fillText(sub, 62, 176, w - 120);
}
// "RAA - Quem mais acertou 2026": a sigla do evento, o relatório e o ano, sem o que o sistema não aceita em nome de arquivo
const nomeDe = (oque, ano) => `${EV.sigla} - ${oque} ${ano}`.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "").replace(/\s+/g, " ");
async function baixar(c, nome) {
  const b = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.92));
  if (!b) throw new Error("Não deu para gerar a imagem.");
  const a = el("a", { href: URL.createObjectURL(b), download: nome + ".jpg" });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const fontes = () => Promise.all([800, 600].map((p) => document.fonts.load(`${p} 40px Bricolage`)).concat([400, 600].map((p) => document.fonts.load(`${p} 20px Inter`))));

async function grade(titulo, sub, itens, nome, entregar) {
  await fontes();
  const col = 5, lado = 236, gap = 18, W = 60 * 2 + col * lado + (col - 1) * gap, alt = lado + 92;
  const [c, x] = pincel(W, 220 + Math.ceil(itens.length / col) * (alt + 14) + 40);
  cabecalho(x, W, titulo, sub);
  const imgs = await Promise.all(itens.map((i) => carregarImg(urlImg(i.f))));
  itens.forEach((it, i) => {
    const a = 60 + (i % col) * (lado + gap), b = 216 + Math.floor(i / col) * (alt + 14);
    x.save();
    caixa(x, a, b, lado, lado, 20);
    x.clip();
    x.fillStyle = "#143844";
    x.fillRect(a, b, lado, lado);
    if (imgs[i]) {
      const k = imgs[i], m = Math.min(k.width, k.height);
      x.drawImage(k, (k.width - m) / 2, (k.height - m) / 2, m, m, a, b, lado, lado);
    }
    x.restore();
    if (it.certo) {
      x.lineWidth = 6;
      x.strokeStyle = "#ff7a33";
      caixa(x, a + 3, b + 3, lado - 6, lado - 6, 18);
      x.stroke();
    }
    x.font = fonte(400, 17);
    x.fillStyle = "#a7bcc1";
    escrever(x, it.c, a, b + lado + 26, lado, 1, 20);
    x.font = fonte(600, 21, true);
    x.fillStyle = it.certo ? "#ffb27a" : "#f6ebe0";
    escrever(x, it.f.titulo, a, b + lado + 52, lado, 2, 24);
  });
  await entregar(c, nome);
}
// "entregar" recebe a imagem pronta: baixar no aparelho ou postar no Discord
function baixarResultado(e, d, entregar = baixar) {
  const it = d.cats.filter((c) => d.venc[c.id]).map((c) => ({ c: c.nome, f: ficha(d.venc[c.id]) }));
  if (!it.length) throw new Error("Ainda não tem vencedor.");
  const [top] = acertos(d);
  return grade(e.nome, top ? `Quem mais acertou: ${top.p.nick}, ${top.n} de ${doBolao(d).length}` : "", it, nomeDe(EV.baixarVenc.replace("Baixar ", "").replace(/^./, (l) => l.toUpperCase()), e.ano), entregar);
}
// a classificação inteira: todo mundo que votou, com posição (empate divide a mesma), acertos e porcentagem
async function baixarAcertos(e, d, entregar = baixar) {
  const l = acertos(d), total = doBolao(d).length;
  if (!l.length || !total) throw new Error("Ainda não tem votos para contar.");
  await fontes();
  const W = 1240, alt = 86, topo = 222, [c, x] = pincel(W, topo + l.length * alt + 44);
  cabecalho(x, W, "Quem mais acertou", `${e.nome}, ${l.length} ${l.length === 1 ? "pessoa" : "pessoas"} e ${total} categorias`);
  const fotos = await Promise.all(l.map(({ p }) => carregarImg(/^https:\/\/cdn\.discordapp\.com\//.test(p.avatar || "") ? p.avatar + (p.avatar.includes("/embed/") ? "" : "?size=128") : "")));
  const de = 450, ate = W - 262;
  l.forEach(({ p, n }, i) => {
    const y = topo + i * alt, meio = y + 34, pos = l.findIndex((o) => o.n === n) + 1;
    x.textBaseline = "middle";
    x.textAlign = "right";
    x.font = fonte(800, 34, true);
    x.fillStyle = pos <= 3 ? "#ffb27a" : "#a7bcc1";
    x.fillText(pos, 104, meio + 2);
    x.save();
    x.beginPath();
    x.arc(158, meio, 32, 0, 7);
    x.clip();
    x.fillStyle = "#143844";
    x.fillRect(126, y, 64, 68);
    if (fotos[i]) x.drawImage(fotos[i], 126, meio - 32, 64, 64);
    else { x.textAlign = "center"; x.fillStyle = "#f6ebe0"; x.font = fonte(800, 30, true); x.fillText(p.nick.slice(0, 1).toUpperCase(), 158, meio + 2); }
    x.restore();
    x.textAlign = "left";
    x.fillStyle = "#f6ebe0";
    x.font = fonte(600, 26);
    escrever(x, p.nick, 212, meio + 1, de - 232, 1, 0);
    caixa(x, de, y + 14, ate - de, 40, 12);
    x.fillStyle = "#ffffff14";
    x.fill();
    if (n) { caixa(x, de, y + 14, Math.max(24, ((ate - de) * n) / total), 40, 12); x.fillStyle = metal(x, de, de + ((ate - de) * n) / total); x.fill(); }
    x.font = fonte(800, 30, true);
    x.fillStyle = "#f6ebe0";
    x.fillText(`${n} de ${total}`, ate + 20, meio + 2);
    x.textAlign = "right";
    x.font = fonte(600, 20);
    x.fillStyle = "#a7bcc1";
    x.fillText(Math.round((n / total) * 100) + "%", W - 44, meio + 2);
  });
  x.textAlign = "left";
  x.textBaseline = "alphabetic";
  await entregar(c, nomeDe("Quem mais acertou", e.ano));
}
function baixarVotos(e, d, p, entregar = baixar) {
  const it = d.cats.map((c) => [c, d.votos.find((v) => v.pessoa === p.id && v.categoria === c.id)]).filter(([, v]) => v).map(([c, v]) => ({ c: c.nome, f: ficha(v.indicado), certo: !livre(c) && d.venc[c.id] === v.indicado }));
  if (!it.length) throw new Error("Essa pessoa ainda não votou.");
  const n = it.filter((i) => i.certo).length, saiuAlgo = Object.keys(d.venc).length;
  return grade("Votos: " + p.nick, `${e.nome}, ${saiuAlgo ? `${n} de ${doBolao(d).length} acertos` : `${it.length} de ${d.cats.length} categorias`}`, it, nomeDe("Votos de " + p.nick, e.ano), entregar);
}
async function baixarBingo(e, d, entregar = baixar) {
  await fontes();
  const lado = 226, gap = 12, W = 120 + 5 * lado + 4 * gap, [c, x] = pincel(W, 220 + 5 * (lado + gap) + 40);
  const n = linhasFeitas(d).length, acesas = new Set(linhasFeitas(d).flat());
  cabecalho(x, W, "BingEx " + e.ano, `${d.bingo.filter((b) => b.marcada).length} de 25 casas, ${n} ${n === 1 ? "linha" : "linhas"}`);
  for (let i = 0; i < 25; i++) {
    const b = d.bingo.find((k) => k.posicao === i && !k.oculta), a = 60 + (i % 5) * (lado + gap), t = 216 + Math.floor(i / 5) * (lado + gap);
    caixa(x, a, t, lado, lado, 20);
    x.fillStyle = b?.marcada ? (acesas.has(i) ? metal(x, a, a + lado) : "#ff7a33") : "#0f303be0";
    x.fill();
    x.fillStyle = b?.marcada ? "#1d0b02" : "#f6ebe0";
    x.font = fonte(600, 24, true);
    x.textAlign = "center";
    const ocu = d.ocultas.some((o) => o.posicao === i);
    escrever(x, b ? b.texto + (b.contador ? ` (${b.contador}×)` : "") : ocu ? "?" : "", a + lado / 2, t + 70, lado - 28, 5, 28);
    x.textAlign = "left";
  }
  await entregar(c, nomeDe("BingEx", e.ano));
}
// Posta o relatório no canal do Discord. Confere o bot antes, para não mandar imagem à toa.
async function postar(e, tipo, oque, gerar, p) {
  const bot = await chamar(EV.p + "bot_estado");
  if (!bot?.webhook) throw new Error("O bot ainda não tem o webhook do Discord.");
  if (!bot.ligado) throw new Error("O bot do Discord está desligado. Ligue no admin para postar.");
  if (!(await perguntar(`Postar ${oque} no Discord?`, `A imagem de ${e.ano} vai para o canal de avisos, para todo mundo ver.`, "Postar"))) return;
  await gerar(async (c) => {
    const b = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.92));
    if (!b) throw new Error("Não deu para gerar a imagem.");
    const caminho = `${e.ano}/${tipo}-${crypto.randomUUID()}.jpg`;
    const { error } = await sb.storage.from("aw-relatorios").upload(caminho, b, { contentType: "image/jpeg", cacheControl: "31536000" });
    if (error) throw error;
    await chamar(EV.p + "postar_relatorio", { p_ano: e.ano, p_tipo: tipo, p_caminho: caminho, p_pessoa: p?.id || null });
    toast("Postado no Discord");
  });
}
