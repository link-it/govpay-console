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

import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { FormActionBarComponent } from './form-action-bar.component';

describe('FormActionBarComponent', () => {
  afterEach(() => document.documentElement.style.removeProperty('scroll-padding-bottom'));

  it('riserva l\'altezza della barra in scroll-padding-bottom e la toglie alla distruzione (WCAG 2.4.11)', async () => {
    const fixture = TestBed.createComponent(FormActionBarComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.documentElement.style.scrollPaddingBottom).toMatch(/^\d+px$/);

    fixture.destroy();
    expect(document.documentElement.style.scrollPaddingBottom).toBe('');
  });
});
