import { listWeekPlan } from '@/models/plan';
import { listDeals } from '@/models/deals';
import { countRecipes } from '@/models/recipe';
import { formatDate, getCurrentWeek } from '@/lib/week';
import { BottomNav } from '@/components/ui/BottomNav';
import { WeekView } from '@/components/plan/WeekViewDynamic';
import { EmptyHouseholdState } from '@/components/plan/EmptyHouseholdState';
import { requireHouseholdIdOrRedirect } from '@/lib/auth';

export const dynamic = 'force-dynamic';

interface HomePageProps {
  searchParams: Promise<{ week?: string }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const householdId = await requireHouseholdIdOrRedirect();
  const params = await searchParams;
  const week = params.week && /^\d{4}-\d{2}-\d{2}$/.test(params.week) ? params.week : getCurrentWeek();
  const entries = listWeekPlan(householdId, week);
  const hasDeals = listDeals(householdId, formatDate(new Date())).some((s) => s.items.length > 0);
  const recipeCount = countRecipes(householdId);

  return (
    <main className="flex flex-col min-h-dvh pb-28">
      <h1 className="sr-only">Plan semanal</h1>
      <WeekView week={week} entries={entries} hasDeals={hasDeals} banner={recipeCount === 0 ? <EmptyHouseholdState /> : null} />
      <BottomNav currentWeek={week} />
    </main>
  );
}
