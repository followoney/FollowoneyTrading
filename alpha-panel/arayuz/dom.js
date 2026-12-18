// ALPHA PANELİ · DOM — öğe kurucular. Binance'ten gelen her metin güvenilmez sayılır: buradaki kurucular metni yalnız metin düğümü
// (textContent) olarak ekler; hiçbir yerde HTML olarak yorumlanan bir çağrı yoktur.
export const $ = (id) => document.getElementById(id);
export const bosalt = (e) => { e.textContent = ''; return e; };

function doldur(e, oz, cocuk, html) {
  for (const [k, v] of Object.entries(oz || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'text') e.textContent = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (html && k === 'class') e.className = v;
    else if (html && (k === 'hidden' || k === 'checked' || k === 'disabled' || k === 'selected' || k === 'value')) e[k] = v;
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of cocuk.flat(3)) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
}
/** HTML öğesi: h('div', { class, text, onclick, … }, ...çocuklar) */
export function h(etiket, oz, ...cocuk) { return doldur(document.createElement(etiket), oz, cocuk, true); }
/** SVG öğesi: svg('path', { d, class, … }) */
export function svg(etiket, oz, ...cocuk) { return doldur(document.createElementNS('http://www.w3.org/2000/svg', etiket), oz, cocuk, false); }
/** bölmeli seçim düğmeleri: [[değer, ad, ipucu?], …]; seçili olan aria-pressed="true" */
export function bolmeli(secenekler, deger, sec, etiket) {
  return h('div', { class: 'aralik', role: 'group', 'aria-label': etiket }, secenekler.map(([v, ad, ipucu]) => h('button', { type: 'button', 'data-k': etiket + ':' + v, 'aria-pressed': v === deger ? 'true' : 'false', title: ipucu || null, onclick: () => sec(v) }, ad)));
}
/** `kap` yeniden kurulurken klavye odağını korur: odaktaki öğenin data-k değerini taşıyan yeni öğeye odak verilir (sayfa kaydırılmaz) */
export function odakKoru(kap, isle) {
  const a = document.activeElement, k = a && a !== document.body && kap.contains(a) && a.dataset ? a.dataset.k : null;
  isle();
  if (k) for (const e of kap.querySelectorAll('[data-k]')) if (e.dataset.k === k) { e.focus({ preventScroll: true }); break; }
}
