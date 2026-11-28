import type { ContextMessage } from '@sidethreads/shared';

export const SYSTEM_APPEND =
  'A mensagem do usuário pode começar com um bloco <historico>…</historico>. ' +
  'Ele é a conversa anterior desta mesma conversa, em ordem: <usuario> são as mensagens do usuário e <assistente> são as suas respostas. ' +
  'Considere esse histórico como contexto real e responda só à mensagem que vem depois de </historico>, sem comentar o formato.';

const TAG = /<(\/?)(historico|usuario|assistente)>/gi;
const neutralize = (t: string) => t.replace(TAG, '‹$1$2›');

/**
 * Formato decidido no spike (docs/spike-cli.md): histórico como transcrição com papéis
 * num bloco delimitado, pergunta atual por último. Tudo vai por stdin (UTF-8).
 */
export function formatPrompt(msgs: ContextMessage[]): { systemAppend: string; stdin: string } {
  if (msgs.length === 0) throw new Error('formatPrompt: sem mensagens');
  const last = msgs[msgs.length - 1]!;
  const history = msgs.slice(0, -1);
  if (history.length === 0) return { systemAppend: '', stdin: last.text };
  const parts = history.map((m) => {
    const tag = m.role === 'user' ? 'usuario' : 'assistente';
    return `<${tag}>\n${neutralize(m.text)}\n</${tag}>`;
  });
  return {
    systemAppend: SYSTEM_APPEND,
    stdin: `<historico>\n${parts.join('\n')}\n</historico>\n\n${neutralize(last.text)}`,
  };
}
