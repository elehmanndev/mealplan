'use server';

import { revalidatePath } from 'next/cache';
import { requireHouseholdId, requireUser } from '@/lib/auth';
import { checkAndIncrement, getCurrentUsage } from '@/lib/chat-rate-limit';
import { askForSuggestions, getPlanningContext, type DealSuggestion } from '@/lib/deal-suggestions';
import { formatDate } from '@/lib/week';
import { addSuggestions, AddSuggestionsInput } from '@/models/suggestions';
import { WeekStr } from '@/schemas';

export type SuggestResult = { ok: true; suggestions: DealSuggestion[] } | { ok: false; message: string };

// Returns messages instead of throwing: Next hides error text from server actions in production.
export async function suggestFromDealsAction(week: string): Promise<SuggestResult> {
  const user = await requireUser();
  const householdId = await requireHouseholdId();
  const today = formatDate(new Date());
  const ctx = getPlanningContext(householdId, WeekStr.parse(week), today);
  if (ctx.slots.length === 0) return { ok: false, message: 'No quedan huecos libres en esta semana.' };
  if (ctx.deals.length === 0) return { ok: false, message: 'Todavía no hay ofertas para esta semana.' };

  // Shares the daily cap with the chat; only a reply that arrives counts.
  const usage = getCurrentUsage(user.id);
  if (usage.used >= usage.cap) {
    return { ok: false, message: `Has llegado al límite de ${usage.cap} consultas de hoy. Vuelve mañana.` };
  }
  try {
    const suggestions = await askForSuggestions(ctx, today);
    checkAndIncrement(user.id);
    if (suggestions.length === 0) {
      return { ok: false, message: 'Ninguna oferta encaja con los huecos libres.' };
    }
    return { ok: true, suggestions };
  } catch (err) {
    console.error('[suggestions]', err instanceof Error ? err.message : err);
    return { ok: false, message: 'No he podido preparar las propuestas. Vuelve a probar.' };
  }
}

export async function addSuggestionsAction(input: unknown) {
  const householdId = await requireHouseholdId();
  addSuggestions(householdId, AddSuggestionsInput.parse(input));
  revalidatePath('/');
  revalidatePath('/shopping');
  revalidatePath('/recipes');
}
