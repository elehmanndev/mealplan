'use client';

import { useCallback, useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { es } from 'date-fns/locale/es';
import { Check, Loader2 } from 'lucide-react';
import { addSuggestionsAction, suggestFromDealsAction } from '@/actions/suggestions';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { ListSection } from '@/components/ui/List';
import { useToast } from '@/components/ui/Toast';
import type { DealSuggestion } from '@/lib/deal-suggestions';
import { dateFromString } from '@/lib/week';

interface DealSuggestionsSheetProps {
  week: string;
  onClose: () => void;
}

const keyOf = (s: DealSuggestion) => `${s.date}-${s.slot}`;
const day = (d: string, pattern: string) => format(dateFromString(d), pattern, { locale: es });

export function DealSuggestionsSheet({ week, onClose }: DealSuggestionsSheetProps) {
  const router = useRouter();
  const toast = useToast();
  const [suggestions, setSuggestions] = useState<DealSuggestion[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [attempt, setAttempt] = useState(0);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    // The timer keeps React's development double mount from asking twice.
    let cancelled = false;
    const timer = setTimeout(async () => {
      const result = await suggestFromDealsAction(week).catch(() => null);
      if (cancelled) return;
      if (result?.ok) setSuggestions(result.suggestions);
      else setError(result?.message ?? 'No he podido preparar las propuestas. Vuelve a probar.');
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [week, attempt]);

  const retry = useCallback(() => {
    setSuggestions(null);
    setError(null);
    setPicked(new Set());
    setAttempt((n) => n + 1);
  }, []);

  const toggle = (key: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  const add = () => {
    const items = (suggestions ?? [])
      .filter((s) => picked.has(keyOf(s)))
      .map(({ date, slot, recipe_id, new_recipe }) => ({ date, slot, recipe_id, new_recipe }));
    startTransition(async () => {
      try {
        await addSuggestionsAction(items);
        toast.show(items.length === 1 ? 'Plato añadido al plan' : `${items.length} platos añadidos al plan`, 'success');
        router.refresh();
        onClose();
      } catch {
        toast.show('No se pudo añadir al plan', 'error');
      }
    });
  };

  return (
    <BottomSheet open onClose={onClose} title="Propuestas con ofertas" fullHeight>
      {error ? (
        <div className="pt-16 flex flex-col items-center gap-5 text-center" role="alert">
          <p className="px-6 text-body text-text-muted">{error}</p>
          <Button variant="secondary" onClick={retry}>
            Reintentar
          </Button>
        </div>
      ) : !suggestions ? (
        <div className="pt-16 flex flex-col items-center gap-3 text-center" role="status">
          <Loader2 size={26} className="animate-spin text-text-muted" />
          <p className="text-body text-text-muted">Cruzando las ofertas con tus recetas…</p>
        </div>
      ) : (
        <>
          <ListSection footer="Elige los que te apetezcan. Las recetas nuevas se guardan al añadirlas.">
            {suggestions.map((s) => {
              const key = keyOf(s);
              const on = picked.has(key);
              return (
                <button
                  key={key}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  onClick={() => toggle(key)}
                  className="list-row pressable w-full flex items-start gap-3 pl-4 text-left"
                >
                  <span className="pt-[11px] w-8 shrink-0 text-center text-[28px] leading-none" aria-hidden>
                    {s.emoji}
                  </span>
                  <span className="list-row-content flex-1 min-w-0 flex items-start gap-3 py-[11px] pr-4">
                    <span className="flex-1 min-w-0">
                      <span className="block text-footnote text-text-muted first-letter:uppercase">
                        {day(s.date, 'EEEE d')} · {s.slot === 'comida' ? 'Comida' : 'Cena'}
                        {s.new_recipe && <span className="font-semibold text-accent"> · Receta nueva</span>}
                      </span>
                      <span className="block text-body text-text">{s.name}</span>
                      {s.reason && <span className="block text-footnote text-text-muted">{s.reason}</span>}
                      {s.new_recipe && (
                        <span className="block text-footnote text-text-muted">
                          Lleva: {s.new_recipe.ingredients.map((i) => i.name).join(', ')}
                        </span>
                      )}
                      {s.deals.map((d) => (
                        <span key={d.id} className="block text-footnote text-text">
                          {d.title}{' '}
                          <span className="font-semibold text-success">
                            {[d.price, d.discount].filter(Boolean).join(' ')}
                          </span>
                          {d.valid_until && (
                            <span className={d.valid_until < s.date ? 'text-warning' : 'text-text-muted'}>
                              {d.valid_until < s.date ? ' · cómpralo hasta el ' : ' · hasta el '}
                              {day(d.valid_until, 'd MMM')}
                            </span>
                          )}
                        </span>
                      ))}
                    </span>
                    <span
                      aria-hidden
                      className={[
                        'mt-1 w-6 h-6 shrink-0 rounded-full flex items-center justify-center',
                        on ? 'bg-accent text-white' : 'ring-[1.5px] ring-inset ring-text-tertiary',
                      ].join(' ')}
                    >
                      {on && <Check size={15} strokeWidth={3} />}
                    </span>
                  </span>
                </button>
              );
            })}
          </ListSection>
          <div className="sticky -bottom-5 -mx-4 -mb-5 px-4 pt-3 pb-4 mt-4 space-y-1" style={{ background: 'rgb(var(--sheet))' }}>
            <Button fullWidth onClick={add} disabled={picked.size === 0 || isPending}>
              {picked.size > 0 ? `Añadir ${picked.size} al plan` : 'Añadir al plan'}
            </Button>
            <Button variant="ghost" fullWidth onClick={retry} disabled={isPending}>
              Otras propuestas
            </Button>
          </div>
        </>
      )}
    </BottomSheet>
  );
}
