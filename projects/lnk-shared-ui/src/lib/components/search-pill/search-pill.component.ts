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

import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  HostListener,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { SearchChipComponent } from './search-chip.component';
import { SearchFilterFormComponent } from './search-filter-form.component';
import { SearchSuggestionsComponent } from './search-suggestions.component';
import {
  ActiveChip,
  Density,
  SearchField,
  SearchPillLabels,
  SearchState,
  SortDir,
  SortOption,
  Suggestion,
  SuggestionGroupLabels,
  DEFAULT_LABELS,
  DEFAULT_SUGGESTION_GROUP_LABELS,
  computeActiveChips,
  initialSearchState,
} from './search-pill.types';
import { DENSITY_TOKENS } from './search-pill.tokens';

/**
 * `<lnk-search-pill>` — barra di ricerca "a pillola" flottante con chip dei
 * filtri attivi inline, toggle di ordinamento integrato, dropdown autocomplete
 * e popover filtri. Interamente config-driven via `fields`, così una sola
 * istanza serve qualsiasi contesto (Pendenze, Soggetti, …).
 *
 * Colori e superfici derivano dalle **variabili di tema** globali
 * (`--primary`, `--card-bg`, …): il dark mode segue automaticamente `.dark`.
 *
 * ```html
 * <lnk-search-pill
 *   [fields]="fields"
 *   [sortOptions]="sortOptions"
 *   [(value)]="state"
 *   [resultCount]="total()"
 *   density="regular"
 *   (search)="runSearch($event)" />
 * ```
 */
@Component({
  selector: 'lnk-search-pill',
  standalone: true,
  imports: [
    NgIcon,
    SearchChipComponent,
    SearchFilterFormComponent,
    SearchSuggestionsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[style]': 'hostStyle()',
    class: 'sb-host',
  },
  template: `
    <div class="pill-wrap" [class.pill-wrap--square]="variant() === 'square'">
      <!-- Pill bar -->
      <div class="pill" [attr.data-focus]="focused() ? '1' : '0'">
        <button type="button" class="pill__lead" [title]="labels().search"
          [attr.aria-label]="labels().search" (click)="triggerSearch()">
          <ng-icon name="bootstrapSearch" size="1.125rem" />
        </button>

        <!-- Area scrollabile: i chip attivi e la query/placeholder scorrono insieme -->
        <div class="pill__scroll">
          @if (chips().length) {
            @for (c of chips(); track c.id) {
              <lnk-search-chip [label]="c.label" [value]="c.value" (edit)="openFilters()" (remove)="removeChip(c.id)" />
            }
          }

          <!-- Query di testo libero (solo se è configurato un campo 'query') -->
          @if (hasQueryField()) {
            <input
              type="text"
              class="pill__input"
              [value]="value().query"
              [placeholder]="placeholder()"
              (input)="onQueryInput($any($event.target).value)"
              (focus)="onQueryFocus()"
              (blur)="onQueryBlur()"
              (keydown.enter)="onEnter()"
            />
          } @else {
            <!-- Senza query libera: il placeholder compatto apre il popover filtri. -->
            <button type="button" class="pill__input pill__input--btn" (click)="toggleFilters()">
              {{ placeholder() }}
            </button>
          }
        </div>

        <!-- Ordinamento: dropdown campo + direzione -->
        @if (showSort() && sortOptions().length) {
          <div class="pill__sortwrap">
            <button type="button" class="pill__sortdir" (click)="toggleDir()"
              [attr.aria-label]="value().dir === 'asc' ? (labels().sortAsc ?? defaults.sortAsc) : (labels().sortDesc ?? defaults.sortDesc)">
              <ng-icon [name]="value().dir === 'asc' ? 'bootstrapSortUp' : 'bootstrapSortDown'" size="0.95rem" />
            </button>
            <button type="button" class="pill__sort" [class.pill__sort--on]="sortMenuOpen()" (click)="toggleSortMenu()">
              {{ activeSort().label }}
            </button>
            @if (sortMenuOpen()) {
              <div class="pill__sortmenu" role="listbox">
                <div class="pill__sortmenu-h">{{ labels().sortBy ?? defaults.sortBy }}</div>
                @for (o of sortOptions(); track o.id) {
                  <button type="button" class="pill__sortitem" [class.is-active]="o.id === value().sort" (click)="selectSort(o.id)">{{ o.label }}</button>
                }
                <div class="pill__sortmenu-sep"></div>
                <button type="button" class="pill__sortitem" [class.is-active]="value().dir === 'asc'" (click)="setDir('asc')">
                  <ng-icon name="bootstrapSortUp" size="0.95rem" /> {{ labels().sortAsc ?? defaults.sortAsc }}
                </button>
                <button type="button" class="pill__sortitem" [class.is-active]="value().dir === 'desc'" (click)="setDir('desc')">
                  <ng-icon name="bootstrapSortDown" size="0.95rem" /> {{ labels().sortDesc ?? defaults.sortDesc }}
                </button>
              </div>
            }
          </div>
          <span class="pill__divider"></span>
        }

        <!-- Trigger filtri -->
        <button type="button" class="pill__filters" [class.pill__filters--on]="showFilters()"
          (click)="toggleFilters()">
          <ng-icon name="bootstrapSliders2" size="0.9rem" />
          <span class="pill__filters-label">{{ labels().filters }}</span>
          @if (chips().length) {
            <span class="pill__count">{{ chips().length }}</span>
          }
        </button>
      </div>

      <!-- Autocomplete -->
      @if (showSuggest() && !showFilters() && hasSuggestions()) {
        <div class="pill__pop pill__pop--suggest">
          <lnk-search-suggestions
            [items]="suggestions()"
            [query]="value().query"
            [groupLabels]="suggestionGroupLabels()"
            (pick)="pickSuggestion($event)"
          />
        </div>
      }

      <!-- Popover filtri -->
      @if (showFilters()) {
        <div class="pill__pop pill__pop--filters">
          <lnk-search-filter-form
            [fields]="fields()"
            [filters]="draft()"
            [resultCount]="resultCount()"
            [labels]="labels()"
            (filterChange)="onFilterChange($event.id, $event.value)"
            (reset)="resetFilters()"
            (close)="closeFilters()"
            (search)="applyFilters()"
          />
        </div>
      }
    </div>
  `,
  styles: [`
    :host { display: block; color: var(--sb-text); }

    @keyframes popIn {
      from { opacity: 0; transform: translateY(-4px) scale(.99); }
      to   { opacity: 1; transform: none; }
    }

    .pill-wrap { position: relative; }

    .pill {
      display: flex;
      align-items: center;
      gap: 10px;
      height: var(--sb-pill-h);
      padding: 0 6px 0 18px;
      background: var(--sb-surface);
      border: 1px solid var(--sb-border);
      border-radius: 999px;
      box-shadow: 0 6px 20px rgba(16, 24, 40, .06);
      transition: border-color .15s, box-shadow .15s;
    }
    .pill[data-focus='1'] {
      border-color: var(--sb-primary);
      box-shadow: 0 0 0 4px var(--sb-primary-soft), 0 6px 20px rgba(16, 24, 40, .06);
    }
    .pill__lead {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      padding: 0;
      border: none;
      background: transparent;
      color: var(--sb-text-muted);
      cursor: pointer;
      transition: color .12s;
    }
    .pill__lead:hover { color: var(--sb-primary-text); }

    /* Area scrollabile con chip + query: occupa lo spazio residuo, si restringe
       e scrolla orizzontalmente insieme. I chip e il placeholder non editabile
       mantengono la loro dimensione (scorrono, non si schiacciano). */
    .pill__scroll {
      display: flex;
      align-items: center;
      gap: 6px;
      flex: 1 1 auto;
      min-width: 0;
      overflow-x: auto;
      overflow-y: hidden;
      scrollbar-width: thin;
      scrollbar-color: var(--sb-border-strong) transparent;
      -webkit-overflow-scrolling: touch;
      scroll-padding: 0 4px;
    }
    .pill__scroll::-webkit-scrollbar { height: 6px; }
    .pill__scroll::-webkit-scrollbar-thumb {
      background: var(--sb-border-strong);
      border-radius: 999px;
    }
    .pill__scroll::-webkit-scrollbar-track { background: transparent; }
    .pill__scroll > lnk-search-chip { flex: 0 0 auto; }

    .pill__input {
      /* Editabile: cresce per riempire lo spazio, ma non si comprime (scrolla). */
      flex: 1 0 auto;
      min-width: 120px;
      border: none;
      outline: none;
      background: transparent;
      font: inherit;
      font-size: var(--sb-fs);
      color: var(--sb-text);
    }
    .pill__input::placeholder { color: var(--sb-text-subtle); }
    button.pill__input--btn {
      /* Non editabile: solo un'etichetta compatta che apre i filtri e scorre coi chip. */
      flex: 0 0 auto;
      min-width: 0;
      text-align: left;
      white-space: nowrap;
      cursor: pointer;
      color: var(--sb-text-subtle);
    }
    /* .pill__input toglie l'outline: senza questo il focus da tastiera non si vede
       (WCAG 2.4.7). Interno perché l'area scorre e taglierebbe quello esterno. */
    button.pill__input--btn:focus-visible {
      outline: 2px solid var(--sb-primary);
      outline-offset: -2px;
      border-radius: 6px;
    }

    /* Gruppo sort: direzione (icona) + campo (dropdown) come pulsante segmentato,
       coerente col pulsante filtri (stesso sfondo chip, solo divisore interno). */
    .pill__sortwrap {
      position: relative;
      display: inline-flex;
      align-items: stretch;
      border-radius: 999px;
      background: var(--sb-chip);
    }
    .pill__sortdir {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      height: calc(var(--sb-pill-h) - 12px);
      padding: 0 8px;
      border: none;
      border-right: 1px solid var(--sb-border);
      border-radius: 999px 0 0 999px;
      background: transparent;
      color: var(--sb-text);
      cursor: pointer;
      transition: background .12s, color .12s;
    }
    .pill__sortdir:hover { background: var(--sb-chip-hover); }
    .pill__sort {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      height: calc(var(--sb-pill-h) - 12px);
      padding: 0 12px;
      border: none;
      border-radius: 0 999px 999px 0;
      background: transparent;
      font: inherit;
      font-size: 12.5px;
      color: var(--sb-text);
      cursor: pointer;
      transition: background .12s, color .12s;
    }
    .pill__sort:hover { background: var(--sb-chip-hover); }
    .pill__sort--on { background: var(--sb-chip-hover); }
    .pill__sortmenu {
      position: absolute;
      top: calc(100% + 8px);
      left: 0;
      z-index: 30;
      min-width: 190px;
      padding: 4px;
      background: var(--sb-surface);
      border: 1px solid var(--sb-border);
      border-radius: 12px;
      box-shadow: var(--sb-shadow-lg);
      display: flex;
      flex-direction: column;
      gap: 1px;
      animation: popIn .14s ease-out;
    }
    .pill__sortmenu-h {
      padding: 6px 10px 2px;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: .04em;
      color: var(--sb-text-muted);
    }
    .pill__sortmenu-sep { height: 1px; background: var(--sb-border); margin: 4px 2px; }
    .pill__sortitem {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 7px 10px;
      border: none;
      background: transparent;
      font: inherit;
      font-size: 13px;
      color: var(--sb-text);
      text-align: left;
      border-radius: 8px;
      cursor: pointer;
    }
    .pill__sortitem:hover { background: var(--sb-chip); }
    .pill__sortitem.is-active { color: var(--sb-primary-text); font-weight: 600; }

    .pill__divider {
      width: 1px;
      height: calc(var(--sb-pill-h) - 18px);
      background: var(--sb-border);
    }

    .pill__filters {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: calc(var(--sb-pill-h) - 12px);
      padding: 0 14px;
      border: none;
      border-radius: 999px;
      background: var(--sb-chip);
      color: var(--sb-text);
      font: inherit;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: background .12s, color .12s;
    }
    .pill__filters:hover { background: var(--sb-chip-hover); }
    .pill__filters--on,
    .pill__filters--on:hover {
      background: var(--sb-primary);
      color: #fff;
    }
    /* Contatore: bianco su primary. A pannello aperto il pulsante è primary e
       il contatore si inverte (fondo bianco, testo primary): il velo bianco al
       25% di prima scendeva a ~3.6:1. Niente color-mix() su testo e fondo del
       contatore: il valore calcolato è color(srgb …), che gli strumenti di
       analisi (axe, IBM Equal Access) non sanno leggere.
       Interlinea 20px: con 1.5 × 11px (16.5px) l'area del testo (17px) usciva
       dal box, axe non ricavava lo sfondo e lasciava il contatore fra i casi da
       verificare; il box più alto tiene anche gli angoli arrotondati lontani dalla
       cifra, che altrimenti finivano nella stima del contrasto di gov-a11y. */
    .pill__count {
      padding: 0 7px;
      line-height: 20px;
      border-radius: 999px;
      background: var(--sb-primary);
      color: #fff;
      font-size: 11px;
      font-weight: 700;
    }
    .pill__filters--on .pill__count { background: #fff; color: var(--sb-primary); }

    /* Riflusso a 320px (WCAG 1.4.10): su schermi stretti la barra si compatta,
       l'etichetta "Filtri" resta solo per gli screen reader e il campo di
       ordinamento si accorcia con i puntini. */
    @media (max-width: 480px) {
      .pill { gap: 6px; padding-left: 12px; }
      .pill__filters { padding: 0 10px; }
      .pill__sortwrap { min-width: 0; }
      .pill__filters-label {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip: rect(0 0 0 0);
        white-space: nowrap;
      }
      .pill__sort {
        min-width: 0;
        max-width: 7rem;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        display: block;
        line-height: calc(var(--sb-pill-h) - 12px);
      }
    }

    .pill__pop {
      position: absolute;
      top: calc(var(--sb-pill-h) + 8px);
      z-index: 20;
      animation: popIn .14s ease-out;
    }
    .pill__pop--suggest { left: 18px; right: 18px; }
    .pill__pop--filters {
      left: 0;
      right: 0;
      background: var(--sb-surface);
      border: 1px solid var(--sb-border);
      border-radius: 16px;
      box-shadow: var(--sb-shadow-lg);
      /* visible (non hidden) così i dropdown dei campi select (menu in
         position:absolute) non vengono tagliati dal pannello; il contenuto è
         gia' rientrato dal padding di .form, quindi gli angoli arrotondati
         non sbordano. */
      overflow: visible;
    }

    /* ── Variante "square": angoli moderati (rounded-md) allineati ai .btn ── */
    .pill-wrap--square .pill { border-radius: 0.5rem; }
    .pill-wrap--square .pill__filters { border-radius: 0.375rem; }
    .pill-wrap--square .pill__sortwrap { border-radius: 0.375rem; }
    .pill-wrap--square .pill__sortdir { border-radius: 0.375rem 0 0 0.375rem; }
    .pill-wrap--square .pill__sort { border-radius: 0 0.375rem 0.375rem 0; }
    .pill-wrap--square .pill__pop--filters { border-radius: 0.5rem; }

    /* ── Dark: le ombre chiare non si percepiscono su sfondo scuro. I pannelli
       flottanti (popover filtri, menu ordinamento) usano un'ombra più profonda
       e un bordo più marcato per staccarsi dal contenuto sottostante. ── */
    :host-context(.dark) .pill__pop--filters,
    :host-context(.dark) .pill__sortmenu {
      border-color: var(--sb-border-strong);
      box-shadow: 0 2px 8px rgba(0, 0, 0, .5), 0 24px 48px -8px rgba(0, 0, 0, .75);
    }
  `],
})
export class SearchPillComponent {
  private readonly host = inject(ElementRef<HTMLElement>);

  // ── Config inputs ────────────────────────────────────────────────
  /** Definizione del form filtri. Guida popover, chip e chiavi autocomplete. */
  readonly fields = input.required<SearchField[]>();
  /** Opzioni di ordinamento mostrate dal toggle sort inline. */
  readonly sortOptions = input<SortOption[]>([]);
  /** Righe autocomplete. Vuoto = dropdown suggerimenti disabilitato. */
  readonly suggestions = input<Suggestion[]>([]);
  /** Conteggio risultati live nel footer del popover (null lo nasconde). */
  readonly resultCount = input<number | null>(null);
  /** Placeholder della query di testo libero. */
  readonly placeholder = input('Cerca…');

  // ── Theming ──────────────────────────────────────────────────────
  readonly density = input<Density>('regular');
  /** Mostra il toggle sort inline. */
  readonly showSort = input(true);
  /**
   * Variante grafica:
   * - `pill` (default): barra e pulsanti completamente arrotondati.
   * - `square`: angoli arrotondati moderati (rounded-md) allineati ai
   *   pulsanti `.btn` del layout.
   */
  readonly variant = input<'pill' | 'square'>('pill');

  // ── i18n ─────────────────────────────────────────────────────────
  readonly labels = input<SearchPillLabels>(DEFAULT_LABELS);
  readonly suggestionGroupLabels = input<SuggestionGroupLabels>(DEFAULT_SUGGESTION_GROUP_LABELS);
  /** Fallback per le label sort quando il consumer non le fornisce. */
  protected readonly defaults = DEFAULT_LABELS;

  // ── Two-way state ────────────────────────────────────────────────
  /** Stato completo di ricerca — bind con `[(value)]`. */
  readonly value = model<SearchState>(initialSearchState([]));

  // ── Outputs ──────────────────────────────────────────────────────
  /** Emesso su Invio o sul bottone "Cerca" del popover. */
  readonly search = output<SearchState>();
  /** Emesso quando l'utente sceglie un suggerimento autocomplete. */
  readonly suggestionPick = output<Suggestion>();

  // ── UI state ─────────────────────────────────────────────────────
  protected readonly focused = signal(false);
  protected readonly showSuggest = signal(false);
  protected readonly showFilters = signal(false);
  protected readonly sortMenuOpen = signal(false);
  /**
   * Bozza dei filtri modificata nel popover mentre è aperto. Viene inizializzata
   * dallo stato committato all'apertura, aggiornata dai campi/reset, e committata
   * solo con "Cerca". Chiudere (Annulla/fuori-click) la scarta → riaprendo si
   * ripristinano i valori committati.
   */
  protected readonly draft = signal<Record<string, string>>({});

  // ── Derived ──────────────────────────────────────────────────────
  /** `true` se il config include un campo di ricerca libera (id `query`). */
  protected readonly hasQueryField = computed(() =>
    this.fields().some((f) => f.id === 'query'),
  );

  protected readonly chips = computed<ActiveChip[]>(() =>
    computeActiveChips(this.fields(), this.value().filters),
  );

  protected readonly activeSort = computed(() => {
    const s = this.value();
    return this.sortOptions().find((o) => o.id === s.sort) ?? this.sortOptions()[0];
  });

  protected readonly hasSuggestions = computed(() => this.suggestions().length > 0);

  /** CSS custom properties dell'host: sizing (densità) + mappa token→tema. */
  protected readonly hostStyle = computed(() => {
    const d = DENSITY_TOKENS[this.density()];
    const pillH = d.h + 8;
    return [
      // Colori/superfici → variabili di tema (dark automatico via `.dark`).
      '--sb-primary:var(--primary)',
      // Derivato da --primary (scurito) per non dipendere da --lnk-btn-primary-hover,
      // che può non essere definita nel tema del consumer.
      '--sb-primary-hover:color-mix(in srgb, var(--primary) 85%, #000)',
      '--sb-primary-soft:color-mix(in srgb, var(--primary) 12%, transparent)',
      // Primary come colore del testo (leggibile anche in tema scuro), da ThemeLoaderService.
      '--sb-primary-text:var(--primary-text, var(--primary))',
      '--sb-surface:var(--card-bg)',
      '--sb-surface-muted:var(--muted)',
      '--sb-border:var(--border)',
      '--sb-border-strong:var(--card-border)',
      '--sb-text:var(--foreground)',
      '--sb-text-muted:var(--muted-foreground)',
      '--sb-text-subtle:var(--muted-foreground)',
      '--sb-chip:var(--muted)',
      // Hover chip garantito visibile in light/dark: sposta il chip verso il testo.
      '--sb-chip-hover:color-mix(in srgb, var(--muted) 86%, var(--foreground))',
      '--sb-shadow-lg:0 4px 8px rgba(16,24,40,.04), 0 24px 48px -12px rgba(16,24,40,.18)',
      // Sizing per densità.
      `--sb-pill-h:${pillH}px`,
      `--sb-fs:${d.fs}px`,
      `--sb-chip-h:${d.chipH}px`,
      `--sb-chip-fs:${d.chipFs}px`,
    ].join(';');
  });

  // ── Query handlers ───────────────────────────────────────────────
  protected onQueryInput(text: string): void {
    this.patch({ query: text });
    this.showSuggest.set(this.hasSuggestions());
  }

  protected onQueryFocus(): void {
    this.focused.set(true);
    this.showSuggest.set(this.hasSuggestions());
  }

  protected onQueryBlur(): void {
    this.focused.set(false);
    // Deferred so a suggestion click registers before we hide the list.
    setTimeout(() => this.showSuggest.set(false), 120);
  }

  protected onEnter(): void {
    this.showSuggest.set(false);
    this.search.emit(this.value());
  }

  /** Click sulla lente: rilancia la ricerca sullo stato committato. */
  protected triggerSearch(): void {
    this.showSuggest.set(false);
    this.search.emit(this.value());
  }

  // ── Sort ─────────────────────────────────────────────────────────
  /** Scorciatoia: inverte la direzione di ordinamento e applica. */
  protected toggleDir(): void {
    this.patch({ dir: this.value().dir === 'asc' ? 'desc' : 'asc' });
    this.search.emit(this.value());
  }

  protected toggleSortMenu(): void {
    this.sortMenuOpen.update((v) => !v);
    if (this.sortMenuOpen()) {
      this.showFilters.set(false);
      this.showSuggest.set(false);
    }
  }

  /** Seleziona il campo di ordinamento (mantiene la direzione) e applica. */
  protected selectSort(id: string): void {
    this.patch({ sort: id });
    this.sortMenuOpen.set(false);
    this.search.emit(this.value());
  }

  /** Imposta la direzione di ordinamento e applica. */
  protected setDir(dir: SortDir): void {
    this.patch({ dir });
    this.sortMenuOpen.set(false);
    this.search.emit(this.value());
  }

  // ── Filters popover ──────────────────────────────────────────────
  protected toggleFilters(): void {
    if (this.showFilters()) this.closeFilters();
    else this.openFilters();
  }

  /** Apre il popover inizializzando la bozza dallo stato committato. */
  protected openFilters(): void {
    this.draft.set({ ...this.value().filters });
    this.showFilters.set(true);
    this.showSuggest.set(false);
  }

  /** Chiude il popover **scartando** la bozza (nessun commit). */
  protected closeFilters(): void {
    this.showFilters.set(false);
  }

  /** Modifica un campo della **bozza** (non ancora committata). */
  protected onFilterChange(id: string, value: string): void {
    this.draft.update((d) => ({ ...d, [id]: value }));
  }

  /** Svuota la **bozza** ai default (la ricerca parte solo con "Cerca"). */
  protected resetFilters(): void {
    const filters: Record<string, string> = {};
    for (const f of this.fields()) {
      if (f.id === 'query') continue;
      filters[f.id] = f.default ?? '';
    }
    this.draft.set(filters);
  }

  /** Committa la bozza nello stato, chiude e lancia la ricerca. */
  protected applyFilters(): void {
    this.patch({ filters: { ...this.draft() } });
    this.showFilters.set(false);
    this.search.emit(this.value());
  }

  /** Rimuove un chip dalla barra: aggiorna lo stato committato e **cerca subito**. */
  protected removeChip(id: string): void {
    const field = this.fields().find((f) => f.id === id);
    this.patch({ filters: { ...this.value().filters, [id]: field?.default ?? '' } });
    this.search.emit(this.value());
  }

  // ── Suggestions ──────────────────────────────────────────────────
  protected pickSuggestion(s: Suggestion): void {
    this.patch({ query: s.label });
    this.showSuggest.set(false);
    this.suggestionPick.emit(s);
  }

  // ── Helpers ──────────────────────────────────────────────────────
  private patch(part: Partial<SearchState>): void {
    this.value.update((v) => ({ ...v, ...part }));
  }

  @HostListener('document:mousedown', ['$event'])
  onDocDown(e: MouseEvent): void {
    if (this.host.nativeElement.contains(e.target)) return;
    if (this.showFilters()) this.showFilters.set(false);
    if (this.sortMenuOpen()) this.sortMenuOpen.set(false);
  }
}
