/**
 * Calcolo dell'impronta SHA-256 deterministica per gli snapshot settimanali.
 * Usato dallo scraper per verificare se i menù sono davvero cambiati prima di creare commit in CI.
 * Nota: usa `node:crypto`, quindi va importato solo da script Node e test (non nel bundle browser).
 */

import { createHash } from 'node:crypto';
import type { CanteenId, WeekSnapshot } from './types';

/** Serializza in modo canonico le mense ordinate per ID (escludendo `scrapedAt`) e restituisce l'hash SHA-256. */
export function computeWeekContentHash(
  snapshot: Omit<WeekSnapshot, 'contentHash' | 'scrapedAt'>,
): string {
  const orderedCanteens: Record<string, unknown> = {};
  const ids = Object.keys(snapshot.canteens).sort() as CanteenId[];

  for (const id of ids) {
    const canteenMenu = snapshot.canteens[id];
    if (!canteenMenu) continue;
    orderedCanteens[id] = {
      canteenId: canteenMenu.canteenId,
      provider: canteenMenu.provider,
      weekLabel: canteenMenu.weekLabel,
      hoursText: canteenMenu.hoursText,
      schedule: canteenMenu.schedule,
      notes: canteenMenu.notes ?? null,
      vivendaWeekNumber: canteenMenu.vivendaWeekNumber ?? null,
      days: canteenMenu.days,
      sourceStatus: canteenMenu.sourceStatus,
      warning: canteenMenu.warning ?? null,
    };
  }

  const canonical = JSON.stringify({
    weekId: snapshot.weekId,
    mondayDate: snapshot.mondayDate,
    sundayDate: snapshot.sundayDate,
    vivendaWeekNumber: snapshot.vivendaWeekNumber,
    canteens: orderedCanteens,
  });

  return createHash('sha256').update(canonical).digest('hex');
}
