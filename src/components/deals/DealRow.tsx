'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { es } from 'date-fns/locale/es';
import { Check, Plus } from 'lucide-react';
import { addExtraAction } from '@/actions/shopping';
import { useToast } from '@/components/ui/Toast';
import { dateFromString } from '@/lib/week';
import type { DealInput } from '@/schemas';

interface DealRowProps {
  deal: DealInput;
  supermarket: string;
  week: string;
  today: string;
  /** The product is already on that week's list for this supermarket. */
  listed: boolean;
}

const day = (d: string) => format(dateFromString(d), 'd MMM', { locale: es });

function validity(deal: DealInput, today: string): string {
  if (deal.valid_from && deal.valid_from > today) return `Desde el ${day(deal.valid_from)}`;
  if (!deal.valid_until) return '';
  return deal.valid_until === today ? 'Último día' : `Hasta el ${day(deal.valid_until)}`;
}

export function DealRow({ deal, supermarket, week, today, listed }: DealRowProps) {
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();

  function add() {
    startTransition(async () => {
      try {
        await addExtraAction({ week, name: deal.product, supermarket });
        toast.show('Añadido a la lista', 'success');
        router.refresh();
      } catch {
        toast.show('No se pudo añadir a la lista', 'error');
      }
    });
  }

  const meta = [
    deal.brand,
    validity(deal, today),
    deal.kind === 'coupon' && deal.activated === false ? 'Sin activar' : '',
  ].filter(Boolean);

  return (
    <div className="list-row flex items-center gap-3 pl-4">
      <div className="list-row-content flex-1 min-w-0 flex items-center gap-3 py-[11px] pr-3">
        <div className="flex-1 min-w-0">
          <p className="text-body text-text">{deal.title}</p>
          <p className="text-subhead tabular-nums">
            {deal.price && <span className="font-semibold text-text">{deal.price}</span>}
            {deal.old_price && <span className="ml-1.5 whitespace-nowrap text-text-tertiary line-through">{deal.old_price}</span>}
            {deal.discount && (
              <span className={['font-semibold text-success', deal.price ? 'ml-1.5 whitespace-nowrap' : ''].join(' ')}>{deal.discount}</span>
            )}
          </p>
          {deal.reason && <p className="text-footnote text-text-muted">{deal.reason}</p>}
          {meta.length > 0 && <p className="text-footnote text-text-muted">{meta.join(' · ')}</p>}
        </div>
        {deal.product &&
          (listed ? (
            <span className="shrink-0 flex items-center gap-1 px-2 text-subhead text-text-muted">
              <Check size={16} strokeWidth={2.5} /> En la lista
            </span>
          ) : (
            <button
              type="button"
              onClick={add}
              disabled={pending}
              aria-label={`Añadir ${deal.product} a la lista`}
              className="shrink-0 h-11 px-3.5 rounded-full bg-fill text-accent text-subhead font-semibold flex items-center gap-1 active:bg-[var(--fill-pressed)] transition-colors disabled:opacity-40"
            >
              <Plus size={16} strokeWidth={2.75} /> Añadir
            </button>
          ))}
      </div>
    </div>
  );
}
