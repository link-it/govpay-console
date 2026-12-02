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

import { DOCUMENT, Injector, runInInjectionContext } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { contrastRatio, parseColor, readableOn } from './color-contrast';
import { ThemeLoaderService } from './theme-loader.service';
import type { BrandingConfig, ThemeConfig } from './app-config.model';

const ratio = (a: string, b: string) => contrastRatio(parseColor(a)!, parseColor(b)!);

describe('color-contrast', () => {
  it('parseColor legge #rgb, #rrggbb e rgb(); null per gli altri formati', () => {
    expect(parseColor('#fff')).toEqual([255, 255, 255]);
    expect(parseColor('#D32637')).toEqual([211, 38, 55]);
    expect(parseColor('rgb(1, 2, 3)')).toEqual([1, 2, 3]);
    expect(parseColor('rgba(1 2 3 / .5)')).toEqual([1, 2, 3]);
    expect(parseColor('color-mix(in srgb, red 50%, blue)')).toBeNull();
    expect(parseColor(undefined)).toBeNull();
  });

  it('contrastRatio: bianco/nero 21, colore su se stesso 1', () => {
    expect(contrastRatio([255, 255, 255], [0, 0, 0])).toBeCloseTo(21, 5);
    expect(contrastRatio([211, 38, 55], [211, 38, 55])).toBe(1);
  });

  it('readableOn lascia invariato un colore già leggibile', () => {
    expect(readableOn('#d32637', ['#ffffff', '#f4f8fa'])).toBe('#d32637');
  });

  it('readableOn schiarisce su sfondi scuri fino a 4.5:1', () => {
    const bgs = ['#020617', '#0f172a', '#1e293b'];
    const out = readableOn('#d32637', bgs);
    expect(out).not.toBe('#d32637');
    for (const bg of bgs) expect(ratio(out, bg)).toBeGreaterThanOrEqual(4.5);
    // schiarito, non scurito
    expect(parseColor(out)![1]).toBeGreaterThan(38);
  });

  it('readableOn scurisce su sfondi chiari fino a 4.5:1', () => {
    const out = readableOn('#ff4050', ['#ffffff', '#f4f8fa']);
    expect(ratio(out, '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(ratio(out, '#f4f8fa')).toBeGreaterThanOrEqual(4.5);
    expect(parseColor(out)![0]).toBeLessThan(255);
  });

  it('readableOn non tocca il colore se uno sfondo non è interpretabile', () => {
    expect(readableOn('#d32637', ['#020617', 'var(--x)'])).toBe('#d32637');
    expect(readableOn('hsl(0 70% 50%)', ['#020617'])).toBe('hsl(0 70% 50%)');
  });
});

function makeService(): ThemeLoaderService {
  const injector = Injector.create({
    providers: [
      { provide: DOCUMENT, useValue: document },
      { provide: ThemeLoaderService, useFactory: () => new ThemeLoaderService() },
    ],
  });
  return runInInjectionContext(injector, () => injector.get(ThemeLoaderService));
}

const content = (background: string, cardBackground: string, muted: string) =>
  ({ background, cardBackground, muted, text: '#000', cardBorder: '#eee', cardHover: background, mutedForeground: '#666' });

const theme: ThemeConfig = {
  topBar: { background: '#fff', text: '#000', border: '#eee' },
  header: { background: '#fff', text: '#000', border: '#eee', showShadow: false },
  sidebar: {
    background: '#fff', border: '#eee', text: '#000', textSecondary: '#999', itemHover: '#f5f5f5',
    itemActive: '#e0e0e0', itemActiveText: '#d32637', footerBackground: '#fff', footerBorder: '#eee',
  },
  content: content('#f4f8fa', '#ffffff', '#f1f5f9'),
  buttons: {
    primaryBackground: '#d32637', primaryText: '#fff', primaryHover: '#b01f2e', secondaryBackground: '#fff',
    secondaryText: '#000', secondaryBorder: '#eee', secondaryHover: '#f5f5f5',
  },
  dark: { content: content('#020617', '#0f172a', '#1e293b') as ThemeConfig['content'] },
};

describe('ThemeLoaderService — --primary-text', () => {
  const branding: BrandingConfig = { primaryColor: '#d32637', secondaryColor: '#213349', theme } as BrandingConfig;

  it('tema chiaro: il primary già leggibile resta uguale', () => {
    makeService().applyBranding(branding, 'light');
    const root = document.documentElement.style;
    expect(root.getPropertyValue('--primary')).toBe('#d32637');
    expect(root.getPropertyValue('--primary-text')).toBe('#d32637');
  });

  it('tema scuro: --primary-text è schiarito (>= 4.5:1), --primary resta il colore del brand', () => {
    makeService().applyBranding(branding, 'dark');
    const root = document.documentElement.style;
    const text = root.getPropertyValue('--primary-text');
    expect(root.getPropertyValue('--primary')).toBe('#d32637');
    expect(text).toMatch(/^#[0-9a-f]{6}$/);
    for (const bg of ['#020617', '#0f172a', '#1e293b']) expect(ratio(text, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('senza tema: --primary-text coincide con il primary', () => {
    makeService().applyBranding({ primaryColor: '#123456', secondaryColor: '#000' } as BrandingConfig, 'light');
    expect(document.documentElement.style.getPropertyValue('--primary-text')).toBe('#123456');
  });
});
