/* Language (EN / PT) and theme (light / dark) for the landing page. English is the markup; Portuguese
   lives here, keyed by data-i18n (innerHTML), data-i18n-aria (aria-label) and data-i18n-ph (placeholder).
   Runs before the kit's diagram mount, so a Portuguese diagram spec is in place when it draws.
   The playground (st.js) listens for "st:lang" and starts over in the new language. */
const PT = {
  'skip': 'Pular para o conteúdo',
  'nav': 'Principal',
  'n-uses': 'Casos de uso', 'n-how': 'Como funciona', 'n-privacy': 'Privacidade', 'n-install': 'Instalar',
  'cta': 'Baixar no GitHub', 'cta2': 'Ver casos de uso',
  'h1': 'Tire a dúvida de <em>uma linha</em> sem perder a conversa inteira.',
  'lead': 'Selecione qualquer trecho de uma resposta e pergunte. A resposta abre do lado, como um ramo, e a conversa principal fica parada onde você estava lendo. Roda no seu computador, no plano do Claude que você já paga.',
  'app-aria': 'Canvas do SideThreads para experimentar: as respostas foram escritas antes',
  's-new': '+ Novo canvas', 's-projects': 'Projetos',
  's-trips': 'Viagens', 's-japan': 'Japão em abril', 's-lisbon': 'Fim de semana em Lisboa',
  's-study': 'Estudos', 's-home': 'Casa', 's-work': 'Trabalho',
  's-conn': 'IA conectada',
  'crumb': '<b>Viagens</b> / Japão em abril',
  'g1': 'Escolha um trecho', 'g2': 'Pergunte', 'g3': 'Veja a resposta',
  'pop': 'Perguntar sobre isto', 'newresp': 'Nova resposta',
  'replying': 'Respondendo em:', 'q-aria': 'Sua pergunta', 'q-ph': 'Pergunte algo…',
  'reset': 'Recomeçar', 'kbd': 'Ctrl Enter envia', 'send': 'Enviar',

  'u-h': 'A dúvida sempre aparece no meio do parágrafo',
  'u-p': 'Escolha uma aba. Cada uma mostra uma resposta e o ramo que alguém abriu a partir de uma palavra dela.',
  'u-tabs': 'Casos de uso',
  't-study': 'Estudos', 't-trip': 'Viagem', 't-lease': 'Contrato', 't-work': 'Trabalho',
  'us-q': 'Como as vacinas treinam o sistema imune?',
  'us-a': 'A vacina mostra ao corpo um pedaço inofensivo de um patógeno. O sistema imune produz anticorpos contra ele e depois guarda <span class="st-mark">células B de memória</span> que reconhecem o invasor de verdade, então uma infecção futura é combatida em dias, não em semanas.',
  'us-bq': 'Quanto tempo elas duram?', 'us-quote': 'células B de memória',
  'us-ba': 'Depende da vacina. Depois da vacina de sarampo, a proteção costuma durar a vida toda. No tétano, os anticorpos caem, então adultos tomam reforço a cada dez anos. As células de memória costumam durar mais que os anticorpos, por isso o reforço age tão rápido.',
  'ut-q': 'Planeje 10 dias no Japão em abril',
  'ut-a': 'Os dias 5 a 8 são de Kyoto. Comece uma manhã no <span class="st-mark">Fushimi Inari</span> e, à tarde, caminhe pelo bambuzal de Arashiyama. Reserve um dia inteiro para Nara e seu parque dos cervos, a cerca de uma hora de trem.',
  'ut-bq': 'Que horas devo chegar?',
  'ut-ba': 'Antes das 8h, se der. O santuário nunca fecha, e os primeiros portões ficam vazios de manhã cedo. No meio da manhã o começo da trilha lota. A maioria volta no cruzamento Yotsutsuji, uns 45 minutos de subida, que também tem a melhor vista da cidade.',
  'ul-q': 'Com o que estou concordando neste contrato de aluguel?',
  'ul-a': 'Um contrato de 12 meses com aluguel fixo e caução de dois meses. Você e seu colega assinam como locatários com <span class="st-mark">responsabilidade solidária</span>. Reparos por desgaste normal são do proprietário; danos causados por vocês ficam com vocês.',
  'ul-bq': 'Eu pago se meu colega não pagar?', 'ul-quote': 'responsabilidade solidária',
  'ul-ba': 'Em geral, sim. A responsabilidade solidária permite ao proprietário cobrar o aluguel inteiro de qualquer um dos locatários, não só a sua parte. Depois você pode tentar reaver a parte do colega. As regras mudam de um lugar para outro, então confira as suas ou procure um serviço de orientação ao inquilino.',
  'uw-q': 'Resuma a atualização do lançamento para a liderança',
  'uw-a': 'O lançamento continua marcado para o dia 14. O design está pronto e os artigos de ajuda estão em revisão. O <span class="st-mark">caminho crítico</span> passa por três etapas, e a primeira está dois dias atrasada.',
  'uw-bq': 'O que está nele agora?', 'uw-quote': 'caminho crítico',
  'uw-ba': 'A revisão de pagamentos, depois o envio para a loja de apps e, por fim, o e-mail de lançamento. Cada etapa espera a anterior, então os dois dias perdidos na revisão de pagamentos empurram o lançamento para o dia 16, a não ser que ela termine antes. Os artigos de ajuda podem atrasar sem mudar a data.',

  'h-h': 'Sua IA só lê o ramo onde você está',
  'h-p': 'Quando você pergunta num ramo, o SideThreads envia os cards desse ramo até a primeira pergunta, em ordem. Os outros ramos ficam de fora, então a dúvida sobre ramen em Osaka não arrasta a conta do JR Pass para a resposta.',
  'h-f1': 'A conversa principal desce numa coluna', 'h-f2': 'Os ramos abrem ao lado do trecho de origem', 'h-f3': 'Até três perguntas rodam ao mesmo tempo',
  'h-link': 'Veja como o contexto é montado',
  'h-aria': 'Uma árvore de seis cards: o caminho de um ramo até a primeira pergunta acende e é enviado, três outros cards ficam de fora',
  'tn1': '10 dias no Japão', 'tn2': 'O que reservo primeiro?', 'tn3': 'Melhor ramen em Osaka?', 'tn4': 'Vale o JR Pass?',
  'tn5': 'Suica em Kyoto?', 'tn6': 'Gion ou perto da estação?', 'tmain': 'Principal', 'tbranch': 'Ramo', 'tasking': 'Ramo, perguntando',
  'tsent': '3 cards enviados, 3 de fora',

  'p-h': 'Seus canvases são um arquivo no seu disco',
  'p-p': 'Cada canvas fica num arquivo SQLite na sua pasta pessoal. O que sai do computador é a pergunta e os cards acima dela, pelo Claude Code, e mais nada.',
  'p-s1': 'Onde roda', 'p-s2': 'Conta', 'p-s3': 'Telemetria e análises', 'p-s4': 'Código-fonte',
  'p-v1': 'No seu computador', 'p-v2': 'Não precisa', 'p-v3': 'Nenhuma', 'p-v4': 'Aberto, licença MIT',
  'p-here': 'Seu computador', 'p-n1': 'Seu navegador', 'p-n2s': 'servidor local', 'p-n3': 'Seus canvases', 'p-n3s': 'um arquivo SQLite',
  'p-n4': 'Sua IA', 'p-n4s': 'pelo Claude Code', 'p-tag': 'a pergunta e o caminho', 'p-pause': 'Pausar a animação',
  'p-cap': 'Seu navegador e o arquivo dos seus canvases ficam no seu computador com o SideThreads; só a pergunta e os cards acima dela saem para a sua IA, e a resposta volta.',
  'p-link': 'Leia cada linha no GitHub',

  'i-h': 'Dois comandos no terminal',
  'i-p': 'Baixe o código, abra a pasta no terminal e rode estes comandos. Ele mostra um endereço; abra no navegador.',
  'i-needs': 'Você precisa do Node.js 22.5 ou mais novo e do Claude Code com login feito. Hoje o SideThreads fala com a sua IA pelo Claude Code; outros provedores de IA e um app para desktop estão no roadmap.',
  'i-link': 'Baixar o código no GitHub', 'i-term': 'Terminal, na pasta sidethreads', 'copy': 'Copiar',

  'f-h': 'Antes de baixar',
  'f-p': 'Faltou algo? Pergunte no GitHub, onde ficam o código e as issues.',
  'f-l1': 'Abrir uma issue no GitHub', 'f-l2': 'Ler o README',
  'q1': 'Funciona com ChatGPT ou Gemini?', 'a1': 'Ainda não. Hoje ele roda pelo Claude Code, no plano do Claude que você já tem. Outros provedores estão no roadmap.',
  'q2': 'Preciso de uma chave de API?', 'a2': 'Não. Ele usa o login que o Claude Code já tem, então as perguntas contam no seu plano, sem cobrança por uso.',
  'q3': 'O que a IA vê?', 'a3': 'Só os cards no caminho da sua pergunta. Ela não recebe ferramentas, então não abre seus arquivos nem executa nada.',
  'q4': 'Onde ficam meus canvases?', 'a4': 'Em um arquivo SQLite na sua pasta pessoal. Nada é sincronizado nem enviado; copie o arquivo e você tem um backup.',
  'q5': 'O que roda por baixo?', 'a5': 'Um pequeno servidor Node em 127.0.0.1. Cada pergunta inicia o Claude Code CLI em modo print, com ferramentas, servidores MCP e suas configurações desligados. O README lista cada flag.',
  'q6': 'É feito pela Anthropic?', 'a6': 'Não. É um projeto independente e open source, sob a licença MIT.',

  'c-h': 'Volte naquela resposta e pergunte sobre a linha que você pulou',
  'c-p': 'Grátis, licença MIT. O código está no GitHub.',
  'c-lede': 'Ramos para as suas conversas com IA.',
  'c-prod': 'Produto', 'c-try': 'Experimente', 'c-proj': 'Projeto', 'c-lic': 'Licença', 'c-sec': 'Segurança',
  'legal': '&copy; 2026 SideThreads. Sem vínculo com a Anthropic nem com outros provedores de IA.',
};
const META = {
  en: { title: 'SideThreads: ask about one line without losing the chat',
        desc: 'Select any passage in an AI answer and ask about it. The reply opens beside it as a branch, and the main chat stays where you were reading. Free, MIT, runs on your computer.' },
  pt: { title: 'SideThreads: tire a dúvida de uma linha sem perder a conversa',
        desc: 'Selecione qualquer trecho de uma resposta de IA e pergunte. A resposta abre do lado, como um ramo, e a conversa principal fica onde você estava lendo. Grátis, MIT, roda no seu computador.' },
};
const UI = {
  en: { lang: 'PT', langAria: 'Ver em português', dark: 'Switch to dark theme', light: 'Switch to light theme', copied: 'Copied' },
  pt: { lang: 'EN', langAria: 'View in English', dark: 'Mudar para o tema escuro', light: 'Mudar para o tema claro', copied: 'Copiado' },
};

const d = document.documentElement;
const EN = new WeakMap();   /* each element's English, read from the markup the first time it is swapped */
const store = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
export const lang = () => (d.lang.startsWith('pt') ? 'pt' : 'en');

function applyLang(l, first) {
  d.lang = l === 'pt' ? 'pt-BR' : 'en';
  const swap = (sel, key, get, set) => document.querySelectorAll(sel).forEach(el => {
    const k = el.getAttribute(key);
    if (!(k in PT)) return;
    const saved = EN.get(el) || {};
    if (saved[key] === undefined) { saved[key] = get(el); EN.set(el, saved); }
    set(el, l === 'pt' ? PT[k] : saved[key]);
  });
  swap('[data-i18n]', 'data-i18n', el => el.innerHTML, (el, v) => { el.innerHTML = v; });
  swap('[data-i18n-aria]', 'data-i18n-aria', el => el.getAttribute('aria-label') || '', (el, v) => el.setAttribute('aria-label', v));
  swap('[data-i18n-ph]', 'data-i18n-ph', el => el.getAttribute('placeholder') || '', (el, v) => el.setAttribute('placeholder', v));
  document.title = META[l].title;
  document.querySelector('meta[name="description"]')?.setAttribute('content', META[l].desc);
  document.querySelectorAll('[data-diagram-pt]').forEach(el => {
    if (el.dataset.diagramEn === undefined) el.dataset.diagramEn = el.dataset.diagram;
    el.dataset.diagram = l === 'pt' ? el.dataset.diagramPt : el.dataset.diagramEn;
    if (!first && window.TPDiagram) window.TPDiagram.mount(el, JSON.parse(el.dataset.diagram));
  });
  const b = document.querySelector('[data-st-lang]');
  if (b) { b.querySelector('span').textContent = UI[l].lang; b.setAttribute('aria-label', UI[l].langAria); }
  syncTheme();
  if (!first) document.dispatchEvent(new CustomEvent('st:lang', { detail: l }));
}

function syncTheme() {
  const dark = d.dataset.theme === 'dark';
  const b = document.querySelector('[data-st-theme]');
  if (b) { b.setAttribute('aria-label', UI[lang()][dark ? 'light' : 'dark']); b.setAttribute('aria-pressed', String(dark)); }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#141311' : '#f6f3ee');
}

applyLang(lang(), true);

document.querySelector('[data-st-lang]')?.addEventListener('click', () => {
  const l = lang() === 'pt' ? 'en' : 'pt';
  store('st-lang', l);
  applyLang(l, false);
});
document.querySelector('[data-st-theme]')?.addEventListener('click', () => {
  d.dataset.theme = d.dataset.theme === 'dark' ? 'light' : 'dark';
  store('st-theme', d.dataset.theme);
  syncTheme();
  document.dispatchEvent(new CustomEvent('st:theme'));
});
/* follow the system while the visitor has not chosen */
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
  let saved = null; try { saved = localStorage.getItem('st-theme'); } catch { /* */ }
  if (saved) return;
  d.dataset.theme = e.matches ? 'dark' : 'light';
  syncTheme();
});

/* the copy button on the install block */
document.querySelectorAll('[data-st-copy]').forEach(btn => btn.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(btn.dataset.stCopy); } catch { return; }
  const was = btn.innerHTML;
  btn.textContent = UI[lang()].copied;
  setTimeout(() => { btn.innerHTML = was; }, 1600);
}));
