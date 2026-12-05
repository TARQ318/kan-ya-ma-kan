import { desc, sql } from 'drizzle-orm';
import type { Db } from '@/lib/db/client';
import { user } from '@/lib/db/schema';
import type { SignInMethod } from '@/lib/auth/account';
import { maskEmail } from './mask-email';

export type Member = {
  name: string;
  /** Masked: the panel may end up in a screenshot. */
  email: string;
  joinedAt: Date;
  /**
   * The last Riyadh day we know they were here: a session in use (renewed at most once a day)
   * or a page read. Null if they signed out everywhere and never read.
   */
  lastSeenDay: string | null;
  methods: SignInMethod[];
  pages: number;
};

const METHOD: Record<string, SignInMethod> = { credential: 'email', google: 'google' };

// Correlated subqueries name their tables so `id` and `user_id` never resolve to the wrong one.
const lastSeenDay = sql<string | null>`greatest(
  (select to_char(max(s.updated_at) at time zone 'UTC' + interval '3 hours', 'YYYY-MM-DD')
     from session s where s.user_id = "user".id),
  (select max(d.day)::text from daily_activity d where d.user_id = "user".id and d.pages_read > 0)
)`;
const providers = sql<string[] | null>`(select array_agg(distinct a.provider_id) from account a where a.user_id = "user".id)`;
const pages = sql<number>`(select coalesce(sum(d.pages_read), 0)::int from daily_activity d where d.user_id = "user".id)`;

/** The newest members, for the admin's «who came in» list. */
export async function listRecentMembers(db: Db, limit = 20): Promise<Member[]> {
  const rows = await db
    .select({ name: user.name, email: user.email, joinedAt: user.createdAt, lastSeenDay, providers, pages })
    .from(user)
    .orderBy(desc(user.createdAt), user.id)
    .limit(limit);

  return rows.map(({ providers, email, ...r }) => ({
    ...r,
    email: maskEmail(email),
    methods: (['email', 'google'] as const).filter((m) => (providers ?? []).some((p) => METHOD[p] === m)),
  }));
}
