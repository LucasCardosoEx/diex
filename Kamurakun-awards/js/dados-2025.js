"use strict";
// ---------- 2025: cartas ----------
// arquivo em img/cartas (sem o .webp): título
const CARTAS = {
  // jogos
  "a-hat-in-time": "A Hat in Time",
  "a-lenda-do-heroi": "A Lenda do Herói",
  "ape-out": "Ape Out",
  "banjo-kazooie": "Banjo-Kazooie",
  "crash-bash": "Crash Bash",
  "final-fantasy-vi": "Final Fantasy VI",
  inscryption: "Inscryption",
  "kingdom-come-deliverance2": "Kingdom Come: Deliverance II",
  "lego-batman-the-videogame": "LEGO Batman: The Videogame",
  "marvel-cosmic-invasion": "MARVEL Cosmic Invasion",
  portal: "Portal",
  psychonauts2: "Psychonauts 2",
  "ratchet-clank": "Ratchet & Clank",
  "red-dead-redemption-2": "Red Dead Redemption 2",
  saloonery: "Saloonery",
  "shadow-of-war": "Shadow of War",
  "shovel-knight-treasure-trove": "Shovel Knight: Treasure Trove",
  "super-mario64-coop-deluxe": "Super Mario 64 Coop Deluxe",
  "super-mario-bros-wonder": "Super Mario Bros. Wonder", // carta provisória: troque o arquivo pela de verdade
  "super-mario-odyssey": "Super Mario Odyssey",
  "tales-of-berseria": "Tales of Berseria",
  // personagens
  "arthur-morgan": "Arthur Morgan",
  "artorius-collbrande": "Artorius Collbrande",
  "cyan-garamonde": "Cyan Garamonde",
  "dry-devil": "Hynek (Dry Devil)",
  eizen: "Eizen",
  "hans-capon": "Hans Capon",
  henry: "Henry of Skalitz",
  "hosea-matthews": "Hosea Matthews",
  "kefka-palazzo": "Kefka Palazzo",
  "locke-cole": "Locke Cole",
  "melchior-mayvin": "Melchior Mayvin",
  "razputin-aquato": "Razputin Aquato",
  "sadie-adler": "Sadie Adler",
  talion: "Talion",
  "velvet-crowe": "Velvet Crowe",
  // vilões com spoiler: a carta sem spoiler e, no terceiro item, a de verdade. O voto é o mesmo nas duas.
  "vilao-inscryption": ["Vilão Inscryption", ["p03", "P03"]],
  "vilao-kcd2": ["Vilão KCD 2", ["otto-von-bergow", "Otto von Bergow"]],
  "vilao-rdr-2": [
    "Vilão RDR 2",
    ["dutch-van-der-linde", "Dutch van der Linde"],
  ],
};
// indicado: [arquivo, título, carta com spoiler (se tiver)]
const cartas = (...ids) => ids.map((id) => [id].concat(CARTAS[id]));

// ---------- 2025: categorias, na ordem da festa ----------
const E2025 = {
  titulo: "Neon Joystick Awards",
  chave: "mesa-prototipo-2025",
  neon: true,
  falas: [
    "Processando seu mau gosto... pronto.",
    "Escolha aceita. Sem reembolso.",
    "Eu calculei que você erraria assim.",
    "Ousado. Vou mostrar para os outros rirem.",
    "Registrado. Sua mãe votaria melhor.",
  ],
  tirou: "Amarelou? Eu vi. Todo mundo viu.",
  virou: "Resultado carregado. Sem choro.",
  completo: "Todos os votos salvos. Pode soltar o controle.",
  falta: (n) =>
    `Erro: ${n === 1 ? "falta 1" : "faltam " + n}. Volte e termine.`,
};
E2025.cats = [
  {
    id: "goty",
    nome: "Jogo do ano 2025",
    apelido: "O jogo que você fingiu zerar",
    piada:
      "Bem-vindos a 2025: atrasado, sem verba e sem tapete. Começamos pelo prêmio que dá mais briga.",
    fala: "Sinal recuperado. 2025 ainda não acabou.",
    inds: cartas(
      "a-hat-in-time",
      "final-fantasy-vi",
      "inscryption",
      "kingdom-come-deliverance2",
      "shovel-knight-treasure-trove",
      "tales-of-berseria",
    ),
  },
  {
    id: "indie",
    nome: "Melhor jogo indie",
    apelido: "Três amigos e um boleto",
    piada:
      "Feitos num quarto, com amor e miojo. Igual a este evento, só que eles entregaram.",
    fala: "Feitos sem dinheiro nenhum. Eu me identifico.",
    inds: cartas(
      "a-hat-in-time",
      "a-lenda-do-heroi",
      "ape-out",
      "inscryption",
      "saloonery",
      "shovel-knight-treasure-trove",
    ),
  },
  {
    id: "plataforma",
    nome: "Melhor plataformer",
    apelido: "Melhor queda no buraco",
    piada:
      "Você caiu quarenta vezes no mesmo lugar e disse que o controle estava com defeito.",
    fala: "Pular é só cair com confiança.",
    inds: cartas(
      "a-hat-in-time",
      "banjo-kazooie",
      "psychonauts2",
      "ratchet-clank",
      "shovel-knight-treasure-trove",
      "super-mario-odyssey",
    ),
  },
  {
    id: "coop",
    nome: "Melhor coop",
    apelido: "Melhor fim de amizade",
    piada:
      "Estes jogos uniram pessoas. Aí uma não reviveu a outra e o grupo ficou mudo até hoje.",
    fala: "Um carrega, o outro diz que ajudou.",
    inds: cartas(
      "a-hat-in-time",
      "crash-bash",
      "lego-batman-the-videogame",
      "marvel-cosmic-invasion",
      "super-mario64-coop-deluxe",
      "super-mario-bros-wonder",
    ),
  },
  {
    id: "narrativa",
    nome: "Melhor narrativa",
    apelido: "Melhor botão de pular",
    piada:
      "Os roteiristas passaram cinco anos escrevendo. Você passou cinco segundos apertando X.",
    fala: "Para quem não pulou os diálogos. Eu sei que você pulou.",
    inds: cartas(
      "final-fantasy-vi",
      "inscryption",
      "kingdom-come-deliverance2",
      "red-dead-redemption-2",
      "shadow-of-war",
      "tales-of-berseria",
    ),
  },
  {
    id: "arte",
    nome: "Melhor direção artística",
    apelido: "Melhor papel de parede",
    piada:
      "Quatrocentas capturas de tela, nenhuma missão concluída. Eu vi a sua pasta.",
    fala: "Bonito é relativo. Eu, por exemplo, sou lindo.",
    inds: cartas(
      "a-hat-in-time",
      "inscryption",
      "kingdom-come-deliverance2",
      "psychonauts2",
      "red-dead-redemption-2",
      "shovel-knight-treasure-trove",
    ),
  },
  {
    id: "trilha",
    nome: "Melhor trilha sonora",
    apelido: "Melhor música para lavar louça",
    piada:
      "Você esqueceu o nome do jogo, mas canta o tema no banho. Os vizinhos pediram para parar.",
    fala: "Eu tocaria um trecho, mas o jurídico está olhando.",
    inds: cartas(
      "a-hat-in-time",
      "final-fantasy-vi",
      "kingdom-come-deliverance2",
      "red-dead-redemption-2",
      "shovel-knight-treasure-trove",
      "tales-of-berseria",
    ),
  },
  {
    id: "som",
    nome: "Melhor design de som",
    apelido: "Melhor barulhinho de menu",
    piada:
      "Ninguém sabe o que é esta categoria. Todo mundo vota com muita confiança.",
    fala: "Meu alto-falante é mono. Vou confiar em você.",
    inds: cartas(
      "a-hat-in-time",
      "inscryption",
      "kingdom-come-deliverance2",
      "portal",
      "red-dead-redemption-2",
      "super-mario-odyssey",
    ),
  },
  {
    id: "protagonista",
    nome: "Melhor protagonista",
    apelido: "Melhor ladrão de vaso",
    piada:
      "Entra na casa dos outros, quebra os potes e leva as moedas. E ainda chamam de herói.",
    fala: "Todos se acham o personagem principal.",
    inds: cartas(
      "arthur-morgan",
      "henry",
      "locke-cole",
      "razputin-aquato",
      "talion",
      "velvet-crowe",
    ),
  },
  {
    id: "vilao",
    nome: "Melhor vilão",
    apelido: "Melhor pessoa com um plano",
    piada:
      "Eles tinham meta, equipe e prazo. A organização deste evento não tem nenhum dos três.",
    fala: "Finalmente, gente competente.",
    inds: cartas(
      "artorius-collbrande",
      "vilao-rdr-2",
      "kefka-palazzo",
      "melchior-mayvin",
      "vilao-kcd2",
      "vilao-inscryption",
    ),
  },
  {
    id: "coadjuvante",
    nome: "Melhor personagem secundário",
    apelido: "Melhor carregador de mochila",
    piada:
      "Segurou a porta, as poções e a história inteira. Você esqueceu o nome dele no capítulo dois.",
    fala: "Fizeram o trabalho e não levaram o nome na capa.",
    inds: cartas(
      "cyan-garamonde",
      "eizen",
      "hans-capon",
      "hosea-matthews",
      "dry-devil",
      "sadie-adler",
    ),
  },
];

// ---------- resultado de exemplo: um número por categoria (0 é a primeira carta da lista) ----------
const daLista = (...ns) =>
  Object.fromEntries(E2025.cats.map((c, i) => [c.id, c.inds[ns[i]][0]]));
E2025.venc = daLista(0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1);
E2025.outros = {
  "Amigo 1": daLista(0, 1, 2, 1, 1, 2, 3, 1, 0, 0, 2),
  "Amigo 2": daLista(1, 1, 0, 0, 0, 2, 0, 4, 2, 5, 1),
  "Amigo 3": daLista(2, 0, 1, 1, 1, 0, 1, 1, 4, 2, 3),
};
