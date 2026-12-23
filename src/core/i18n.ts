import Phaser from 'phaser';
import { FR } from '../i18n/fr';

/**
 * LOCALISATION
 * ------------
 * English is the source language and the key: a French dictionary maps each English string to its translation.
 *  - plain strings: every Phaser Text is translated as it is set (see installTextPatch), so a literal passed to
 *    text()/button()/toast() needs no wrapping
 *  - composed strings: write them with the `L` tag, L`Slain by ${name}`. The key is the template with numbered
 *    holes ("Slain by {0}"), so a translation may reorder them; string values are translated too.
 *  - anything measured or changed before it is shown: wrap it in t()
 * The language is read once at start-up; changing it reloads the page.
 */
export type Lang = 'en' | 'fr';

const LANG_KEY = 'heavenhell_lang';

function initialLang(): Lang {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (q === 'fr' || q === 'en') return q;
    const s = localStorage.getItem(LANG_KEY);
    if (s === 'fr' || s === 'en') return s;
  } catch { /* storage blocked */ }
  return typeof navigator !== 'undefined' && /^fr\b/i.test(navigator.language || '') ? 'fr' : 'en';
}

export let LANG: Lang = initialLang();

export const LANG_NAMES: Record<Lang, string> = { en: 'English', fr: 'Français' };

export function setLang(l: Lang) {
  try { localStorage.setItem(LANG_KEY, l); } catch { /* ignore */ }
  if (l !== LANG) location.reload();
}

// French typography: a non-breaking space before ! ? : ; so the mark never wraps alone onto a new line
const fix = (s: string) => s.replace(/ ([!?:;»%])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
const DICT = new Map<string, string>();
const UPPER = new Map<string, string>();
const LOWER = new Map<string, string>();
for (const [en, fr] of Object.entries(FR)) {
  const f = fix(fr);
  DICT.set(en, f);
  if (!UPPER.has(en.toUpperCase())) UPPER.set(en.toUpperCase(), f.toUpperCase());
  if (!LOWER.has(en.toLowerCase())) LOWER.set(en.toLowerCase(), f.toLowerCase());
}

/** strings the dictionary did not know, collected for tests (window.__HH_I18N_MISSES) */
export const MISSES = new Set<string>();
const WORDY = /[A-Za-z]{3,}/;
// strings this module produced, so a translated string set again on a Text is not mistaken for English
const DONE = new Set<string>();
export const done = (s: string) => { if (DONE.size > 4000) DONE.clear(); DONE.add(s); return s; };

/** Translate one whole string (exact, then its upper- or lower-case form). Unknown strings pass through. */
export function t(s: string, log = true): string {
  if (LANG === 'en' || !s || DONE.has(s)) return s;
  const r = DICT.get(s) ?? UPPER.get(s) ?? LOWER.get(s);
  if (r !== undefined) return done(r);
  // keep surrounding spaces and line breaks; translate what is inside
  const m = /^(\s+)?([\s\S]*?)(\s+)?$/.exec(s);
  if (m && (m[1] || m[3])) {
    const inner = DICT.get(m[2]) ?? UPPER.get(m[2]) ?? LOWER.get(m[2]);
    if (inner !== undefined) return done((m[1] ?? '') + inner + (m[3] ?? ''));
  }
  // lists of names ("A + B", "A, B", "A & B"): translate each part
  const sep = /( \+ |, | & )/;
  if (sep.test(s)) {
    const parts = s.split(sep);
    const tr = parts.map((p, i) => (i % 2 ? p : DICT.get(p) ?? UPPER.get(p) ?? LOWER.get(p)));
    if (tr.every((p) => p !== undefined)) return done(tr.join(''));
  }
  // multi-line text: translate line by line
  if (s.includes('\n')) {
    const parts = s.split('\n');
    const tr = parts.map((p) => t(p, log));
    if (tr.some((p, i) => p !== parts[i])) return done(tr.join('\n'));
  }
  if (log && WORDY.test(s) && !/^[IVX]+$/.test(s)) MISSES.add(s);
  return s;
}

/** Drop a leading English article ("The Seraphim" → "Seraphim"); French keeps its article. */
export const stripThe = (s: string) => (LANG === 'en' ? s.replace(/^the /i, '') : t(s));

/** Tagged template: L`Level ${n}` looks up "Level {0}" and fills the holes (string values translated too). */
export function L(strings: TemplateStringsArray, ...vals: unknown[]): string {
  // values are often pieces built elsewhere (already translated, or names joined into a list): never report them
  const tr = (v: unknown) => (typeof v === 'string' ? t(v, false) : String(v));
  if (LANG === 'en') {
    let out = strings[0];
    for (let i = 0; i < vals.length; i++) out += String(vals[i]) + strings[i + 1];
    return out;
  }
  let key = strings[0];
  for (let i = 0; i < vals.length; i++) key += `{${i}}` + strings[i + 1];
  const tpl = DICT.get(key);
  if (tpl === undefined) {
    if (WORDY.test(key.replace(/\{\d+\}/g, ''))) MISSES.add(key);
    let out = strings[0];
    for (let i = 0; i < vals.length; i++) out += tr(vals[i]) + strings[i + 1];
    return done(out);
  }
  return done(tpl.replace(/\{(\d+)\}/g, (_, i) => tr(vals[+i])));
}

let patched = false;
/** Translate every Phaser Text as it is set, so plain literals need no wrapping. */
export function installTextPatch() {
  if (patched || LANG === 'en') return;
  patched = true;
  const proto = Phaser.GameObjects.Text.prototype as any;
  const orig = proto.setText;
  proto.setText = function (value: string | string[]) {
    if (typeof value === 'string') value = t(value);
    else if (Array.isArray(value)) value = value.map((v) => t(v));
    return orig.call(this, value);
  };
  if (typeof document !== 'undefined') {
    document.documentElement.lang = LANG;
    const rot = document.querySelector('#rotate > div:last-child');
    if (rot) rot.innerHTML = 'Remettez votre téléphone droit<br/>pour continuer à évoluer';
  }
  (window as any).__HH_I18N_MISSES = MISSES;
}
