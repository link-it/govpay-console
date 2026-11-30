/*
 * GovPay - Porta di Accesso al Nodo dei Pagamenti SPC
 * http://www.gov4j.it/govpay
 *
 * Copyright (c) 2014-2026 Link.it srl (http://www.link.it).
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3, as published by
 * the Free Software Foundation.
 */

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { VERSION, getFullVersion } from '@environments';

@Component({
  selector: 'lnk-about',
  standalone: true,
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="p-6 max-w-2xl">
      <h1 class="text-xl font-semibold mb-4">{{ 'About.Title' | translate }}</h1>
      <dl class="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm [overflow-wrap:anywhere]">
        <dt class="font-medium text-[var(--muted-foreground)]">{{ 'About.Version' | translate }}</dt>
        <dd>{{ fullVersion }}</dd>
        <dt class="font-medium text-[var(--muted-foreground)]">{{ 'About.Build' | translate }}</dt>
        <dd>{{ version.buildDate }}</dd>
        <dt class="font-medium text-[var(--muted-foreground)]">{{ 'About.Branch' | translate }}</dt>
        <dd>{{ version.gitBranch }}</dd>
        <dt class="font-medium text-[var(--muted-foreground)]">{{ 'About.Commit' | translate }}</dt>
        <dd class="font-mono">{{ version.gitHashFull }}</dd>
        @if (version.gitTag) {
          <dt class="font-medium text-[var(--muted-foreground)]">{{ 'About.Tag' | translate }}</dt>
          <dd>{{ version.gitTag }}</dd>
        }
        @if (version.gitDirty) {
          <dt class="font-medium text-[var(--muted-foreground)]">{{ 'About.Status' | translate }}</dt>
          <dd class="text-[var(--status-warning-text)]">{{ 'About.Dirty' | translate }}</dd>
        }
      </dl>
    </section>
  `,
})
export class AboutComponent {
  readonly version = VERSION;
  readonly fullVersion = getFullVersion();
}
