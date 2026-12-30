"use strict";
// Tudo que o Analógico fala por conta própria. As falas de cada categoria ficam em dados-2025.js.
// provoca quem vota; a cada três falas, uma é sobre a organização. [cara, texto]
const PAPO = [
  ["deboche", "Vai votar ou está esperando o tutorial?"],
  ["tedio", "Já vi tela de carregamento decidir mais rápido."],
  ["ri", "Com esse gosto, você joga no fácil e ainda culpa o controle."],
  ["deboche", "Pode pensar. Eu só tenho a eternidade mesmo."],
  ["bravo", "Essa mão tremendo é medo ou falta de opinião?"],
  ["ri", "Seu voto vale o mesmo que o dos outros. Infelizmente."],
  ["deboche", "Vai copiar o voto do amigo? Ele também errou."],
  ["tedio", "Eu vi o seu backlog. Você não tem moral aqui."],
  ["ri", "Você terminou esse jogo ou só viu o final no YouTube?"],
  ["susto", "Nossa. Você ia escolher ESSA? Em público?"],
];
const ORGANIZACAO = [
  ["tedio", "Não é clima de suspense. É conta de luz atrasada."],
  ["deboche", "Cortaram a luz. Eu estou na pilha. Emprestada."],
  ["erro", "NÓS NÃO TIVEMOS PROBLEMA COM DIREITOS AUTORAIS. (Tivemos.)"],
  ["susto", "Que notificação extrajudicial? Não chegou nenhuma. Foram duas."],
  ["tedio", "Os organizadores investiram pesado em mim. Doze e cinquenta."],
  ["bravo", "Essa fita na minha cabeça? É o plano de saúde."],
  [
    "deboche",
    "Sou um personagem 100% original. O advogado pediu para eu repetir.",
  ],
  ["triste", "Falta um botão no meu painel. Venderam para pagar o site."],
  ["ri", "O troféu deste ano é imaginário. Ano passado também."],
  ["erro", "O jurídico mandou eu sorrir. O jurídico é o primo de alguém."],
];
const HESITOU = [
  (n) => `${n}? Sério?`,
  (n) => `${n}. Corajoso. Errado, mas corajoso.`,
  (n) => `Vai jogar ${n} ou só fazer carinho?`,
  (n) => `${n}... Eu não falei nada.`,
];

// comerciais: vídeos curtos em video/, que passam na tela dele
const COMERCIAIS = ["video/comercial-shampoo.mp4"];
const PRIMEIRO = 30,
  INTERVALO = 75; // segundos
const CHAMADA = [
  "Um recado dos nossos patrocinadores. Que não existem.",
  "Pausa comercial. Pode ir votando.",
  "Alguém tem que pagar essa luz.",
];
const VOLTA = [
  "Voltamos. Não, isso não pagou a luz.",
  "Doze centavos de cachê. Estamos ricos.",
  "Você parou de votar para ver o comercial?",
];
