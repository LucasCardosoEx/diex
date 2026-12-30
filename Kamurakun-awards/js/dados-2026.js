"use strict";
// 2026: dados de exemplo. Indicado: [arquivo em ../img/awards, título, linha de baixo]
const E2026 = {
  titulo: "A Mesa da Mariposa",
  chave: "mesa-prototipo",
  tirou: "Mudou de ideia? Escolha outra.",
  virou: "As cartas foram viradas.",
  completo: "Tudo selado. Agora é esperar.",
  falta: (n) => `Faltam ${n}. A lamparina ainda está acesa.`,
};
E2026.cats = [
  {
    id: "goty",
    nome: "Jogo do ano",
    fala: "Sente-se. A primeira escolha é a mais pesada.",
    inds: [
      ["007-first-light", "007 First Light", "Espionagem"],
      ["control-resonant", "Control Resonant", "Ação"],
      ["re-requiem", "Resident Evil Requiem", "Terror"],
      ["pragmata", "Pragmata", "Ficção científica"],
      ["phantom-blade-zero", "Phantom Blade Zero", "Ação"],
    ],
  },
  {
    id: "indie",
    nome: "Melhor indie",
    fala: "Asas pequenas também fazem sombra grande.",
    inds: [
      ["cairn", "Cairn", "Escalada"],
      ["mewgenics", "Mewgenics", "Estratégia"],
      ["mina-the-hollower", "Mina the Hollower", "Aventura"],
      ["mixtape", "Mixtape", "Narrativa"],
    ],
  },
  {
    id: "luta",
    nome: "Melhor jogo de luta",
    fala: "Cuidado com os dedos.",
    inds: [
      ["2xko", "2XKO", "Luta em dupla"],
      ["invincible-vs", "Invincible VS", "Luta em equipe"],
      ["marvel-tokon", "Marvel Tokon", "Luta em equipe"],
    ],
  },
  {
    id: "amigos",
    nome: "Melhor com os amigos",
    fala: "Vocês ainda se falam depois desse?",
    inds: [
      ["big-walk", "Big Walk", "Cooperativo"],
      ["helldivers-2", "Helldivers 2", "Cooperativo"],
      ["arc-raiders", "Arc Raiders", "Extração"],
      ["marathon", "Marathon", "Extração"],
    ],
  },
  {
    id: "surpresa",
    nome: "Maior surpresa",
    fala: "A última carta. Ninguém viu essa chegando.",
    inds: [
      ["esoteric-ebb", "Esoteric Ebb", "RPG"],
      ["denshattack", "Denshattack", "Arcade"],
      ["meccha-chameleon", "Meccha Chameleon", "Esconde-esconde"],
      ["slay-the-spire-2", "Slay the Spire 2", "Cartas"],
    ],
  },
];
E2026.venc = {
  goty: "re-requiem",
  indie: "mewgenics",
  luta: "2xko",
  amigos: "big-walk",
  surpresa: "slay-the-spire-2",
};
E2026.outros = {
  "Amigo 1": {
    goty: "re-requiem",
    indie: "mewgenics",
    luta: "marvel-tokon",
    amigos: "big-walk",
    surpresa: "slay-the-spire-2",
  },
  "Amigo 2": {
    goty: "pragmata",
    indie: "mewgenics",
    luta: "2xko",
    amigos: "arc-raiders",
    surpresa: "denshattack",
  },
  "Amigo 3": {
    goty: "control-resonant",
    indie: "cairn",
    luta: "invincible-vs",
    amigos: "big-walk",
    surpresa: "esoteric-ebb",
  },
};
E2026.falas = [
  "Selado.",
  "Interessante. Anotei.",
  "Tem certeza? Eu não teria.",
  "A cera ainda está quente.",
  "Boa carta.",
];
