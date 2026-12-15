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

import type { IbanPagoPa } from './pagopa.model';

/** Stato di un IBAN rispetto alla cache pagoPA del dominio. */
export type StatoIbanPagopa = 'attivo' | 'disabilitato' | 'nonCensito';

export interface EsitoIbanPagopa {
  stato: StatoIbanPagopa;
  /** ISO 8601 — ultima sincronizzazione da pagoPA (assente se non censito). */
  dataUltimaVerificaPagopa?: string;
}

/** IBAN senza spazi e in maiuscolo, per il confronto con la cache pagoPA. */
export function normalizzaIban(iban: string): string {
  return iban.replace(/\s+/g, '').toUpperCase();
}

/**
 * Confronta un IBAN con gli IBAN pagoPA del dominio (`GET /pagopa/iban`).
 *
 * Restituisce `null` quando la lista non è disponibile o è vuota: in quel caso
 * il dominio non è noto a pagoPA (o il batch non l'ha ancora sincronizzato) e
 * "non censito" non direbbe niente sul singolo IBAN.
 */
export function statoIbanPagopa(iban: string | null | undefined, lista: readonly IbanPagoPa[] | null | undefined): EsitoIbanPagopa | null {
  if (!iban || !lista?.length) return null;
  const cercato = normalizzaIban(iban);
  const trovato = lista.find((i) => normalizzaIban(i.iban) === cercato);
  if (!trovato) return { stato: 'nonCensito' };
  return { stato: trovato.attivo ? 'attivo' : 'disabilitato', dataUltimaVerificaPagopa: trovato.dataUltimaVerificaPagopa };
}
