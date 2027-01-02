import { format } from 'date-fns';
import { es } from 'date-fns/locale/es';
import { DealRow } from '@/components/deals/DealRow';
import { ShoppingTabs } from '@/components/shopping/ShoppingTabs';
import { BottomNav } from '@/components/ui/BottomNav';
import { ListSection } from '@/components/ui/List';
import { NavBar } from '@/components/ui/NavBar';
import { requireHouseholdIdOrRedirect } from '@/lib/auth';
import { generateShoppingList } from '@/lib/shopping';
import { getSupermarket } from '@/lib/supermarkets';
import { dateFromString, formatDate, getCurrentWeek } from '@/lib/week';
import { listDeals } from '@/models/deals';
import type { DealInput } from '@/schemas';

export const dynamic = 'force-dynamic';

const SECTIONS = [
  { kind: 'coupon', label: 'Cupones' },
  { kind: 'offer', label: 'Ofertas para ti' },
] as const;

export default async function DealsPage() {
  const householdId = await requireHouseholdIdOrRedirect();
  const today = formatDate(new Date());
  const snapshots = listDeals(householdId, today).filter((s) => s.items.length > 0);

  // A deal goes on the list of the week it can first be bought in.
  const weekOf = (d: DealInput) =>
    getCurrentWeek(dateFromString(d.valid_from && d.valid_from > today ? d.valid_from : today));
  const listed = new Map<string, Set<string>>();
  const isListed = (week: string, supermarket: string, product: string) => {
    const key = `${week}|${supermarket}`;
    if (!listed.has(key)) {
      const group = generateShoppingList(householdId, week).find((g) => g.supermarket === supermarket);
      listed.set(key, new Set(group?.items.map((i) => i.name.toLowerCase())));
    }
    return listed.get(key)!.has(product.toLowerCase());
  };

  return (
    <main className="min-h-dvh pb-28">
      <NavBar
        title="Ofertas"
        large
        bottom={
          <div className="px-4">
            <ShoppingTabs value="deals" />
          </div>
        }
      />

      <div className="px-4 pt-3 space-y-8">
        {snapshots.length === 0 && (
          <p className="px-4 pt-10 text-center text-body text-text-muted">Todavía no hay ofertas ni cupones.</p>
        )}
        {snapshots.map((s) => {
          const market = getSupermarket(s.supermarket);
          return (
            <div key={s.supermarket} className="space-y-6">
              <div className="px-4">
                <h2 className={['text-title3', market?.theme.header ?? 'text-text'].join(' ')}>
                  {market?.label ?? s.supermarket}
                </h2>
                <p className="text-footnote text-text-muted">
                  Actualizado el {format(new Date(s.updated_at), "d MMM 'a las' HH:mm", { locale: es })}
                </p>
              </div>
              {SECTIONS.map(({ kind, label }) => {
                const items = s.items.filter((d) => d.kind === kind);
                if (items.length === 0) return null;
                return (
                  <ListSection key={kind} header={label}>
                    {items.map((d) => {
                      const week = weekOf(d);
                      return (
                        <DealRow
                          key={d.id}
                          deal={d}
                          supermarket={s.supermarket}
                          week={week}
                          today={today}
                          listed={!!d.product && isListed(week, s.supermarket, d.product)}
                        />
                      );
                    })}
                  </ListSection>
                );
              })}
            </div>
          );
        })}
      </div>

      <BottomNav />
    </main>
  );
}
