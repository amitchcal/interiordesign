import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { PLAN_DEFINITIONS, getPlanPrice, type PlanId } from '@/lib/billing/plans';

// GET /api/billing/plans?market=IN — plans with the price for the market.
export async function GET(request: NextRequest) {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  const market = (request.nextUrl.searchParams.get('market') ?? 'IN').toUpperCase().slice(0, 2);
  const plans = (Object.keys(PLAN_DEFINITIONS) as PlanId[]).map((id) => {
    const p = PLAN_DEFINITIONS[id];
    return {
      id,
      name: p.name,
      ...getPlanPrice(id, market),
      quota_projects: p.quota_projects,
      member_seats: p.member_seats,
      features: p.features,
    };
  });

  return NextResponse.json({ market, plans });
}
