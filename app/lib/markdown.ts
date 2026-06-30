import { marked } from "marked";

marked.setOptions({
  gfm: true,
  breaks: true,
});

/**
 * Very small HTML sanitizer. We render model output as HTML for rich prose, so
 * strip the obvious injection vectors: <script>/<style> blocks, inline event
 * handlers, and javascript:/data: URLs. This is intentionally conservative —
 * the tutor only ever needs text formatting, links, lists, and inline code.
 */
function sanitize(html: string): string {
  return html
    .replace(/<\s*(script|style|iframe|object|embed)[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<\s*(script|style|iframe|object|embed)[^>]*>/gi, "")
    .replace(/\son\w+\s*=\s*"[^"]*"/gi, "")
    .replace(/\son\w+\s*=\s*'[^']*'/gi, "")
    .replace(/\son\w+\s*=\s*[^\s>]+/gi, "")
    .replace(/(href|src)\s*=\s*"(\s*javascript:|\s*data:(?!image\/))[^"]*"/gi, '$1="#"')
    .replace(/(href|src)\s*=\s*'(\s*javascript:|\s*data:(?!image\/))[^']*'/gi, "$1='#'");
}

/** Render a markdown string to sanitized HTML for the tutor prose surface. */
export function renderMarkdown(md: string): string {
  if (!md) return "";
  const html = marked.parse(md, { async: false }) as string;
  return sanitize(html);
}
