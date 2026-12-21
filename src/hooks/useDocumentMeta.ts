import { useEffect } from 'react';

interface DocumentMetaOptions {
  title: string;
  description?: string;
  jsonLd?: Record<string, unknown> | null;
}

function setMetaContent(selector: string, content: string): () => void {
  const el = document.querySelector<HTMLMetaElement>(selector);
  if (!el) return () => {};
  const prev = el.getAttribute('content');
  el.setAttribute('content', content);
  return () => {
    if (prev !== null) el.setAttribute('content', prev);
  };
}

/**
 * Updates document title, meta description, Open Graph tags, and optional JSON-LD
 * script, restoring previous values on unmount.
 */
export function useDocumentMeta({ title, description, jsonLd }: DocumentMetaOptions): void {
  useEffect(() => {
    const prevTitle = document.title;
    document.title = title;

    const cleanups: Array<() => void> = [];
    if (description) {
      cleanups.push(setMetaContent('meta[name="description"]', description));
      cleanups.push(setMetaContent('meta[property="og:description"]', description));
    }
    cleanups.push(setMetaContent('meta[property="og:title"]', title));

    const jsonLdId = 'galacti-jsonld';
    let scriptEl = document.getElementById(jsonLdId) as HTMLScriptElement | null;
    if (jsonLd) {
      if (!scriptEl) {
        scriptEl = document.createElement('script');
        scriptEl.type = 'application/ld+json';
        scriptEl.id = jsonLdId;
        document.head.appendChild(scriptEl);
      }
      scriptEl.textContent = JSON.stringify(jsonLd);
    } else if (scriptEl) {
      scriptEl.remove();
    }

    return () => {
      document.title = prevTitle;
      for (const fn of cleanups) fn();
      const existing = document.getElementById(jsonLdId);
      if (existing && jsonLd) existing.remove();
    };
  }, [title, description, jsonLd]);
}
