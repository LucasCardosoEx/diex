"use strict";
// Tooltip do site inteiro: um só elemento, criado quando alguém passa o mouse ou navega pelo teclado.
// O texto vem, nesta ordem, de: data-dica, title, a lista abaixo e, em botão só com ícone, do aria-label.
// Regra do texto: dizer o que acontece ao clicar, sem repetir o que já está escrito.
(() => {
  const AQUI = location.pathname.split("/").filter(Boolean).pop() || "";
  const nome = (n) => (n.innerText || "").trim().split("\n")[0].trim();
  const apertado = (n) => n.getAttribute("aria-pressed") === "true";

  // pelo que está escrito no botão (sem emoji nem pontuação nas pontas)
  const TEXTOS = {
    "Entrar com Discord": "Abre o Discord para você confirmar o login",
    "Entrar com Discord para votar": "Abre o Discord para você confirmar o login",
    "Entrar com Discord para sugerir": "Abre o Discord para você confirmar o login",
    "Entrar com Discord para sugerir e votar": "Abre o Discord para você confirmar o login",
    "Logout": "Sai da sua conta neste navegador",
    "Atualizar foto": "Entra de novo pelo Discord e puxa a foto atual",
    "Atualizar": "Recarrega a página na versão nova",
    "Cancelar": "Fecha sem mudar nada",
    "Fechar": "Fecha esta janela",
    "Salvar": "Grava as mudanças",
    "Excluir": "Apaga de vez",
    "Criar": "Cria a categoria e abre para colocar os indicados",
    "Editar perfil": "Mudar bio, jogo favorito e título",
    "Ver todos os feitos": "Os que existem, como se ganha e quem tem",
    "Bolinhas": "Fotos soltas para arrastar e arremessar",
    "Lista": "Nomes em linhas, 5 por página",
    "Carrossel": "Fotos grandes, passando para o lado",
    // awards e rezz
    "Começar a votar": "Abre a primeira categoria sem voto",
    "Continuar votando": "Abre a próxima categoria sem voto",
    "Rever meus votos": "Dá para trocar enquanto a votação estiver aberta",
    "Sugerir indicados": "Abre a categoria para sugerir e votar",
    "Ver os resultados": "Vencedores e quem mais acertou",
    "Sugerir": "Envia a sua sugestão para aprovação",
    "Voltar para o Awards": "Volta para a página inicial da seção",
    "Voltar para o Rezz Academy Awards": "Volta para a página inicial da seção",
    "Ver o Amigo Oculto": "O sorteio anual de jogos para zerar",
    "Capa": "Escolher uma imagem do seu aparelho (opcional)",
    "Capa escolhida": "Clique para trocar a imagem",
    "Todas as categorias": "Volta para a lista de categorias",
    "Mostrar controles": "Mostra os botões de cada casa, útil no celular",
    "Esconder controles": "Deixa só a cartela",
    // painel do awards e do rezz
    "Fechar indicados e abrir a votação": "Trava os indicados e libera os votos. Pede confirmação",
    "Encerrar votação agora": "Ninguém mais vota. Dá para reabrir depois",
    "Reabrir votação": "A galera volta a poder votar",
    "Fechar a edição": "Vira histórico e não muda mais. Pede confirmação",
    "Voltar para os indicados": "Apaga votos e vencedores. Pede confirmação",
    "Voltar para o painel": "Volta sem mexer em nada",
    "Abrir edição": "Cria a edição com as categorias da anterior",
    "Salvar datas": "A etapa muda sozinha quando a data chegar",
    "Recomeçar": "Apaga votos, vencedores e sugestões. Pede confirmação",
    "Limpar todos os indicados": "Tira os indicados de todas as categorias. Pede confirmação",
    "Limpar": "Tira os indicados desta categoria. Pede confirmação",
    "Salvar categoria": "Grava o nome e a descrição",
    "Apagar categoria": "Some com a categoria e os indicados dela",
    "Conferir feitos agora": "Recalcula quem ganhou cada feito",
    "Dar feito": "Entrega o feito escolhido para a pessoa",
    "Criar feito": "Cria uma insígnia nova para você entregar",
    // amigo oculto
    "Solicitar troca": "Pede outro jogo ao admin",
    "Já zerei / não roda? Pedir troca": "Pede outro jogo ao admin",
    "Pedir troca": "Envia o pedido para o admin",
    "Cancelar inscrição": "Você sai desta edição e perde suas listas. Pede confirmação",
    "Salvar perfil": "Quem te tirar usa isso para escolher o jogo",
    "Adicionar": "Coloca o jogo na lista dessa pessoa",
    "Começar a revelação": "Mostra os pares um por um",
    "Próximo par": "Revela mais um par",
    "Mostrar tudo": "Pula o suspense e mostra todos os pares",
    "Ver a revelação": "Quem tirou quem nesta edição",
    "Ver o progresso": "Quem já zerou e quem falta",
    "Ver o progresso de todo mundo →": "Quem já zerou e quem falta",
    "Abrir suas listas →": "Sugestões que você deu e recebeu",
    "Ver os resultados →": "Todos os pares e o que cada um fez",
    "Evento no Discord": "Abre o evento em outra aba",
    "Link do evento no Discord →": "Abre o evento em outra aba",
    "Copiar": "Copia para você colar onde quiser",
    "Baixar relatório (imagem)": "Salva uma imagem com o resumo desta edição",
    "Baixar como imagem": "Salva uma imagem com os resultados desta edição",
    "Abrir inscrições": "Libera a entrada nesta edição",
    "Fazer o sorteio": "Sorteia os pares. Pede confirmação",
    "Encerrar e revelar": "Encerra a edição e mostra os pares para todos",
    "Salvar prazo": "Muda até quando dá para zerar",
    "Postar no Discord": "Envia o relatório para o canal do servidor",
    "Remover": "Tira a pessoa da edição e apaga as listas dela",
    "Aprovar": "Aceita o pedido", "Recusar": "Nega o pedido",
    "Não comecei": "Marcar que ainda não começou o jogo",
    "Jogando": "Marcar que está jogando",
    "Zerei": "Marcar que terminou o jogo", "Zerou": "Marcar que terminou o jogo",
    "Desisti": "Marcar que largou o jogo", "Desistiu": "Marcar que largou o jogo",
    "Depois": "Zerou depois do prazo",
    // provex
    "Entregar prova": "Envia de vez: depois não dá para mudar",
    "Limpar formulário": "Apaga tudo que você marcou. Pede confirmação",
    "Baixar certificado": "Salva o seu certificado como imagem",
    "Respostas": "As provas entregues e a correção",
    "Ajustes": "Título, cargo, prazo e Discord",
    "Todas": "Todas as provas entregues",
    "Para corrigir": "Provas com resposta escrita esperando nota",
    "Aprovados": "Quem passou", "Reprovados": "Quem não passou",
    "Falta dar o cargo": "Aprovados que ainda não receberam o cargo",
    "Nova pergunta": "Abre o editor com uma pergunta em branco",
    "Apagar pergunta": "Tira a pergunta da prova",
    "Fechar prova": "Ninguém mais consegue entregar", "Abrir prova": "Libera a prova para a galera",
    "Testar webhook": "Manda uma mensagem de teste no Discord",
    "Postar resultado no Discord": "Envia o resultado para o canal do servidor",
    "Salvar ajustes": "Grava e vale na hora para todos",
  };
  // abas e links de seção: mudam conforme o site
  const ABAS = {
    awards: { "Votação": "Seus votos e as categorias", "Indicados": "Quem concorre em cada categoria", "Resultados": "Vencedores e quem mais acertou", "BingEx": "O bingo do evento" },
    "amigo-oculto": { "Início": "Sua inscrição e o seu jogo", "Sugestões": "Listas de jogos para cada pessoa", "Revelação": "Quem tirou quem", "Progresso": "Quem já zerou e quem falta", "Resultados": "Os anos anteriores e o atual" },
  };
  ABAS["rezz-academy"] = ABAS.awards;
  const SITES = {
    "": "Página inicial, membros e perfis", "awards": "Votação, resultados e BingEx", "rezz-academy": "A premiação do Rezz",
    "amigo-oculto": "O sorteio anual de jogos para zerar", "provex": "A prova que dá cargo no servidor",
  };
  const pasta = (n) => { try { return new URL(n.href).pathname.replace(/\/diex\//, "/").split("/").filter(Boolean).pop() || ""; } catch { return ""; } };

  // pelo tipo de elemento: [seletor, texto ou função]
  const REGRAS = [
    [".bola", null], // já mostra o nome em cima
    [".pular", null],
    [".dx-logo", "Voltar para a página inicial do DiEx"],
    [".dx-secao, .marca", "Voltar para o começo desta seção"],
    [".dx-eu", (n) => (n.getAttribute("aria-expanded") === "true" ? null : "Perfil, configurações e logout")],
    [".dx-eu-menu a", "Seus feitos, bio e título"],
    [".dx-eu-menu .breve", "Ainda não abriu"],
    ['.dx-topo [aria-label="Abrir o menu"]', "Menu com todas as seções"],
    ['.dx-topo [aria-label="Painel do admin"]', "Abrir o painel do admin desta seção"],
    [".dx-menu nav a, a.porta", (n) => SITES[pasta(n)]],
    [".dx-menu nav li > span, .porta.breve", "Ainda não abriu"],
    [".dica-exclui", "Apaga de vez"],
    [".seta-pag", (n) => (n.getAttribute("aria-label") === "Anteriores" ? "Página anterior" : "Próxima página")],
    [".nums-pag button", (n) => (n.getAttribute("aria-current") ? "Você está nesta página" : "Ir para a página " + nome(n))],
    [".paginada .seg button", (n) => (/^Todos/.test(nome(n)) ? "Mostrar todo mundo de uma vez" : `Mostrar ${nome(n)} por página`)],
    [".anos a", (n) => (n.getAttribute("aria-current") ? "Você está vendo esta edição" : "Ver a edição de " + nome(n))],
    [".carta", (n) => (n.closest("li")?.querySelector(".lixo") || n.closest(".cartas")?.matches(".inventario, .guardados") ? "Clique para virar, segure para arrastar" : "Clique para virar a carta")],
    ["button.indicado", (n) => (apertado(n) ? "Seu voto. Clique para tirar" : "Votar neste")],
    ["a.cat", (n) => (n.matches(".livre") ? "Ver as sugestões, sugerir e votar" : n.hash.startsWith("#/ver/") ? "Ver os indicados e quem votou em cada um" : "Abrir os indicados desta categoria")],
    [".cats-adm a", "Editar os indicados, o nome e a descrição"],
    [".passo", (n) => n.getAttribute("aria-label")],
    [".quem-votou summary", "Ver quais categorias faltam"],
    ["details > summary", (n) => (n.parentNode.open ? "Fechar" : "Abrir")],
    [".chave", (n) => (n.getAttribute("aria-checked") === "true" ? "Avisos ligados. Clique para desligar" : "Avisos desligados. Clique para ligar")],
    ['a[href*="#/p/"]', (n) => "Ver o perfil de " + (n.getAttribute("aria-label") || nome(n))],
    ['a[href*="#/feitos"]', "Os feitos que existem e quem tem"],
    ['a[href*="github.com"]', "Abre o código no GitHub"],
    [".resposta-linha", "Abrir a prova desta pessoa"],
    // campos
    ['input[type="datetime-local"]', "Dia e hora, no horário do seu aparelho"],
    ['input[type="file"]', "Escolher uma imagem do seu aparelho"],
    ['input[type="number"]', "Só números"],
    ['input[type="checkbox"], input[type="radio"]', "Clique para marcar"],
    ["select", "Clique para escolher"],
    ['input[aria-label="Sua sugestão"]', "Um nome por vez. Se já existir, vira voto nele"],
    ["textarea, input", (n) => (n.required ? "Preenchimento obrigatório" : "Opcional")],
  ];

  const limpo = (t) => t.replace(/^[^\p{L}\p{N}]+/u, "").trim();
  function dica(n) {
    const direta = n.dataset.dica || n.dataset.titulo || n.getAttribute("title");
    const visto = (n.innerText || "").trim().replace(/\s+/g, " ");
    if (direta && direta !== visto) return direta;
    for (const [s, v] of REGRAS) if (n.matches(s)) { const t = typeof v === "function" ? v(n) : v; if (t || v === null) return t; break; }
    if (n.closest(".abas, nav") && ABAS[AQUI]?.[visto]) return ABAS[AQUI][visto];
    const t = TEXTOS[visto] || TEXTOS[limpo(visto)];
    if (t) return t;
    if (/^Perguntas \(/.test(visto)) return "Montar e editar a prova";
    if (/^Apagar \d{4}$/.test(visto)) return "Só funciona se ninguém além de você participou";
    const rotulo = n.getAttribute("aria-label");
    return rotulo && rotulo !== visto ? rotulo : "";
  }
  window.DICA = dica;

  const ALVO = "a, button, summary, select, input, textarea, label.escolher, [title], [data-dica], [data-titulo], .porta.breve, .dx-menu nav li > span, .dx-eu-menu .breve";
  const caixa = document.createElement("div");
  caixa.className = "dx-dica";
  caixa.id = "dx-dica";
  caixa.setAttribute("role", "tooltip");
  if ("popover" in caixa) caixa.popover = "manual"; // fica por cima até de janela aberta
  let alvo, espera, ultima = 0;

  function mostrar(n) {
    const t = n.isConnected && dica(n);
    if (!t) return;
    caixa.textContent = t;
    (caixa.popover ? document.body : n.closest("dialog[open]") || document.body).append(caixa);
    caixa.showPopover?.();
    caixa.classList.add("on");
    const r = n.getBoundingClientRect(), l = caixa.offsetWidth, a = caixa.offsetHeight, meio = r.left + r.width / 2;
    const x = Math.max(8, Math.min(innerWidth - l - 8, meio - l / 2)), cima = r.top - a - 10, embaixo = cima < 8;
    caixa.classList.toggle("embaixo", embaixo);
    caixa.style.left = x + "px";
    caixa.style.top = Math.min(innerHeight - a - 8, embaixo ? r.bottom + 10 : cima) + "px";
    caixa.style.setProperty("--ponta", Math.max(14, Math.min(l - 14, meio - x)) + "px");
    if (!n.hasAttribute("aria-describedby")) n.setAttribute("aria-describedby", "dx-dica");
  }
  function largar() {
    clearTimeout(espera);
    if (!alvo) return;
    // o title volta para o lugar: ele só sai enquanto a nossa dica está na tela, para não aparecerem duas
    if (alvo.dataset.titulo != null) { if (!alvo.hasAttribute("title")) alvo.title = alvo.dataset.titulo; delete alvo.dataset.titulo; }
    if (alvo.getAttribute("aria-describedby") === "dx-dica") alvo.removeAttribute("aria-describedby");
    if (caixa.isConnected) { ultima = Date.now(); caixa.remove(); }
    alvo = null;
  }
  function pegar(n, demora) {
    if (n === alvo) return;
    largar();
    alvo = n;
    if (n.title) { n.dataset.titulo = n.title; n.removeAttribute("title"); }
    // passando de um botão para o vizinho, a próxima aparece na hora
    espera = setTimeout(() => alvo === n && mostrar(n), Date.now() - ultima < 300 ? 0 : demora);
  }
  document.addEventListener("pointerover", (e) => {
    if (e.pointerType !== "mouse" || document.documentElement.matches(".arrastando")) return;
    const n = e.target.closest?.(ALVO);
    n ? pegar(n, 450) : largar();
  });
  document.addEventListener("focusin", (e) => {
    const n = e.target.closest?.(ALVO);
    // no campo de texto o foco é para digitar: a dica fica só no mouse
    if (n && !n.matches("input, textarea, select") && n.matches(":focus-visible")) pegar(n, 200);
  });
  for (const t of ["focusout", "pointerdown", "wheel"]) document.addEventListener(t, largar, { passive: true });
  addEventListener("scroll", largar, { passive: true, capture: true });
  document.addEventListener("pointerleave", largar);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" || e.key === "Enter") largar(); });
})();
