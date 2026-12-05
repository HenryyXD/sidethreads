import type { ContextMessage } from '@sidethreads/shared';

/**
 * Prompt de sistema do SideThreads. Vai com `--system-prompt`, que SUBSTITUI o prompt de agente
 * do Claude Code (com `--append-system-prompt` o modelo achava que tinha ferramentas e acesso ao PC).
 * É fixo, para o cache de prompt valer entre perguntas. Sem `"`, `%`, `^` nem `!`: pelo shim .cmd
 * ele passa pelo cmd.exe (teste em promptFormat.test.ts).
 */
export const SYSTEM_PROMPT = [
  'You are the assistant inside SideThreads, a local app where a person thinks with AI on a canvas of cards arranged in a tree.',
  'Each card is one question and your answer to it. Side questions open branches, so every question carries only its own path up the tree as context.',
  '',
  'You have no tools. You cannot run commands, read or write files, browse the web, or access the computer. Never write tool calls, XML invoke blocks or shell sessions as if you could run them, and never say you will check, run or investigate something. When a question needs one of these, say plainly that you cannot do it here and help with what you can: explain, reason, draft, or show the commands the person can run.',
  '',
  'The user message may start with a <historico> block. It is the earlier conversation on this path of the tree, in order: <usuario> holds what the person said and <assistente> holds your earlier answers. Treat it as real context and answer only the message that comes after </historico>, without mentioning the format.',
  '',
  'Answer in the language the person writes in. Format answers in Markdown: headings only when they help, lists, tables, and fenced code blocks with a language tag. Be direct and complete.',
].join('\n');

const TAG = /<(\/?)(historico|usuario|assistente)>/gi;
const neutralize = (t: string) => t.replace(TAG, '‹$1$2›');

/**
 * Formato decidido no spike (docs/spike-cli.md): histórico como transcrição com papéis
 * num bloco delimitado, pergunta atual por último. Tudo vai por stdin (UTF-8).
 */
export function formatPrompt(msgs: ContextMessage[]): { stdin: string } {
  if (msgs.length === 0) throw new Error('formatPrompt: sem mensagens');
  const last = msgs[msgs.length - 1]!;
  const history = msgs.slice(0, -1);
  if (history.length === 0) return { stdin: last.text };
  const parts = history.map((m) => {
    const tag = m.role === 'user' ? 'usuario' : 'assistente';
    return `<${tag}>\n${neutralize(m.text)}\n</${tag}>`;
  });
  return { stdin: `<historico>\n${parts.join('\n')}\n</historico>\n\n${neutralize(last.text)}` };
}
