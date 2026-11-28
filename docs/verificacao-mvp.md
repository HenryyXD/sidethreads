# Verificação de aceite do MVP (fases 0–2)

Data: 2026-11-28. Windows 10, Node 22, Claude Code 2.1.332, modelo Haiku. Ambiente de desenvolvimento (`npm run dev`, dados em `.data/`), navegador embutido do app.

## Passo 1: testes e tipos

| Comando | Resultado |
|---|---|
| `npm run typecheck` (raiz) | shared, server e web sem erros |
| `npm test` (raiz) | 16 arquivos, 113 testes, todos passando (antes da correção abaixo) |

## Critério 1: nada se move sem ação minha

Projeto "Verificação MVP", canvas "Critérios".

1. Fiz 6 perguntas na thread principal pelo campo de baixo. Os cards entraram empilhados em `y = 0, 267, 557, 870, 1160, 1450`, sem sobreposição. A câmera ficou parada enquanto eles entravam fora da tela.
2. Cliquei no card 1 e desci com ↓ ↓ até o card 3. A câmera foi até ele, por ação minha. Viewport anotado: `x=178, y=-338.5, zoom=1`.
3. Com o card 3 selecionado o campo mostrou "vai abrir um novo ramo". Mandei 10 mensagens: a 1ª abriu o Ramo 1 à direita do card 3 (`x=500, y=557`), e as outras 9 continuaram no ramo (`y` de 755 a 2592).
4. Depois das 10 mensagens o viewport salvo e o do DOM continuaram `178, -338.5, 1`, e as 6 posições da thread principal não mudaram.

**Passou.**

## Critério 2: só o login do plano

- O `/health` não expõe `authSource`. A garantia está no código: [claudeCli.ts](../server/src/provider/claudeCli.ts) interrompe a chamada se o primeiro evento `meta` tiver origem diferente de `plan`, ou se chegar texto antes de qualquer `meta` (origem desconhecida), com a mensagem "O CLI não está usando o login do plano…". Os testes de `claudeCli` (com um CLI falso) cobrem a origem por API key e a ausência do evento; os de `streamEvents` cobrem `none → plan`, `ANTHROPIC_API_KEY → api-key` e `/login managed key → api-key`.
- As 21 perguntas desta verificação (6 + 10 + 1 + 4) terminaram como `done`, ou seja, todas passaram por essa checagem com `authSource=plan`.
- `removedEnv: []` no `/health`: nenhuma variável de chave de API estava no ambiente do servidor.
- **Pendente com o usuário:** conferir no painel do plano (claude.ai → Uso) que essas perguntas contaram no limite do plano e que não apareceu cobrança de API.

**Passou (o lado do código); falta a conferência do uso no plano.**

## Critério 3: tudo volta depois de reiniciar

Parei o servidor de desenvolvimento, iniciei de novo e recarreguei a página:

- o canvas ativo "Critérios" reabriu sozinho (breadcrumb "Verificação MVP / Critérios");
- os 16 cards apareceram nas mesmas posições;
- o viewport voltou exatamente para `178, -338.5, 1`.

**Passou.**

## Passo 5: stress manual

| Teste | Resultado |
|---|---|
| Parar no meio | Pedi uma lista de 40 itens e cliquei em Parar durante o streaming. O card ficou `stopped` com 2192 caracteres guardados e o rótulo "Parado". |
| Acentos e emoji | A pergunta `Coração, ação, pão e 🌍🔥✨ … "olá 👋"` foi e voltou intacta: a resposta gravada foi `Coração, ação, pão e 🌍🔥✨\n\nolá 👋`. |
| 4 ramos em paralelo | Mandei 4 perguntas longas ao mesmo tempo, todas abrindo ramo no mesmo card. Aos 2,5 s três estavam `streaming` e o 4º `queued` (limite global de 3). O 4º começou quando uma vaga abriu, e os quatro terminaram `done`. As colunas ficaram lado a lado em `x = 500, 1000, 1500, 2000`, sem sobreposição. |

## Defeito encontrado e corrigido

**O primeiro card de um canvas vazio não aparecia até recarregar a página.** Era uma corrida:
1. O card era colocado e a posição salva.
2. Uma recarga do grafo pedida antes, pelo evento SSE do card ainda desconhecido, chegava depois e trazia o card de novo sem posição.
3. O app achava que o card já tinha sido colocado e o deixava fora da tela.

A correção, `settlePlacements` em `web/src/canvas/placement.ts`, guarda a posição escolhida e a reaplica se uma recarga antiga trouxer o card sem posição. O teste é `placement.test.ts › settlePlacements`, que falhou antes da correção e passa depois dela. Conferido no navegador: o primeiro card do canvas "Stress" apareceu na hora.
