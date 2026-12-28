/** Just enough HTML parsing for article bodies written in the admin editor. */
export interface HtmlElement {
  tag: string;
  attrs: Record<string, string>;
  children: HtmlNode[];
}
export type HtmlNode = string | HtmlElement;

const VOID = new Set(['br', 'img', 'hr', 'col', 'input', 'wbr']);
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };

const decode = (s: string) =>
  s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (all, e: string) => {
    if (e[0] !== '#') return ENTITIES[e.toLowerCase()] ?? all;
    const code = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });

export function parseHtml(html: string): HtmlNode[] {
  const root: HtmlElement = { tag: 'root', attrs: {}, children: [] };
  const stack = [root];
  const source = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '');
  for (const m of source.matchAll(/<(\/?)([a-z][a-z0-9]*)((?:"[^"]*"|'[^']*'|[^'">])*)>|([^<]+)|</gi)) {
    const top = stack[stack.length - 1];
    if (m[4] !== undefined) {
      top.children.push(decode(m[4]).replace(/[ \t\r\n]+/g, ' '));
    } else if (m[2]) {
      const tag = m[2].toLowerCase();
      if (m[1]) {
        const at = stack.map((e) => e.tag).lastIndexOf(tag);
        if (at > 0) stack.length = at;
        continue;
      }
      const attrs: Record<string, string> = {};
      for (const a of m[3].matchAll(/([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1].toLowerCase()] = decode(a[2] ?? a[3] ?? '');
      const el: HtmlElement = { tag, attrs, children: [] };
      top.children.push(el);
      if (!VOID.has(tag)) stack.push(el);
    }
  }
  return root.children;
}

export function find(nodes: HtmlNode[], tag: string): HtmlElement[] {
  return nodes.flatMap((n) => (typeof n === 'string' ? [] : n.tag === tag ? [n] : find(n.children, tag)));
}
