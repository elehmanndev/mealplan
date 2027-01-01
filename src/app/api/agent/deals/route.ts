import { agentRoute } from '@/lib/agent-route';
import { agentDeals, agentDealsReplace } from '@/lib/agent-ops';

export const dynamic = 'force-dynamic';

// GET /api/agent/deals → current offers and coupons per supermarket
export async function GET(request: Request) {
  return agentRoute(request, agentDeals);
}

// PUT /api/agent/deals { supermarket, items } → replaces that supermarket's snapshot
export async function PUT(request: Request) {
  return agentRoute(request, agentDealsReplace);
}
