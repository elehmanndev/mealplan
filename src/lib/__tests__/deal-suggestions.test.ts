import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const TEST_DB = path.join(process.cwd(), '.test-deal-suggestions.db');
process.env.DATABASE_PATH = TEST_DB;

const WEEK = '2026-10-31';
const TODAY = '2026-11-02';

beforeAll(async () => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
  const { db } = await import('@/lib/db');
  db.exec(`
    INSERT INTO households (id, name) VALUES (2, 'Otra casa');
    INSERT INTO recipes (id, household_id, name, base_servings) VALUES
      (2000, 1, 'Lasaña', 4), (2001, 1, 'Pizza', 2), (2002, 2, 'Ajena', 2);
    INSERT INTO ingredients (id, name, default_unit, shopping_category, supermarket, is_pantry) VALUES
      (6000, 'TestTomate', 'g', 'despensa', 'mercadona', 0), (6001, 'TestSal', 'al_gusto', 'despensa', NULL, 1);
    INSERT INTO recipe_ingredients (recipe_id, ingredient_id, quantity, unit) VALUES
      (2000, 6000, 200, 'g'), (2000, 6001, 1, 'al_gusto');
    INSERT INTO meal_plan (household_id, date, slot, recipe_id, servings) VALUES
      (1, '2026-09-01', 'cena', 2000, 2), (1, '2026-11-02', 'comida', 2001, 2);
  `);
  const { replaceDeals } = await import('@/models/deals');
  const { DealsInput } = await import('@/schemas');
  const deal = { kind: 'offer', product: 'Tomate', title: 'Tomate' };
  replaceDeals(
    1,
    DealsInput.parse({
      supermarket: 'lidl',
      items: [
        { ...deal, id: 'tomate', valid_until: '2026-11-03' },
        { ...deal, id: 'jueves', valid_from: '2026-11-05' },
        { ...deal, id: 'futura', valid_from: '2026-11-09' },
        { ...deal, id: 'ticket', product: null },
      ],
    }),
  );
});

afterAll(() => {
  for (const f of [TEST_DB, `${TEST_DB}-wal`, `${TEST_DB}-shm`]) if (fs.existsSync(f)) fs.unlinkSync(f);
});

const load = async () => {
  const lib = await import('../deal-suggestions');
  return { ...lib, ctx: lib.getPlanningContext(1, WEEK, TODAY) };
};

describe('deal suggestions', () => {
  it('offers only free slots from today, usable deals and recipes not eaten lately', async () => {
    const { ctx, getPlanningContext } = await load();
    expect(ctx.slots).toHaveLength(9);
    expect(ctx.slots[0]).toEqual({ date: TODAY, slot: 'cena' });
    expect(ctx.deals.map((d) => d.id)).toEqual(['tomate', 'jueves']);
    expect(ctx.recipes).toEqual([
      expect.objectContaining({ id: 2000, ingredients: ['TestTomate'], last_planned: '2026-09-01' }),
    ]);
    // Next week is too late for an offer that ends on the 3rd.
    expect(getPlanningContext(1, '2026-11-07', TODAY).deals.map((d) => d.id)).toEqual(['jueves', 'futura']);
    expect(getPlanningContext(1, '2026-10-24', TODAY).slots).toEqual([]);
    expect(getPlanningContext(2, WEEK, TODAY).deals).toEqual([]);
  });

  it('drops picks that do not match our data', async () => {
    const { ctx, parseSuggestions } = await load();
    const ok = { date: '2026-11-03', slot: 'comida', recipe_id: 2000, deal_ids: ['tomate', 'inventada'], reason: 'x' };
    const fresh = { name: 'Gazpacho “frío”', ingredients: [{ name: 'Tomate' }, { name: 'Sal', is_pantry: true }] };
    const reply = {
      suggestions: [
        { ...ok, recipe_id: 2002 }, // another household
        { ...ok, recipe_id: 2001 }, // already this week
        { ...ok, date: TODAY }, // taken slot
        { ...ok, deal_ids: ['inventada'] },
        { ...ok, deal_ids: ['jueves'] }, // not on sale yet that day
        'basura',
        ok,
        { ...ok, slot: 'cena' }, // repeated dish
        { date: TODAY, slot: 'cena', new_recipe: fresh, deal_ids: ['tomate'] },
      ],
    };
    const out = parseSuggestions('```json\n' + JSON.stringify(reply) + '\n```', ctx);
    expect(out.map((s) => [s.date, s.slot, s.name])).toEqual([
      [TODAY, 'cena', 'Gazpacho “frío”'],
      ['2026-11-03', 'comida', 'Lasaña'],
    ]);
    expect(out[1].deals.map((d) => d.id)).toEqual(['tomate']);
    expect(out[0].new_recipe?.ingredients[1]).toMatchObject({ quantity: 1, unit: 'al_gusto', is_pantry: true });
    expect(() => parseSuggestions('no json', ctx)).toThrow();
  });

  it('adds picks atomically and leaves the shared catalogue alone', async () => {
    const { db } = await import('@/lib/db');
    const { addSuggestions } = await import('@/models/suggestions');
    const count = () => db.prepare('SELECT COUNT(*) AS n FROM meal_plan WHERE household_id = 1').get();
    const before = count();
    const sopa = {
      date: '2026-11-04',
      slot: 'cena' as const,
      new_recipe: {
        name: 'Sopa',
        ingredients: [{ name: 'TestTomate', quantity: 300, unit: 'g' as const, supermarket: 'lidl', is_pantry: true }],
      },
    };
    expect(() => addSuggestions(1, [sopa, { date: '2026-11-05', slot: 'cena', recipe_id: 2002 }])).toThrow();
    expect(count()).toEqual(before);
    expect(db.prepare("SELECT 1 FROM recipes WHERE name = 'Sopa'").get()).toBeUndefined();

    addSuggestions(1, [sopa, { date: '2026-11-05', slot: 'cena', recipe_id: 2000 }]);
    expect(
      db.prepare("SELECT servings FROM meal_plan WHERE household_id = 1 AND date = '2026-11-05'").get(),
    ).toEqual({ servings: 4 });
    expect(db.prepare('SELECT supermarket, is_pantry FROM ingredients WHERE id = 6000').get()).toEqual({
      supermarket: 'mercadona',
      is_pantry: 0,
    });
  });
});
