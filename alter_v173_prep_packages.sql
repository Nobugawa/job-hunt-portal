-- v1.7.3: "Prep Packages" library — interview prep documents per role, listed on a new
-- Prep Packages tab and on each role's detail page. Files live in the private "docs"
-- storage bucket (owner-only read, same as résumé/cover-letter PDFs) and open through
-- short-lived signed URLs created on click for the signed-in owner.
-- Own table (like role_ratings) so sync.py / tracker sync never writes or clears it.
create table if not exists public.prep_packages (
  id uuid primary key default gen_random_uuid(),
  application_id text references public.applications(id) on delete set null,  -- JH-xxx
  company text not null,
  role text not null,
  interview_at timestamptz,          -- interview start; null = date not recorded
  interview_end timestamptz,
  interview_note text,              -- e.g. format and interviewers
  title text not null,              -- document title shown in the list
  doc_stamp text,                   -- document date stamp, e.g. '2026-12-04 12:44 ET'
  files jsonb not null default '[]'::jsonb,  -- [{path, label, download_name}] in the docs bucket
  status text not null default 'built' check (status in ('built','not_built')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists prep_packages_app_idx on public.prep_packages (application_id);
create index if not exists prep_packages_when_idx on public.prep_packages (interview_at desc);
alter table public.prep_packages enable row level security;
revoke all on public.prep_packages from anon;
revoke all on public.prep_packages from authenticated;
grant select on public.prep_packages to authenticated;
drop policy if exists "owner read" on public.prep_packages;
create policy "owner read" on public.prep_packages for select to authenticated
  using ((select auth.jwt() ->> 'email') = 'philoskim990@gmail.com');
create or replace function public.prep_packages_touch() returns trigger language plpgsql set search_path = '' as $$
begin new.created_at := old.created_at; new.updated_at := now(); return new; end $$;
drop trigger if exists prep_packages_touch on public.prep_packages;
create trigger prep_packages_touch before update on public.prep_packages for each row execute function public.prep_packages_touch();

-- Seed (loaded 2026-12-04): files uploaded to the private docs bucket under prep-packages/
--   prep-packages/JH-164_DATSchaub/Philos_Kim_InterviewPrep_RegionalOpProcurementMgr_DATSchaub_2026-12-04_1244.pdf (+ .docx)
--   prep-packages/JH-100_Komline/Philos_Kim_Komline_Interview_CueSheet_Portrait_2026-11-09_1056.pdf
--   prep-packages/JH-100_Komline/Philos_Kim_Komline_Interview_CueSheet_Landscape_2026-11-09_1056.pdf
insert into public.prep_packages (application_id, company, role, interview_at, interview_end, interview_note, title, doc_stamp, files, status, notes)
select * from (values
('JH-187','JPSearch / Jenna Fortunato','Responsible Supply Chain Manager (screening)','2026-12-08 16:30:00+00'::timestamptz,'2026-12-08 16:45:00+00'::timestamptz,'Microsoft Teams, 15 min · screening with Jenna Fortunato (JPSearch)','Prep package not built yet',null::text,'[]'::jsonb,'not_built','No prep package for the Jenna screening was found on the box (checked 2026-12-04).'),
('JH-164','DAT-Schaub','Regional Operational Procurement Manager','2026-12-11 15:00:00+00','2026-12-11 16:00:00+00','Microsoft Teams, about 1 hr · Micaela Reis (People & Culture) and Frederik Foldager (Global Head of Procurement) · moved from Thu Dec 10','Interview prep package (latest version)','2026-12-04 12:44 ET','[{"path":"prep-packages/JH-164_DATSchaub/Philos_Kim_InterviewPrep_RegionalOpProcurementMgr_DATSchaub_2026-12-04_1244.pdf","label":"PDF","name":"Philos_Kim_InterviewPrep_RegionalOpProcurementMgr_DATSchaub_2026-12-04_1244.pdf"},{"path":"prep-packages/JH-164_DATSchaub/Philos_Kim_InterviewPrep_RegionalOpProcurementMgr_DATSchaub_2026-12-04_1244.docx","label":"DOCX","name":"Philos_Kim_InterviewPrep_RegionalOpProcurementMgr_DATSchaub_2026-12-04_1244.docx"}]'::jsonb,'built','Latest revision (2026-12-04 12:44 ET), already updated for Fri Dec 11. Earlier Dec 3 revisions are not listed.'),
('JH-014','HYTORC','Global Sourcing Manager','2026-11-10 20:00:00+00','2026-11-10 20:30:00+00','Video · interview with Teddy Hume (Senior Procurement Manager) · continued Wed Nov 11, 2026 11:30–11:45 AM ET','No prep document found',null,'[]'::jsonb,'not_built','Earlier: recruiter screen with Warren Kwan, Thu Oct 29, 2026 4:00 PM ET (virtual). Rejected 2026-11-19 after the interview stage. No HYTORC prep document (PDF/DOCX) was found on the box.'),
('JH-100','Komline','Operations Manager','2026-11-09 18:00:00+00','2026-11-09 18:30:00+00','Microsoft Teams · HR round with Sarah Brinkerhoff (Director of Human Resources)','Interview cue sheet (Sarah round)','2026-11-09 10:56 ET','[{"path":"prep-packages/JH-100_Komline/Philos_Kim_Komline_Interview_CueSheet_Portrait_2026-11-09_1056.pdf","label":"PDF · portrait","name":"Philos_Kim_Komline_Interview_CueSheet_Portrait_2026-11-09_1056.pdf"},{"path":"prep-packages/JH-100_Komline/Philos_Kim_Komline_Interview_CueSheet_Landscape_2026-11-09_1056.pdf","label":"PDF · landscape","name":"Philos_Kim_Komline_Interview_CueSheet_Landscape_2026-11-09_1056.pdf"}]'::jsonb,'built','Latest cue sheet (Nov 9, 2026 10:56 AM ET) in portrait and landscape layouts. Earlier rounds: phone screen with Carrie Gaut Fri Oct 30 9:00 AM ET; Kevin Hardy Mon Nov 2 12:30 PM ET. Rejected 2026-11-18.')
) v
where not exists (select 1 from public.prep_packages p where p.application_id = v.column1);
