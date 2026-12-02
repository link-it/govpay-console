/*
 * Copyright (c) 2014-2026 Link.it srl (http://www.link.it).
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3, as published by
 * the Free Software Foundation.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <http://www.gnu.org/licenses/>.
 */

/**
 * Contrasto WCAG fra colori del tema, calcolato in TypeScript.
 *
 * Serve a derivare colori leggibili (es. il primary usato come colore del testo) come
 * valori esadecimali: un `color-mix()` in CSS darebbe lo stesso colore, ma il browser lo
 * restituisce come `color(srgb …)`, che gli strumenti di analisi (axe, IBM Equal Access)
 * non sanno leggere.
 */

type Rgb = [number, number, number];

/** Interpreta `#rgb`, `#rrggbb` e `rgb()`/`rgba()`; `null` per gli altri formati. */
export function parseColor(value: string | undefined | null): Rgb | null {
  const v = (value ?? '').trim().toLowerCase();
  let m = /^#([0-9a-f]{3})$/.exec(v);
  if (m) return [...m[1]].map((c) => parseInt(c + c, 16)) as Rgb;
  m = /^#([0-9a-f]{6})$/.exec(v);
  if (m) return [0, 2, 4].map((i) => parseInt(m![1].slice(i, i + 2), 16)) as Rgb;
  m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(v);
  if (m) return [+m[1], +m[2], +m[3]];
  return null;
}

function luminance([r, g, b]: Rgb): number {
  const f = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

/** Rapporto di contrasto WCAG fra due colori (1..21). */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function toHex(c: Rgb): string {
  return '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}

/**
 * Restituisce `color` se ha almeno `min`:1 su tutti gli sfondi `backgrounds`; altrimenti lo
 * mescola col bianco (sfondi scuri) o col nero (sfondi chiari), a passi del 5%, fino a
 * raggiungere la soglia. Se un colore non è interpretabile restituisce `color` invariato.
 */
export function readableOn(color: string, backgrounds: (string | undefined)[], min = 4.5): string {
  const base = parseColor(color);
  const bgs = backgrounds.map(parseColor).filter((c): c is Rgb => c !== null);
  if (!base || bgs.length === 0 || bgs.length !== backgrounds.filter(Boolean).length) return color;
  const ok = (c: Rgb) => bgs.every((bg) => contrastRatio(c, bg) >= min);
  if (ok(base)) return color;
  const scuri = bgs.reduce((s, bg) => s + luminance(bg), 0) / bgs.length < 0.18;
  const verso: Rgb = scuri ? [255, 255, 255] : [0, 0, 0];
  for (let p = 0.05; p <= 1; p += 0.05) {
    const c = base.map((v, i) => Math.round(v + (verso[i] - v) * p)) as Rgb;
    if (ok(c)) return toHex(c);
  }
  return toHex(verso);
}
