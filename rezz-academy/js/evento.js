"use strict";
// O que muda do motor do Awards (../awards/js) para este evento.
const CINESHOW = { texto: "Baseado no Cineshow DiEx.", botao: "Ver os filmes no Notion", icone: "img/notion.webp", link: "https://app.notion.com/p/Cineshow-DiEx-Toda-sexta-pra-s-bado-3f34d6e173a380fab345f3d252d4ed45" };
window.EVENTO = {
  p: "rz_", nome: "Rezz Academy Awards", curto: "Rezz Academy Awards", balde: "rz-imagens", sigla: "RAA", baixarVenc: "Baixar vencedores",
  organiza: "rz_organiza", bingo: false, bot: false, feitos: false, indicacoes: true, renomear: true, junto: true, passoNoAlto: true, // junto: sugerir e votar na mesma etapa
  // de onde saem os nomes de uma categoria: aparece embaixo do título dela
  fontes: { "melhor-filme": CINESHOW, "melhor-ator": CINESHOW },
  trofeu: "rezz-academy/img/trofeu.webp", trofeuPequeno: "rezz-academy/img/trofeu-p.webp",
  tinta: ["#12060a", "233,185,73", "150,24,40"],
  metal: [[0, "#b8862b"], [0.4, "#ffe6a3"], [0.55, "#fff8e2"], [0.75, "#f0c35a"], [1, "#c9973a"]],
  luz: ["vec3(.058,.016,.026)", "vec3(.95,.62,.16)", "vec3(1.,.85,.48)", "vec3(.52,.05,.1)", "vec3(.5,.36,.14)", "vec3(1.,.8,.4)"],
};
