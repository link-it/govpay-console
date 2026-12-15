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

import { describe, expect, it } from 'vitest';
import { normalizzaIban, statoIbanPagopa } from './stato-iban-pagopa';
import type { IbanPagoPa } from './pagopa.model';

const LISTA: IbanPagoPa[] = [
  { iban: 'IT63G0103071210000002300013', attivo: false, dataUltimaVerificaPagopa: '2026-12-14T17:06:33+01:00' },
  { iban: 'IT60X0542811101000000123456', attivo: true, dataUltimaVerificaPagopa: '2026-12-14T17:06:33+01:00' },
];

describe('statoIbanPagopa', () => {
  it('normalizza spazi e maiuscole', () => {
    expect(normalizzaIban(' it60 x054 2811 1010 0000 0123 456 ')).toBe('IT60X0542811101000000123456');
  });

  it('IBAN attivo su pagoPA, anche scritto con spazi e minuscole', () => {
    expect(statoIbanPagopa('it60 x054 2811 1010 0000 0123 456', LISTA)).toEqual({
      stato: 'attivo',
      dataUltimaVerificaPagopa: '2026-12-14T17:06:33+01:00',
    });
  });

  it('IBAN disabilitato su pagoPA', () => {
    expect(statoIbanPagopa('IT63G0103071210000002300013', LISTA)?.stato).toBe('disabilitato');
  });

  it('IBAN assente dalla lista del dominio', () => {
    expect(statoIbanPagopa('IT02L1234500000123450000999', LISTA)).toEqual({ stato: 'nonCensito' });
  });

  it('nessun esito con lista vuota, assente o IBAN vuoto', () => {
    expect(statoIbanPagopa('IT02L1234500000123450000999', [])).toBeNull();
    expect(statoIbanPagopa('IT02L1234500000123450000999', null)).toBeNull();
    expect(statoIbanPagopa('', LISTA)).toBeNull();
  });
});
