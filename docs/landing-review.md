# Landing page: comparação e nova copy (2026-11-30)

Prints de referência tirados a 1440x900: nosso site (tema escuro, 7 telas), e os sites de tecnologia mais elogiados pelo design: Stripe, Family, Framer, Vercel, Cursor, Raycast, Linear e Granola.

## O que os melhores sites de tecnologia têm em comum

- **Uma peça visual que se mexe no hero:**
  - a onda de cor do Stripe;
  - o triângulo com halo do Vercel;
  - as faixas vermelhas do Raycast;
  - o prompt com brilho do Framer.

  É uma forma só, grande, com movimento lento e contínuo. A nossa primeira tela tem o canvas (ótimo), mas nada vivo em volta dele.
- **O título entra com movimento:** o Family monta o título palavra por palavra, e o Framer e o Cursor revelam o produto no scroll. O movimento é curto (300 a 600 ms), com easing suave, e acontece uma vez.
- **Contraste extremo de tamanho:** título enorme (Vercel e Stripe usam cerca de 72 a 96 px), texto de apoio pequeno e muito ar em volta. O nosso h2 é médio e os painéis são grandes demais para o conteúdo, então tudo fica no meio-termo.
- **Interação que o visitante sente:** o Family tem botões com mola e cartões que se deslocam com física, e o Raycast e o Linear deixam usar o teclado na página. O nosso canvas jogável já é isso, e é o maior trunfo da página: deve ser anunciado ("selecione uma palavra azul").
- **Prova logo abaixo da dobra:** o Stripe e o Vercel mostram uma faixa de logos de clientes. Para nós: estrelas e forks do GitHub.

## Nicho (só para referência): Slashspace

Slashspace (antigo rabbitholes.ai) é um canvas de IA com ramos e também roda no plano do Claude Code. O título deles fala da tarefa: "Spread your entire project on an AI canvas". Cada feature vem com o próprio título curto ("Fork any answer. Never scroll back again."), e a página tem prova social (4,9 no Product Hunt, "2.500+ pessoas"). Por fim, um texto do fundador em primeira pessoa explica por que o app existe.

O que só nós temos e precisa aparecer: grátis, MIT, roda local, nenhuma conta, e a IA só lê o ramo onde você está. É aí que está a identidade, e hoje isso some no meio de frases genéricas.

## O que os sites que dão certo fazem e o nosso não faz

| | Granola / Linear / Raycast / Slashspace | Nosso |
|---|---|---|
| Título | Fala da dor ou da tarefa concreta ("for back-to-back meetings") | Slogan de duas ordens ("Ask the side question. Keep the conversation.") |
| Produto na primeira tela | Grande, com dados de verdade | Bom: o canvas jogável é nosso ponto forte |
| Ritmo das seções | Um título curto por feature, uma imagem grande | Painéis grandes com o conteúdo pequeno no meio (casos de uso, árvore, instalação) |
| Prova | Estrelas, logos, números | Nenhuma (dá para usar estrelas do GitHub quando tiver) |
| Voz | Um detalhe específico por frase (nomes, horários, números) | Frases que serviriam para qualquer app de IA |

## Por que a copy soa como IA

A página "Signs of AI writing" da Wikipedia descreve o mecanismo: o modelo puxa para o meio estatístico e troca o fato específico por uma descrição genérica e positiva. Os sinais que aparecem no nosso texto:

- **Slogan em pares e em trios:** "Ask the side question. Keep the conversation.", "Free, open source, on your computer.", "Studying, planning a trip, reading the fine print or catching up at work".
- **Categoria vaga no lugar do que o app faz:** "a canvas for thinking with your AI".
- **Benefício abstrato:** "answers stay focused", "never fills up with detours".
- **Clichês de fechamento:** "in a few minutes", "has a place".
- **Fórmula visual:** uma palavra em itálico em todo h2. Repetida seis vezes, vira molde.

Regra para reescrever: cada frase leva um fato que só vale para o SideThreads (selecionar uma linha, o ramo ao lado, o arquivo SQLite, o plano do Claude que você já paga) ou um detalhe do exemplo (JR Pass, ramen em Osaka). Sem tríades, sem "não X, é Y", sem adjetivos de valor.

## Nova copy (PT / EN)

| Onde | PT | EN |
|---|---|---|
| h1 | Tire a dúvida de uma linha sem perder a conversa inteira. | Ask about one line without losing the whole chat. |
| lead | Selecione qualquer trecho de uma resposta e pergunte. A resposta abre do lado, como um ramo, e a conversa principal fica parada onde você estava lendo. Roda no seu computador, no plano do Claude que você já paga. | Select any passage in an answer and ask. The reply opens beside it as a branch, and the main chat stays where you were reading. It runs on your computer, on the Claude plan you already pay for. |
| usos h2 | A dúvida sempre aparece no meio do parágrafo | The question always shows up mid-paragraph |
| usos p | Escolha uma aba. Cada uma mostra uma resposta e o ramo que alguém abriu a partir de uma palavra dela. | Pick a tab. Each one shows an answer and the branch someone opened from one word in it. |
| como h2 | Sua IA só lê o ramo onde você está | Your AI only reads the branch you're in |
| como p | Quando você pergunta num ramo, o SideThreads envia os cards desse ramo até a primeira pergunta, em ordem. Os outros ramos ficam de fora, então a dúvida sobre ramen em Osaka não arrasta a conta do JR Pass para a resposta. | When you ask from a branch, SideThreads sends that branch's cards up to the first question, in order. The other branches stay out, so a question about ramen in Osaka doesn't drag the JR Pass math into the answer. |
| privacidade h2 | Seus canvases são um arquivo no seu disco | Your canvases are one file on your disk |
| privacidade p | Cada canvas fica num arquivo SQLite na sua pasta pessoal. O que sai do computador é a pergunta e os cards acima dela, pelo Claude Code, e mais nada. | Every canvas lives in one SQLite file in your home folder. What leaves your computer is the question and the cards above it, through Claude Code, and nothing else. |
| tag do diagrama | pergunta + o caminho dela | the question and its path |
| instalar h2 | Dois comandos no terminal | Two commands in a terminal |
| FAQ h2 | Antes de baixar | Before you download |
| fechamento h2 | Volte naquela resposta e pergunte sobre a linha que você pulou | Go back to that answer and ask about the line you skipped |
| fechamento p | Grátis, licença MIT. O código está no GitHub. | Free, MIT license. The code is on GitHub. |
| tagline do rodapé | Ramos para as suas conversas com IA. | Branches for your AI chats. |

Correção de honestidade: o texto antigo dizia que só a pergunta sai do computador. Na verdade sai a pergunta e o caminho de cards acima dela (é o que a seção "Como funciona" mostra). A nova copy diz isso.

## Design: o que mudar

1. **Itálico só no h1.** Tirar o `<em>` dos outros h2 para quebrar o molde.
2. **Casos de uso e árvore:** os cards ocupam menos de metade do painel. Aumentar a escala dos cards ou baixar a altura do painel, para o conteúdo encher o quadro, como no Granola.
3. **Instalação:** o terminal pequeno num quadro de 640 px. O quadro deve abraçar o terminal.
4. **Prender o visitante (próximos passos):**
   - um "antes e depois" (chat normal rolando 40 mensagens vs. o ramo ao lado);
   - um convite no hero ("selecione qualquer palavra azul");
   - estrelas do GitHub no lugar da prova social, quando houver.
