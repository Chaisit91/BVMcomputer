const BLOCKED = 'script,style,iframe,object,embed,form,input,button,textarea,select,link,meta,base,svg,math,template,noscript';
// The only classes the article editor writes; any other could borrow the site's own styles to cover the page.
const EDITOR_CLASSES = new Set(['table-wrap', 'tip', 'warn']);
const URL_ATTRIBUTES = ['href', 'src', 'action', 'formaction', 'xlink:href'];

/** Article text comes from the admin editor, but it is shown to every customer: keep the formatting, drop anything that can run. */
export function safeHtml(html: string): string {
  const page = new DOMParser().parseFromString(html, 'text/html');
  page.body.querySelectorAll(BLOCKED).forEach((element) => element.remove());
  page.body.querySelectorAll('*').forEach((element) => {
    element.removeAttribute('style');
    // A copy: removing from the live list while walking it skips every other name.
    Array.from(element.classList).forEach((name) => { if (!EDITOR_CLASSES.has(name)) element.classList.remove(name); });
    for (const { name, value } of [...element.attributes]) {
      const isUrl = URL_ATTRIBUTES.includes(name.toLowerCase());
      // Relative addresses resolve against the page, so they come out as http(s).
      const safeUrl = isUrl && /^(https?|mailto|tel):$/.test(URL.canParse(value, location.href) ? new URL(value, location.href).protocol : '');
      if (/^on/i.test(name) || name.toLowerCase() === 'srcdoc' || (isUrl && !safeUrl)) element.removeAttribute(name);
    }
  });
  return page.body.innerHTML;
}
