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

import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';
import { NgIcon } from '@ng-icons/core';
import { StatusBadgeComponent, type StatusTone } from '../status-badge/status-badge.component';
import { ItemTypeComponent } from '../item-type/item-type.component';
import type {
  DisplayConfig,
  ItemTypeElement,
  TableColumnConfig,
} from '../item-row/display-config.types';

/**
 * Definizione di una colonna della `DataTableComponent`.
 *
 * - `key`: nome del campo nell'oggetto riga (string per supportare path nested
 *   gestiti da `format`).
 * - `header`: chiave i18n per l'intestazione.
 * - `format`: per `cellType: 'text'` ritorna la stringa formattata; per
 *   `cellType: 'badge'` ritorna la **chiave i18n** della label.
 * - `cellType`: `'text'` (default) o `'badge'`.
 * - `cellTone`: per `cellType: 'badge'`, ritorna il tone (success/info/...).
 * - `cellClass`: classi CSS aggiuntive (es. `font-mono`).
 * - `align`: allineamento orizzontale.
 * - `sortable`: la colonna emette `sortChange` al click.
 * - `width`: larghezza CSS opzionale.
 */
export interface ColumnDef<T> {
  key: string;
  header: string;
  format?: (row: T) => string;
  cellType?: 'text' | 'badge';
  cellTone?: (row: T) => StatusTone;
  cellClass?: string;
  headerClass?: string;
  align?: 'left' | 'center' | 'right';
  sortable?: boolean;
  width?: string;
  /**
   * Se `true` solo questa cella è il "trigger" del rowClick: viene
   * resa con cursor-pointer e hover evidenziato. La riga conserva
   * l'hover di sfondo ma non emette click. Se nessuna colonna ha
   * `link: true`, l'intera riga è cliccabile (modello classico).
   */
  link?: boolean;
  /**
   * Descrittore driven-by-config: se presente, la cella è renderizzata
   * tramite `<lnk-item-type>` (text/date/currency/status/badge/tag/icon/…).
   * Risolve `options` da `displayConfig` passata alla data-table.
   */
  cell?: ItemTypeElement;
}

/**
 * Mappa una `TableColumnConfig` (JSON) in `ColumnDef<T>` per
 * `<lnk-data-table>`. Il rendering della cella è delegato a
 * `<lnk-item-type>` tramite la proprietà `cell`.
 */
export function columnsFromConfig<T extends object>(cols: TableColumnConfig[]): ColumnDef<T>[] {
  return cols.map((c) => ({
    key: c.key ?? c.cell.field ?? c.cell.label ?? c.header,
    header: c.header,
    cellClass: c.cellClass,
    headerClass: c.headerClass,
    align: c.align,
    sortable: c.sortable,
    width: c.width,
    link: c.link ?? c.cell.link,
    cell: c.cell,
  }));
}

export interface SortEvent {
  key: string;
  direction: 'asc' | 'desc';
}

/**
 * Tabella generica tipizzata.
 */
@Component({
  selector: 'lnk-data-table',
  standalone: true,
  imports: [NgIcon, NgTemplateOutlet, TranslatePipe, StatusBadgeComponent, ItemTypeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './data-table.component.html',
})
export class DataTableComponent<T extends object = object> {
  readonly columns = input.required<ColumnDef<T>[]>();
  readonly rows = input<T[]>([]);
  readonly loading = input<boolean>(false);
  readonly skeletonRows = input<number>(8);
  readonly emptyKey = input<string>('Common.NoResults');
  /** Se `true` (default) le righe emettono `rowClick` e hanno cursor pointer +
   *  hover. Impostare a `false` per liste read-only senza dettaglio. */
  readonly clickable = input<boolean>(true);
  readonly sort = input<SortEvent | null>(null);
  /** `DisplayConfig` opzionale: necessaria a `<lnk-item-type>` per
   *  risolvere `options` (status/label/tag) per le colonne driven-by-config. */
  readonly displayConfig = input<DisplayConfig | null>(null);

  readonly rowClick = output<T>();
  readonly sortChange = output<SortEvent>();

  readonly skeletonArray = computed(() => Array.from({ length: this.skeletonRows() }, (_, i) => i));

  /** Vero se almeno una colonna è marcata come `link`: in tal caso il
   *  click si attiva solo sulle celle marcate, non sulla riga. */
  readonly hasLinkCol = computed(() => this.columns().some((c) => c.link));

  /** Vero quando è l'intera riga a essere il trigger del click (no colonna
   *  `link`): in tal caso la `<tr>` diventa focusabile e attivabile da tastiera. */
  readonly rowInteractive = computed(() => this.clickable() && !this.hasLinkCol());

  cellValue(row: T, col: ColumnDef<T>): string {
    if (col.format) return col.format(row);
    const v = (row as Record<string, unknown>)[col.key];
    if (v === null || v === undefined) return '';
    return String(v);
  }

  cellTone(row: T, col: ColumnDef<T>): StatusTone {
    return col.cellTone?.(row) ?? 'muted';
  }

  alignClass(align: ColumnDef<T>['align']): string {
    switch (align) {
      case 'center': return 'text-center';
      case 'right': return 'text-right';
      default: return 'text-left';
    }
  }

  /** Valore `aria-sort` per l'header: null se non ordinabile. */
  ariaSort(col: ColumnDef<T>): 'ascending' | 'descending' | 'none' | null {
    if (!col.sortable) return null;
    const s = this.sort();
    if (s?.key !== col.key) return 'none';
    return s.direction === 'asc' ? 'ascending' : 'descending';
  }

  onHeaderClick(col: ColumnDef<T>): void {
    if (!col.sortable) return;
    const current = this.sort();
    const direction: 'asc' | 'desc' =
      current?.key === col.key && current.direction === 'asc' ? 'desc' : 'asc';
    this.sortChange.emit({ key: col.key, direction });
  }

  onRowClick(row: T): void {
    // Se ci sono colonne `link`, il click sulla riga è disabilitato:
    // l'evento è gestito dalle celle marcate (`onLinkClick`).
    if (this.rowInteractive()) this.rowClick.emit(row);
  }

  /** Attivazione da tastiera della riga cliccabile (Enter/Spazio): rende la
   *  `<tr role="button" tabindex="0">` usabile senza mouse (a11y). */
  onRowActivate(row: T, event: Event): void {
    if (!this.rowInteractive()) return;
    event.preventDefault(); // evita lo scroll su Spazio
    this.rowClick.emit(row);
  }

  onLinkClick(row: T, event: Event): void {
    event.stopPropagation();
    if (this.clickable()) this.rowClick.emit(row);
  }

  sortIcon(col: ColumnDef<T>): string {
    if (!col.sortable) return '';
    const s = this.sort();
    if (s?.key !== col.key) return 'bootstrapChevronUp';
    return s.direction === 'asc' ? 'bootstrapChevronUp' : 'bootstrapChevronDown';
  }

  isSorted(col: ColumnDef<T>): boolean {
    return this.sort()?.key === col.key;
  }
}
