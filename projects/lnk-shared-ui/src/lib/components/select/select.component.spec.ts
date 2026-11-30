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
import { provideIcons } from '@ng-icons/core';
import { bootstrapChevronDown } from '@ng-icons/bootstrap-icons';
import { TranslateLoader, provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { SelectComponent } from './select.component';

class FakeTranslateLoader {
  getTranslation() {
    return of({});
  }
}

function render(ariaLabel: string) {
  const fixture = TestBed.createComponent(SelectComponent);
  fixture.componentRef.setInput('options', ['CAPITOLO', 'SIOPE']);
  fixture.componentRef.setInput('ariaLabel', ariaLabel);
  fixture.componentInstance.writeValue('CAPITOLO');
  fixture.detectChanges();
  return fixture.nativeElement.querySelector('.lnk-select-trigger') as HTMLButtonElement;
}

describe('SelectComponent', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideIcons({ bootstrapChevronDown }),
        provideTranslateService({ loader: { provide: TranslateLoader, useClass: FakeTranslateLoader } }),
      ],
    });
  });

  it('il nome del pulsante contiene il valore mostrato, preceduto da ariaLabel (WCAG 2.5.3)', () => {
    const trigger = render('Tipo contabilità');
    expect(trigger.hasAttribute('aria-label')).toBe(false);
    expect(trigger.textContent?.replace(/\s+/g, ' ').trim()).toBe('Tipo contabilità: CAPITOLO');
    expect(trigger.querySelector('.sr-only')?.textContent).toBe('Tipo contabilità: ');
  });

  it('senza ariaLabel il nome è il solo valore', () => {
    const trigger = render('');
    expect(trigger.querySelector('.sr-only')).toBeNull();
    expect(trigger.textContent?.trim()).toBe('CAPITOLO');
  });
});
