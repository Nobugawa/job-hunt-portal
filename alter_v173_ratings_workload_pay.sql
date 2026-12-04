-- v1.7.3: "My rating" gains two 1–5 fields: Workload (how manageable the workload looks)
-- and Pay (how good the pay is). Same 1–5 scale and same table as the existing fields.
-- Backup taken first: public.role_ratings_bak_20261204_v173 (25 rows) + local JSON copy
-- /workspace/supabase-backups/20261204-1300-pre-v173-ratings-prep/role_ratings_backup.json
alter table public.role_ratings add column if not exists workload smallint;
alter table public.role_ratings add column if not exists pay smallint;
alter table public.role_ratings drop constraint if exists role_ratings_workload_check;
alter table public.role_ratings add constraint role_ratings_workload_check check (workload between 1 and 5);
alter table public.role_ratings drop constraint if exists role_ratings_pay_check;
alter table public.role_ratings add constraint role_ratings_pay_check check (pay between 1 and 5);
comment on column public.role_ratings.workload is 'My rating 1–5: how manageable the workload looks';
comment on column public.role_ratings.pay is 'My rating 1–5: how good the pay is';
