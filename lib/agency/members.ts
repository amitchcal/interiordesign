// Agency hub helpers: member listing and seat checks.
// Uses the service-role client for auth.users lookups, so callers must authorise the request first.

import type { SupabaseClient } from '@supabase/supabase-js';
import { getPlan } from '@/lib/billing/plans';

export type OrgRole = 'owner' | 'designer' | 'viewer';
export const INVITABLE_ROLES = ['designer', 'viewer'] as const;

export interface OrgMemberView {
  user_id: string;
  role: OrgRole;
  name: string | null;
  email: string | null;
  /** True until the invited user has signed in for the first time. */
  pending: boolean;
}

/** Seats left for an org on a plan; `memberCount` excludes the owner. */
export function seatsRemaining(orgPlan: string | null | undefined, memberCount: number): number {
  return Math.max(0, getPlan(orgPlan).member_seats - memberCount);
}

export async function listOrgMembers(admin: SupabaseClient, orgId: string): Promise<OrgMemberView[]> {
  const { data: rows, error } = await admin.from('org_members').select('user_id, role').eq('org_id', orgId);
  if (error) throw new Error(`member list failed: ${error.message}`);

  const members = (rows ?? []) as { user_id: string; role: OrgRole }[];
  const ids = members.map((m) => m.user_id);
  const { data: profiles } = ids.length
    ? await admin.from('profiles').select('user_id, full_name').in('user_id', ids)
    : { data: [] as { user_id: string; full_name: string | null }[] };
  const nameById = new Map((profiles ?? []).map((p: { user_id: string; full_name: string | null }) => [p.user_id, p.full_name]));

  return Promise.all(
    members.map(async (m) => {
      const { data } = await admin.auth.admin.getUserById(m.user_id);
      return {
        user_id: m.user_id,
        role: m.role,
        name: nameById.get(m.user_id) ?? null,
        email: data.user?.email ?? null,
        pending: !data.user?.last_sign_in_at,
      };
    })
  );
}

/** Find an existing auth user by email, or send a Supabase invite email and return the new user id. */
export async function findOrInviteUser(admin: SupabaseClient, email: string, redirectTo?: string): Promise<string> {
  const { data: existing, error } = await admin.rpc('get_user_id_by_email', { p_email: email });
  if (error) throw new Error(`user lookup failed: ${error.message}`);
  if (typeof existing === 'string' && existing) return existing;

  const { data, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, redirectTo ? { redirectTo } : undefined);
  if (inviteError || !data.user) throw new Error(`invite failed: ${inviteError?.message ?? 'no user returned'}`);
  return data.user.id;
}
