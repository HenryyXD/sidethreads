/* Language (EN / PT-BR), theme (dark by default), page-motion switch, copy buttons and the mobile menu.
   English is the markup; Portuguese lives here, keyed by data-i18n (innerHTML), data-i18n-aria (aria-label)
   and data-i18n-ph (placeholder). The page script (st.js) listens for "st:lang", "st:theme" and "st:motion". */
const PT = {
  'skip': 'Pular para o conteúdo',
  'nav': 'Principal',
  'menu': 'Menu',
  'n-uses': 'Usos', 'n-how': 'Como funciona', 'n-feat': 'Novidades', 'n-privacy': 'Privacidade', 'n-install': 'Instalar', 'n-faq': 'Dúvidas',
  'cta': 'Pegar no GitHub', 'cta2': 'Como instalar',
  'badge': 'Layout automático, editar e mover cards, detalhes do card',
  'h1': 'Um canvas para conversar com a IA <em>em ramos</em>',
  'lead': 'Selecione um trecho de qualquer resposta e pergunte sobre ele. A resposta abre ao lado e a conversa principal continua onde você parou. Roda no seu computador, com o seu login do Claude.',
  'facts': 'Fatos',
  'chip1': 'Licença MIT', 'chip2': 'Um arquivo SQLite no seu disco', 'chip3': 'Sem telemetria', 'chip4': 'Node 22.5 ou mais novo',

  'app-aria': 'Um canvas do SideThreads que roda uma demonstração curta. Você também pode clicar num trecho para testar. As respostas foram escritas antes.',
  'd-pause': 'Pausar a demonstração',
  'pop-aria': 'Trecho',
  's-new': '+ Novo canvas', 's-projects': 'Projetos',
  's-trips': 'Viagens', 's-japan': 'Japão em abril', 's-lisbon': 'Fim de semana em Lisboa',
  's-study': 'Estudos', 's-home': 'Casa', 's-work': 'Trabalho',
  's-conn': 'Claude conectado',
  'crumb': '<b>Viagens</b> / Japão em abril',
  'g1': 'Escolha um trecho', 'g2': 'Pergunte', 'g3': 'Veja a resposta',
  'pop': 'Perguntar sobre isto', 'newresp': 'Nova resposta',
  'replying': 'Respondendo em:', 'q-aria': 'Sua pergunta', 'q-ph': 'Pergunte algo…',
  'reset': 'Recomeçar', 'kbd': 'Enter envia', 'send': 'Enviar',

  'u-h': 'A dúvida aparece no meio da resposta',
  'u-p': 'Escolha uma situação. Cada uma mostra uma resposta e o ramo que alguém abriu a partir de uma frase dela.',
  'u-tabs': 'Situações',
  't-study': 'Estudo', 't-trip': 'Viagem', 't-lease': 'Contrato', 't-work': 'Trabalho',
  'us-sit': 'Você estuda vacinas para uma prova e esbarra num termo que conhece só pela metade.',
  'us-q': 'Como as vacinas treinam o sistema imune?',
  'us-a': 'A vacina mostra ao corpo um pedaço inofensivo de um patógeno. O sistema imune produz anticorpos contra ele e depois guarda <span class="st-mark">células B de memória</span> que reconhecem o invasor de verdade, então uma infecção futura é combatida em dias, não em semanas.',
  'us-bq': 'Quanto tempo elas duram?', 'us-quote': 'células B de memória',
  'us-ba': 'Depende da vacina. Depois da vacina de sarampo, a proteção costuma durar a vida toda. No tétano, os anticorpos caem, então adultos tomam reforço a cada dez anos. As células de memória costumam durar mais que os anticorpos, por isso o reforço age tão rápido.',
  'ut-sit': 'Os dias 5 a 8 em Kyoto já estão fechados e falta um detalhe de um lugar só.',
  'ut-q': 'Planeje 10 dias no Japão em abril',
  'ut-a': 'Os dias 5 a 8 são de Kyoto. Comece uma manhã no <span class="st-mark">Fushimi Inari</span> e, à tarde, caminhe pelo bambuzal de Arashiyama. Reserve um dia inteiro para Nara e seu parque dos cervos, a cerca de uma hora de trem.',
  'ut-bq': 'Que horas devo chegar?', 'ut-quote': 'Fushimi Inari',
  'ut-ba': 'Antes das 8h, se der. O santuário nunca fecha, e os primeiros portões ficam vazios de manhã cedo. No meio da manhã o começo da trilha lota. A maioria volta no cruzamento Yotsutsuji, uns 45 minutos de subida, que também tem a melhor vista da cidade.',
  'ul-sit': 'Você e um colega assinam um aluguel na semana que vem e uma cláusula te trava.',
  'ul-q': 'Com o que estou concordando neste contrato de aluguel?',
  'ul-a': 'Um contrato de 12 meses com aluguel fixo e caução de dois meses. Você e seu colega assinam como locatários com <span class="st-mark">responsabilidade solidária</span>. Reparos por desgaste normal são do proprietário; danos causados por vocês ficam com vocês.',
  'ul-bq': 'Eu pago se meu colega não pagar?', 'ul-quote': 'responsabilidade solidária',
  'ul-ba': 'Em geral, sim. A responsabilidade solidária permite ao proprietário cobrar o aluguel inteiro de qualquer um dos locatários, não só a sua parte. Depois você pode tentar reaver a parte do colega. As regras mudam de um lugar para outro, então confira as suas ou procure um serviço de orientação ao inquilino.',
  'uw-sit': 'Seu gestor quer a atualização do lançamento em três linhas.',
  'uw-q': 'Resuma a atualização do lançamento para a liderança',
  'uw-a': 'O lançamento continua marcado para o dia 14. O design está pronto e os artigos de ajuda estão em revisão. O <span class="st-mark">caminho crítico</span> passa por três etapas, e a primeira está dois dias atrasada.',
  'uw-bq': 'O que está nele agora?', 'uw-quote': 'caminho crítico',
  'uw-ba': 'A revisão de pagamentos, depois o envio para a loja de apps e, por fim, o e-mail de lançamento. Cada etapa espera a anterior, então os dois dias perdidos na revisão de pagamentos empurram o lançamento para o dia 16, a não ser que ela termine antes. Os artigos de ajuda podem atrasar sem mudar a data.',

  'h-h': 'Cada pergunta leva só o seu próprio caminho',
  'h-p': 'Quando você pergunta dentro de um ramo, o SideThreads envia os cards desse ramo até a primeira pergunta, em ordem. Os outros ramos ficam de fora, e uma pergunta sobre ramen em Osaka não arrasta a conta do JR Pass para a resposta.',
  'h-s1': 'Selecione', 'h-s1p': 'Marque uma frase de qualquer resposta e clique em Perguntar sobre o trecho selecionado.',
  'h-s2': 'Pergunte', 'h-s2p': 'Um ramo abre ao lado do card, com a citação no topo. A coluna principal não se mexe.',
  'h-s3': 'Ramifique de novo', 'h-s3p': 'Ramos podem ter ramos. Até três perguntas rodam ao mesmo tempo.',
  'h-link': 'O que uma pergunta envia, no README',
  'h-aria': 'Uma árvore de seis cards. O caminho de um ramo até a primeira pergunta está aceso e é enviado. Três outros cards ficam de fora.',
  't-pause': 'Pausar a animação',
  'tn1': '10 dias no Japão', 'tn2': 'O que reservo primeiro?', 'tn3': 'Melhor ramen em Osaka?', 'tn4': 'Vale o JR Pass?',
  'tn5': 'Suica em Kyoto?', 'tn6': 'Gion ou perto da estação?', 'tmain': 'Principal', 'tbranch': 'Ramo', 'tasking': 'Ramo, perguntando',
  'tsent': '3 cards enviados, 3 de fora',

  'f-eye': 'Novo na 0.2',
  'f-h': 'Um canvas que se organiza sozinho e cards que você pode mudar',
  'f-p': 'Os cards se arrumam como uma árvore, e cada um tem um menu para editar e mover.',
  'b1-h': 'Os cards se arrumam sozinhos',
  'b1-p': 'Um layout em árvore sem sobreposição, usando a altura real de cada card. Quando uma resposta cresce, o que pende dela desce. Arraste um card para fixá-lo. Organizar cards põe tudo em ordem de novo, inclusive os cards arrastados.',
  'b2-h': 'Edite uma pergunta como ramo',
  'b2-p': 'Mude o texto e a versão nova abre ao lado da antiga, que continua lá. Um card sem nada depois dele também pode ser trocado no lugar.',
  'b3-fh': 'Mover para…', 'b3-h': 'Mova um card',
  'b3-p': 'Escolha um novo pai. O card e tudo que vem depois dele vão juntos, e as próximas perguntas usam o novo caminho.',
  'b4-k1': 'Modelo', 'b4-k2': 'Tokens de entrada', 'b4-v2': 'novos, lidos do cache, gravados no cache',
  'b4-k3': 'Tokens de saída', 'b4-v3': 'por tentativa',
  'b4-k4': 'Custo equivalente na API', 'b4-v4': 'mostrado, não cobrado no seu plano',
  'b4-k5': 'Contexto', 'b4-v5': 'os cards que foram enviados',
  'b4-h': 'Veja o que uma resposta usou',
  'b4-p': 'Detalhes lista o modelo, quanto tempo levou, tokens de entrada (novos, lidos do cache, gravados no cache), tokens de saída e o custo que a CLI informa. Também lista os cards enviados como contexto, e um clique leva até um deles.',
  'b5-h': 'Três respostas ao mesmo tempo',
  'b5-p': 'Até três perguntas chegam juntas. As outras esperam na fila, e Parar encerra qualquer uma.',
  'b6-s': 'envia', 'b6-n': 'nova linha', 'b6-m': 'entre cards',
  'b6-h': 'Pensado para o teclado',
  'b6-p': 'Enter envia e Shift+Enter adiciona uma linha. As setas andam entre os cards, e Ctrl+roda do mouse dá zoom em qualquer ponto do canvas.',

  'p-eye': 'Privacidade',
  'p-h': 'Seus canvases ficam num arquivo SQLite, e só a pergunta sai do seu computador.',
  'p-p': 'O SideThreads é um servidor Node preso a 127.0.0.1 que serve o app web na mesma porta. Os canvases são linhas num arquivo SQLite na sua pasta pessoal. O único tráfego é a CLI do Claude Code falando com o serviço dela.',
  'p-k1': 'Servidor', 'p-v1': 'e nenhum outro endereço. Host e Origin são conferidos em toda requisição.',
  'p-k2': 'Dados', 'p-v2': 'guarda o arquivo. Use SIDETHREADS_DATA_DIR para mudar de lugar.',
  'p-k3': 'Login', 'p-v3': 'Só o login do plano. As variáveis de chave de API e de provedores de nuvem são removidas do ambiente da CLI.',
  'p-k4': 'Telemetria', 'p-v4': 'Nenhuma. O SideThreads não tem conta nem análise de uso.',
  'p-link': 'Ler as regras de segurança',
  'pf-here': 'Seu computador', 'pf-n1': 'Seu navegador', 'pf-n2s': 'servidor local',
  'pf-n3': 'Seus canvases', 'pf-n3s': 'um arquivo SQLite', 'pf-n4s': 'login do seu plano',
  'pf-tag': 'a pergunta e o caminho dela',
  'pf-cap': 'O navegador e o arquivo dos canvases ficam no seu computador com o SideThreads. Só a pergunta e os cards acima dela vão para o Claude Code, e a resposta volta.',
  'p-cmd': 'O que cada pergunta executa',

  'i-h': 'Três comandos no terminal',
  'i-p': 'Clone o repositório, instale e inicie. O último comando monta o app web, serve na porta 4317 e mostra o endereço.',
  'i-n1': 'para o servidor e o node:sqlite', 'i-n2': 'instalado e logado: rode claude uma vez', 'i-n3': 'nada a instalar, vem junto com o Node',
  'i-road': 'No roteiro: importar sessões do Claude Code, busca entre canvases, um pacote para desktop e outros provedores.',
  'copy': 'Copiar',
  'i-link': 'Início rápido no README',

  'q-h': 'Antes de instalar',
  'q-p': 'Faltou alguma coisa? O código e as issues ficam no GitHub.',
  'q-link': 'Abrir uma issue',
  'q1': 'Funciona com ChatGPT ou Gemini?', 'a1': 'Ainda não. Ele roda a CLI do Claude Code, então precisa dela. Outros provedores são o último item do roteiro.',
  'q2': 'Preciso de chave de API?', 'a2': 'Não. Ele usa o login que o Claude Code já tem, então as perguntas contam no seu plano. Se a CLI informar qualquer outra fonte de login, a pergunta para antes de chegar qualquer texto.',
  'q3': 'O que o modelo recebe?', 'a3': 'Os cards do que você perguntou até a primeira pergunta, em ordem, mais a sua pergunta e o trecho citado. Ramos irmãos nunca entram. A CLI roda sem ferramentas, sem servidores MCP e sem nenhuma configuração sua.',
  'q4': 'Onde ficam meus canvases?', 'a4': 'Num arquivo SQLite em <code translate="no">~/.sidethreads/</code>. Nada é sincronizado nem enviado. Copie o arquivo para fazer backup.',
  'q5': 'Dá para abrir em outro aparelho?', 'a5': 'Não. O servidor se recusa a iniciar em qualquer endereço que não seja 127.0.0.1, e foi feito para uma pessoa só. Não exponha a porta 4317 em rede.',
  'q6': 'Serve para programar?', 'a6': 'Não. É só texto: sem ferramentas, acesso a arquivos ou permissões. Serve para estudar, pesquisar e pensar em voz alta. Para código, continue com o Claude Code.',
  'q7': 'É da Anthropic?', 'a7': 'Não. É um projeto independente de código aberto, sob licença MIT. Claude e Claude Code são marcas da Anthropic, e o SideThreads só roda a CLI que você instalou.',

  'c-h': 'Abra uma resposta antiga e pergunte sobre a linha que você pulou',
  'c-p': 'Grátis, licença MIT, e o código está no GitHub.',
  'c-lede': 'Ramos para as suas conversas com IA.',
  'c-prod': 'Produto', 'c-try': 'Testar a demonstração', 'c-proj': 'Projeto', 'c-lic': 'Licença', 'c-log': 'Histórico de versões', 'c-sec': 'Segurança',
  'legal': '© 2026 SideThreads. Sem vínculo com a Anthropic nem com qualquer provedor de IA.',
};

const META = {
  en: { title: 'SideThreads: chat with AI in branches, on a canvas',
        desc: 'Select a passage in any AI answer and ask about it. The reply opens next to it as a branch and the main chat stays put. Open source (MIT), runs on your computer with your own Claude login.' },
  pt: { title: 'SideThreads: converse com a IA em ramos, num canvas',
        desc: 'Selecione um trecho de qualquer resposta da IA e pergunte sobre ele. A resposta abre ao lado, como um ramo, e a conversa principal fica parada. Código aberto (MIT), roda no seu computador com o seu login do Claude.' },
};
const UI = {
  en: { lang: 'PT', langAria: 'PT: ver em português', dark: 'Switch to dark theme', light: 'Switch to light theme', copied: 'Copied', failed: 'Copy failed', mPause: 'Pause page motion', mPlay: 'Resume page motion' },
  pt: { lang: 'EN', langAria: 'EN: view in English', dark: 'Mudar para o tema escuro', light: 'Mudar para o tema claro', copied: 'Copiado', failed: 'Não copiou', mPause: 'Pausar o movimento da página', mPlay: 'Retomar o movimento da página' },
};

const d = document.documentElement;
const EN = new WeakMap();
const store = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
export const lang = () => (d.lang || 'en').toLowerCase().startsWith('pt') ? 'pt' : 'en';
export const theme = () => d.dataset.theme === 'light' ? 'light' : 'dark';
export const motionOn = () => d.dataset.motion !== 'off';
window.ST_I18N = { PT, META };

function applyLang(l, first) {
  d.lang = l === 'pt' ? 'pt-BR' : 'en';
  const swap = (sel, attr, get, set) => document.querySelectorAll(sel).forEach(el => {
    const k = el.getAttribute(attr);
    if (!(k in PT)) return;
    const saved = EN.get(el) || {};
    if (saved[attr] === undefined) { saved[attr] = get(el); EN.set(el, saved); }
    set(el, l === 'pt' ? PT[k] : saved[attr]);
  });
  swap('[data-i18n]', 'data-i18n', el => el.innerHTML, (el, v) => { el.innerHTML = v; });
  swap('[data-i18n-aria]', 'data-i18n-aria', el => el.getAttribute('aria-label') || '', (el, v) => el.setAttribute('aria-label', v));
  swap('[data-i18n-ph]', 'data-i18n-ph', el => el.getAttribute('placeholder') || '', (el, v) => el.setAttribute('placeholder', v));
  document.title = META[l].title;
  for (const sel of ['meta[name="description"]', 'meta[property="og:description"]']) document.querySelector(sel)?.setAttribute('content', META[l].desc);
  document.querySelector('meta[property="og:title"]')?.setAttribute('content', META[l].title);
  sync();
  if (!first) document.dispatchEvent(new CustomEvent('st:lang', { detail: l }));
}
function sync() {
  const l = lang();
  const b = document.querySelector('[data-st-lang]');
  if (b) { b.querySelector('span').textContent = UI[l].lang; b.setAttribute('aria-label', UI[l].langAria); }
  const t = document.querySelector('[data-st-theme]');
  if (t) t.setAttribute('aria-label', theme() === 'dark' ? UI[l].light : UI[l].dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme() === 'dark' ? '#07090d' : '#f4f6fa');
  const m = document.querySelector('[data-st-motion]');
  if (m) { m.setAttribute('aria-pressed', String(!motionOn())); m.setAttribute('aria-label', motionOn() ? UI[l].mPause : UI[l].mPlay); }
}

applyLang(lang(), true);

document.querySelector('[data-st-lang]')?.addEventListener('click', () => {
  const l = lang() === 'pt' ? 'en' : 'pt';
  store('st-lang', l);
  applyLang(l, false);
});
document.querySelector('[data-st-theme]')?.addEventListener('click', () => {
  d.dataset.theme = theme() === 'dark' ? 'light' : 'dark';
  store('st-theme', d.dataset.theme);
  sync();
  document.dispatchEvent(new CustomEvent('st:theme'));
});
document.querySelector('[data-st-motion]')?.addEventListener('click', () => {
  if (motionOn()) d.dataset.motion = 'off'; else delete d.dataset.motion;
  store('st-motion', motionOn() ? 'on' : 'off');
  sync();
  document.dispatchEvent(new CustomEvent('st:motion'));
});

/* the mobile menu */
const toggle = document.querySelector('.nav__toggle'), links = document.getElementById('nav-links');
if (toggle && links) {
  const set = open => { toggle.setAttribute('aria-expanded', String(open)); d.classList.toggle('nav-open', open); };
  toggle.addEventListener('click', () => set(toggle.getAttribute('aria-expanded') !== 'true'));
  links.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { set(false); toggle.focus(); } });
}

/* the copy buttons on the install block */
document.querySelectorAll('[data-st-copy]').forEach(btn => btn.addEventListener('click', async () => {
  const label = btn.querySelector('span') || btn;
  const was = label.innerHTML, key = label.dataset.i18n;
  let ok = true;
  try { await navigator.clipboard.writeText(btn.dataset.stCopy); } catch { ok = false; }
  label.removeAttribute('data-i18n');
  label.textContent = ok ? UI[lang()].copied : UI[lang()].failed;
  btn.classList.toggle('is-ok', ok);
  setTimeout(() => { if (key) label.setAttribute('data-i18n', key); label.innerHTML = key && lang() === 'pt' ? PT[key] : was; btn.classList.remove('is-ok'); }, 1600);
}));
