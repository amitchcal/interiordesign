import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';

const PLANS = [
  {
    id: 'starter',
    name: 'Starter',
    price_minor: { IN: 199900, US: 2900 }, // ₹1999 / $29
    currency: { IN: 'INR', US: 'USD' },
    quota_projects: 10,
    features: ['10 projects/month', 'Concept + BOQ + Proposal', 'DOCX + XLSX export'],
  },
  {
    id: 'pro',
    name: 'Pro',
    price_minor: { IN: 499900, US: 7900 },
    currency: { IN: 'INR', US: 'USD' },
    quota_projects: -1, // unlimited
    features: ['Unlimited projects', 'All Starter features', 'Designer DNA', 'Renders', 'Agency hub (up to 5 members)'],
  },
];

export async function GET() {
  const user = await requireUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in to continue.' } }, { status: 401 });
  }

  return NextResponse.json({ plans: PLANS });
}
