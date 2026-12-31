// i18n runtime. Owner: ui+audio+i18n. Flat dotted keys in i18n/<lang>.json; content text uses {zh,en} objects.
const dict = { zh: {}, en: {} };
let lang = 'zh';
export function setDict(l, obj) { dict[l] = obj; }
export function setLang(l) { if (l !== 'zh' && l !== 'en') throw new Error('bad lang ' + l); lang = l; }
export function getLang() { return lang; }
/** UI string by key with {name} interpolation. Falls back to zh, then the key. */
export function t(key, params = {}) {
  const s = dict[lang][key] ?? dict.zh[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (k in params ? String(params[k]) : `{${k}}`));
}
/** Resolve a {zh,en} content object in the current language (fallback zh). */
export function tr(obj) { return obj ? (obj[lang] || obj.zh || '') : ''; }
