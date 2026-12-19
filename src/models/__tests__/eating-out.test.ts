import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const TEST_DB = path.join(process.cwd(), '.test-eating-out.db');
process.env.DATABASE_PATH = TEST_DB;
const HID = 1;

beforeAll(() => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
});

afterAll(async () => {
  const { db } = await import('@/lib/db');
  db.close();
  for (const f of [TEST_DB, `${TEST_DB}-wal`, `${TEST_DB}-shm`]) if (fs.existsSync(f)) fs.unlinkSync(f);
});

describe('"No comemos en casa" placeholder recipe', () => {
  it('is created once, hidden from lists and adds nothing to shopping', async () => {
    const { getOrCreateEatingOutRecipe, listRecipes, countRecipes } = await import('../recipe');
    const { addPlanEntry, listWeekPlan } = await import('../plan');
    const { generateShoppingList } = await import('@/lib/shopping');

    const id = getOrCreateEatingOutRecipe(HID);
    expect(getOrCreateEatingOutRecipe(HID)).toBe(id);
    expect(listRecipes(HID).some((r) => r.id === id)).toBe(false);
    expect(countRecipes(HID)).toBe(0);

    addPlanEntry(HID, { date: '2026-12-19', slot: 'comida', recipe_id: id, servings: 1 });
    const plan = listWeekPlan(HID, '2026-12-19');
    expect(plan).toHaveLength(1);
    expect(plan[0].recipe?.category).toBe('fuera');
    const list = generateShoppingList(HID, '2026-12-19');
    expect(JSON.stringify(list)).not.toContain('No comemos');
  });
});
