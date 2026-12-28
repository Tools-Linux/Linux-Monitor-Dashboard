import { Fragment, type ReactNode } from 'react';
import { t, type MessageKey, type MessageParams } from '../lib/i18n';

interface TransProps {
  id: MessageKey;
  params?: MessageParams;
  tags: Record<string, (children: string) => ReactNode>;
}

export function Trans({ id, params, tags }: TransProps) {
  // Les valeurs sont insérées après le découpage : un nom de serveur contenant « <b> » reste du texte
  const fill = (text: string) =>
    text.replace(/\{(\w+)\}/g, (match, name) => (params && name in params ? String(params[name] ?? '') : match));
  const parts = t(id).split(/<(\w+)>(.*?)<\/\1>/g);
  return (
    <>
      {parts.map((part, i) => {
        if (i % 3 === 1) return null;
        const wrap = i % 3 === 2 ? tags[parts[i - 1]] : undefined;
        return <Fragment key={i}>{wrap ? wrap(fill(part)) : fill(part)}</Fragment>;
      })}
    </>
  );
}
