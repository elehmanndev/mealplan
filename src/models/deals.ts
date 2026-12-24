import { db } from '@/lib/db';
import type { DealInput, DealsInput } from '@/schemas';

export interface DealsSnapshot {
  supermarket: string;
  updated_at: string;
  items: DealInput[];
}

export function replaceDeals(householdId: number, data: DealsInput): void {
  db.prepare(
    `INSERT INTO deals (household_id, supermarket, items, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(household_id, supermarket) DO UPDATE
       SET items = excluded.items, updated_at = excluded.updated_at`,
  ).run(householdId, data.supermarket, JSON.stringify(data.items), new Date().toISOString());
}

/** Snapshots without the deals that expired before `today` (YYYY-MM-DD). */
export function listDeals(householdId: number, today: string): DealsSnapshot[] {
  const rows = db
    .prepare('SELECT supermarket, items, updated_at FROM deals WHERE household_id = ? ORDER BY supermarket')
    .all(householdId) as { supermarket: string; items: string; updated_at: string }[];
  return rows.map((r) => ({
    supermarket: r.supermarket,
    updated_at: r.updated_at,
    items: (JSON.parse(r.items) as DealInput[]).filter((d) => !d.valid_until || d.valid_until >= today),
  }));
}
