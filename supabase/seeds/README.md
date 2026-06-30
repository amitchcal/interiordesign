# Database Seeds

## Apply order

```bash
# 1. Run migration first
supabase db push   # applies migrations/0001_init.sql

# 2. Seed market profiles (IN + US)
psql $DATABASE_URL -f supabase/seeds/market_profiles.sql

# 3. Seed India rate library (70 rows)
psql $DATABASE_URL -f supabase/seeds/rate_library_in.sql
```

All seed files use `ON CONFLICT ... DO UPDATE` — safe to re-run; upserts, not duplicates.

## Verification

```sql
select code, name from market_profiles order by code;
-- IN | India
-- US | United States

select count(*) from rate_libraries where market_code = 'IN';
-- 70

-- Confirm unique constraint holds on re-run
select market_code, item_code, count(*) from rate_libraries group by 1,2 having count(*) > 1;
-- (0 rows)
```
