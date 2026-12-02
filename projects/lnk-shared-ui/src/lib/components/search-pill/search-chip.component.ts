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

import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';

/**
 * Chip di filtro attivo rimovibile, es.  Stato: Attivo  (×)
 * Il click sul contenuto (label/valore) emette `edit` — usato per riaprire il
 * pannello dei filtri sul campo corrispondente. La (×) emette `remove`.
 *
 *   <lnk-search-chip [label]="c.label" [value]="c.value"
 *     (edit)="openFilters()" (remove)="drop(c.id)" />
 */
@Component({
  selector: 'lnk-search-chip',
  standalone: true,
  imports: [NgIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="chip">
      <button
        type="button"
        class="chip__main"
        (click)="edit.emit()"
      >
        <!-- Nome accessibile = testo visibile + azione, non un aria-label diverso (WCAG 2.5.3). -->
        <span class="chip__label">{{ label() }}:</span>
        <span class="chip__value">{{ value() }}</span>
        <span class="chip__sr">, modifica filtro</span>
      </button>
      <button
        type="button"
        class="chip__remove"
        [attr.aria-label]="'Rimuovi ' + label()"
        (click)="remove.emit()"
      >
        <ng-icon name="bootstrapX" size="0.85rem" />
      </button>
    </span>
  `,
  styles: [`
    @keyframes chipIn {
      from { opacity: 0; transform: translateY(2px) scale(.96); }
      to   { opacity: 1; transform: none; }
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: var(--sb-chip-h);
      padding: 0 4px 0 10px;
      background: var(--sb-primary-soft);
      /* Testo scurito (~72% primary) per garantire contrasto >= 4.5:1 sul
         soft-bg (12% primary): il primary pieno resta borderline su testo 12px (a11y).
         In tema scuro il testo va schiarito: vedi :host-context(.dark) sotto. */
      color: color-mix(in srgb, var(--sb-primary) 72%, #000);
      border-radius: 999px;
      font-size: var(--sb-chip-fs);
      font-weight: 500;
      white-space: nowrap;
      animation: chipIn .18s ease-out;
    }
    .chip__main {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 0;
      border: none;
      background: transparent;
      font: inherit;
      color: inherit;
      cursor: pointer;
      white-space: nowrap;
    }
    .chip__main:hover .chip__value { text-decoration: underline; }
    /* Niente opacity sull'etichetta: abbassava il contrasto sotto 4.5:1 e
       impediva agli strumenti di stimarlo. La distingue il peso (500 vs 600). */
    .chip__value { font-weight: 600; }
    .chip__sr {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }
    .chip__remove {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 20px;
      height: 20px;
      margin-left: 2px;
      padding: 0;
      border: none;
      border-radius: 999px;
      background: transparent;
      color: inherit;
      cursor: pointer;
      transition: background .12s;
    }
    .chip__remove:hover { background: rgba(0, 0, 0, .06); }

    /* Tema scuro: il primary scurito sul fondo scuro scende sotto 2:1.
       Il primary schiarito al 40% resta >= 4.5:1 sul soft-bg scuro. */
    :host-context(.dark) .chip { color: color-mix(in srgb, var(--sb-primary) 40%, #fff); }
    :host-context(.dark) .chip__remove:hover { background: rgba(255, 255, 255, .1); }
  `],
})
export class SearchChipComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  /** Click sul contenuto del chip: apre il pannello dei filtri. */
  readonly edit = output<void>();
  readonly remove = output<void>();
}
