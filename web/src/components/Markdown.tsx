import { memo, useEffect, useState } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useT } from '../i18n/index.ts';
import { CopyButton } from './CopyButton.tsx';

type HastNode = { type: string; value?: string; tagName?: string; properties?: Record<string, unknown>; children?: HastNode[] };

function textOf(n: HastNode | undefined): string {
  if (!n) return '';
  if (n.type === 'text') return n.value ?? '';
  return (n.children ?? []).map(textOf).join('');
}

const cache = new Map<string, string>();

/** Bloco de código. Só destaca com Shiki quando o card terminou (streaming usa texto puro). */
function CodeBlock({ code, lang, highlight }: { code: string; lang: string; highlight: boolean }) {
  const key = `${lang}\u0000${code}`;
  const [html, setHtml] = useState<string | null>(() => cache.get(key) ?? null);

  useEffect(() => {
    if (!highlight || cache.has(key)) {
      setHtml(cache.get(key) ?? null);
      return;
    }
    let alive = true;
    void (async () => {
      const { codeToHtml } = await import('shiki');
      const opts = { themes: { light: 'github-light', dark: 'github-dark' }, defaultColor: 'light' } as const;
      let out: string;
      try {
        out = await codeToHtml(code, { lang: lang || 'text', ...opts });
      } catch {
        out = await codeToHtml(code, { lang: 'text', ...opts });
      }
      cache.set(key, out);
      if (alive) setHtml(out);
    })().catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [key, code, lang, highlight]);

  return (
    <div className="code-block">
      {/* O HTML do Shiki é gerado a partir do texto (escapado); nunca é HTML vindo da resposta. */}
      {html ? (
        <div dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <pre>
          <code>{code}</code>
        </pre>
      )}
      {highlight && <CodeCopy code={code} />}
    </div>
  );
}

function CodeCopy({ code }: { code: string }) {
  const t = useT();
  return <CopyButton text={code} label={t('copy.code')} className="code-copy nodrag" />;
}

function components(highlight: boolean): Components {
  return {
    pre: ({ node }) => {
      const codeEl = (node as HastNode | undefined)?.children?.find((c) => c.tagName === 'code');
      const cls = codeEl?.properties?.className;
      const list = Array.isArray(cls) ? cls.map(String) : [];
      const lang = list.find((c) => c.startsWith('language-'))?.slice(9) ?? '';
      return <CodeBlock code={textOf(codeEl).replace(/\n$/, '')} lang={lang} highlight={highlight} />;
    },
    a: ({ href, children }) => (
      <a href={href} target="_blank" rel="noreferrer noopener">
        {children}
      </a>
    ),
    // Imagens externas fariam requisição de rede: mostramos só o link.
    img: ({ src, alt }) => (
      <a href={typeof src === 'string' ? src : undefined} target="_blank" rel="noreferrer noopener">
        {alt || (typeof src === 'string' ? src : '')}
      </a>
    ),
  };
}

const plain = components(false);
const highlighted = components(true);

export const Markdown = memo(function Markdown({ text, highlight }: { text: string; highlight: boolean }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={highlight ? highlighted : plain}>
      {text}
    </ReactMarkdown>
  );
});
