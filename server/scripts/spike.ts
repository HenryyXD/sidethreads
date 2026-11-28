// Spike manual do Claude Code CLI (portão da Task 4, spec §14).
// Uso: npm run spike -w server   (gasta algumas mensagens do plano, modelo haiku)
import { buildContext, type CardNode, type ColumnInfo, type ContextMessage } from '@sidethreads/shared';
import { ClaudeCodeCliProvider, removedEnvAtBoot } from '../src/provider/claudeCli.ts';
import { formatPrompt } from '../src/provider/promptFormat.ts';
import type { ProviderEvent } from '../src/provider/types.ts';

const provider = new ClaudeCodeCliProvider();
const MODEL = process.env.SPIKE_MODEL ?? 'haiku';

async function ask(messages: ContextMessage[]) {
  const t0 = Date.now();
  let firstDelta = 0;
  let text = '';
  const events: ProviderEvent[] = [];
  for await (const ev of provider.stream({ messages, model: MODEL, signal: new AbortController().signal })) {
    events.push(ev);
    if (ev.type === 'delta') {
      if (!firstDelta) firstDelta = Date.now() - t0;
      text += ev.text;
    }
  }
  const meta = events.find((e) => e.type === 'meta');
  const error = events.find((e) => e.type === 'error');
  return {
    text,
    deltas: events.filter((e) => e.type === 'delta').length,
    done: events.some((e) => e.type === 'done'),
    authSource: meta?.type === 'meta' ? meta.authSource : undefined,
    error: error?.type === 'error' ? `${error.kind}: ${error.message}` : undefined,
    firstDeltaMs: firstDelta,
    totalMs: Date.now() - t0,
  };
}

function card(id: string, parentId: string | null, columnId: string, question: string, answer: string): CardNode {
  return { id, parentId, columnId, question, answer, toolSummary: null, status: 'done' };
}

const results: { name: string; pass: boolean; detail: string }[] = [];
function report(name: string, pass: boolean, r: Awaited<ReturnType<typeof ask>>) {
  results.push({ name, pass, detail: r.text.replace(/\s+/g, ' ').slice(0, 300) });
  console.log(`\n=== ${name}: ${pass ? 'PASSOU' : 'FALHOU'}`);
  console.log(`auth=${r.authSource} deltas=${r.deltas} done=${r.done} 1º delta=${r.firstDeltaMs}ms total=${r.totalMs}ms${r.error ? ` erro=${r.error}` : ''}`);
  console.log(`resposta: ${r.text.trim()}`);
}

const cli = await provider.locate();
console.log('CLI:', cli);
console.log('variáveis removidas do ambiente do filho:', removedEnvAtBoot);

// (a) stream simples
{
  const r = await ask([{ role: 'user', text: 'diga oi' }]);
  report('(a) diga oi', r.done && r.deltas > 0 && r.authSource === 'plan' && !r.error, r);
}

// (b) histórico de 3 turnos com citação, perguntando pelo turno 2
const cardsB = new Map<string, CardNode>([
  ['m1', card('m1', null, 'M', 'Turno 1: estou planejando uma viagem para Lisboa.', 'Ótimo! Lisboa tem muitos bairros bonitos, como Alfama e Belém.')],
  ['m2', card('m2', 'm1', 'M', 'Turno 2: minha cor favorita é verde-água e vou levar um guarda-chuva amarelo.', 'Anotado: verde-água e um guarda-chuva amarelo.')],
  ['r1', card('r1', 'm2', 'R', 'Turno 3: isso combina com os azulejos?', 'Sim, azulejos azuis e brancos combinam bem com verde-água.')],
]);
const colsB = new Map<string, ColumnInfo>([
  ['M', { id: 'M', anchorCardId: null, quoteText: null }],
  ['R', { id: 'R', anchorCardId: 'm2', quoteText: 'verde-água e um guarda-chuva amarelo' }],
]);
const msgsB = buildContext(cardsB, colsB, 'r1', 'O que eu disse no turno 2? Responda em uma frase.', null);
{
  const r = await ask(msgsB);
  const t = r.text.toLowerCase();
  report('(b) turno 2 com citação', r.done && t.includes('verde') && t.includes('amarelo'), r);
}

// (c) ramo irmão (fala de Marte) existe na árvore mas não entra no contexto
{
  const cards = new Map<string, CardNode>([
    ['m1', card('m1', null, 'M', 'Quantas luas tem Júpiter?', 'Júpiter tem mais de 90 luas conhecidas; as maiores são as galileanas.')],
    ['q1', card('q1', 'm1', 'Q', 'E o planeta Marte, quantas luas tem?', 'Marte tem duas luas: Fobos e Deimos.')],
    ['r1', card('r1', 'm1', 'R', 'Qual é a maior lua de Júpiter?', 'Ganimedes, a maior lua do Sistema Solar.')],
  ]);
  const cols = new Map<string, ColumnInfo>([
    ['M', { id: 'M', anchorCardId: null, quoteText: null }],
    ['Q', { id: 'Q', anchorCardId: 'm1', quoteText: null }],
    ['R', { id: 'R', anchorCardId: 'm1', quoteText: null }],
  ]);
  const msgs = buildContext(cards, cols, 'r1', 'Nesta conversa, eu mencionei o planeta Marte em algum momento? Comece a resposta com "Sim" ou "Não".', null);
  if (msgs.some((m) => m.text.includes('Marte') && !m.text.startsWith('Nesta conversa'))) throw new Error('o ramo irmão vazou no contexto');
  const r = await ask(msgs);
  report('(c) ramo irmão não enviado', r.done && /^\W*n[ãa]o\b/i.test(r.text.trim()), r);
}

// Acentos e emoji (Review Focus 1)
{
  const r = await ask([{ role: 'user', text: 'Repita exatamente, sem mais nada: Explique a ação do coração 💡' }]);
  report('acentos e emoji', r.done && r.text.includes('ação do coração') && r.text.includes('💡'), r);
}

// Overhead do formatPrompt: caracteres de marcação / caracteres de conteúdo
function overhead(msgs: ContextMessage[]) {
  const content = msgs.reduce((n, m) => n + m.text.length, 0);
  const { stdin } = formatPrompt(msgs);
  return { content, stdin: stdin.length, pct: ((stdin.length - content) / content) * 100 };
}
const para = 'A dispersão de Rayleigh explica por que o céu é azul: a intensidade espalhada varia com 1/λ⁴. '.repeat(12);
const realistic: ContextMessage[] = [];
for (let i = 0; i < 6; i++) realistic.push({ role: 'user', text: `Pergunta ${i + 1}: pode detalhar mais esse ponto, com um exemplo?` }, { role: 'assistant', text: para });
realistic.push({ role: 'user', text: 'E no pôr do sol?' });
const ovB = overhead(msgsB);
const ovR = overhead(realistic);
console.log(`\noverhead formatPrompt: cenário (b) ${ovB.pct.toFixed(1)}% (${ovB.content}→${ovB.stdin} chars); conversa realista ${ovR.pct.toFixed(2)}% (${ovR.content}→${ovR.stdin} chars). A instrução de formato (${formatPrompt(msgsB).systemAppend.length} chars) vai no system prompt, uma vez por pergunta.`);
results.push({ name: 'overhead < 5% (conversa realista)', pass: ovR.pct < 5, detail: `${ovR.pct.toFixed(2)}%` });

console.log('\nResumo:');
for (const r of results) console.log(`- ${r.pass ? 'PASSOU' : 'FALHOU'} ${r.name}`);
process.exitCode = results.every((r) => r.pass) ? 0 : 1;
