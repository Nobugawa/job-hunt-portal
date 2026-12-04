-- v1.7.4: Prep Packages library — every interview-support document, grouped by role.
-- Adds document ordering + kind, allows link entries in files ([{url, label, name}]).
-- Backup taken first: public.prep_packages_bak_20261204_v174 (locked) and /workspace/supabase-backups/20261204-1433-pre-v174-prep-library/
alter table public.prep_packages add column if not exists doc_order integer;
alter table public.prep_packages add column if not exists doc_kind text;
comment on column public.prep_packages.doc_order is 'Order of documents inside one role (lower first)';
comment on column public.prep_packages.doc_kind is 'Short kind label, e.g. Prep package, 90-day plan, Cue sheet, Thank-you email, Website';
comment on column public.prep_packages.files is '[{path,label,name}] in the docs bucket, or link entries [{url,label,name}] for website-only items';

-- Jenna / JPSearch JH-187: replace the "not built yet" placeholder with the new screening prep pack
update public.prep_packages set
  title = 'Screening prep package (role facts, short pitch, client-company speculation, Q&A, questions for Jenna, cue sheet)',
  doc_stamp = '2026-12-04 14:32 ET', doc_order = 1, doc_kind = 'Prep package', status = 'built',
  files = '[{"path":"prep-packages/JH-187_JPSearch-Jenna/Philos_Kim_ScreeningPrep_ResponsibleSupplyChainMgr_JPSearch_Jenna_2026-12-04_1432.pdf","label":"PDF","name":"Philos_Kim_ScreeningPrep_ResponsibleSupplyChainMgr_JPSearch_Jenna_2026-12-04_1432.pdf"},
            {"path":"prep-packages/JH-187_JPSearch-Jenna/Philos_Kim_ScreeningPrep_ResponsibleSupplyChainMgr_JPSearch_Jenna_2026-12-04_1432.docx","label":"DOCX","name":"Philos_Kim_ScreeningPrep_ResponsibleSupplyChainMgr_JPSearch_Jenna_2026-12-04_1432.docx"}]'::jsonb,
  notes = 'Built 2026-12-04 for the Tue Dec 8 screen. JPSearch''s public posting lists $75,000–$125,000, so the salary ask is $125,000 (top of range). The client-company guesses in Section 3 are speculation.'
where id = '89961eb9-48e4-4641-92d2-63d55d6d6951' and application_id = 'JH-187';

update public.prep_packages set doc_order = 1, doc_kind = 'Prep package' where id = 'c6e4d050-8bc6-4b07-b35b-322fbd766eaf';

-- Komline JH-100
update public.prep_packages set doc_order = 4, doc_kind = 'Cue sheet',
  interview_note = 'For: HR round, Microsoft Teams, Mon Nov 9, 2026 1:00–1:30 PM ET · Sarah Brinkerhoff (Director of Human Resources)'
where id = '4069ebb9-6435-4a86-91e7-1b7ce7498ee0';

-- HYTORC JH-014: replace the "No prep document found" placeholder with the Nov 9 supplier-search email
update public.prep_packages set
  title = '"For Tuesday: how I''d approach HYTORC''s supplier search" (email to Warren and Teddy)',
  doc_stamp = '2026-11-09 08:33 ET', doc_order = 2, doc_kind = 'Interview email', status = 'built',
  interview_note = 'For: video interview with Teddy Hume (Senior Procurement Manager), Tue Nov 10, 2026 3:00–3:30 PM ET (continued Wed Nov 11, 11:30–11:45 AM ET)',
  files = '[{"path":"prep-packages/JH-014_HYTORC/Philos_Kim_HYTORC_SupplierSearch_Approach_Email_to_Warren_and_Teddy_2026-11-09_0833.pdf","label":"PDF","name":"Philos_Kim_HYTORC_SupplierSearch_Approach_Email_to_Warren_and_Teddy_2026-11-09_0833.pdf"},
            {"path":"prep-packages/JH-014_HYTORC/Philos_Kim_HYTORC_SupplierSearch_Approach_Email_to_Warren_and_Teddy_2026-11-09_0833.docx","label":"DOCX","name":"Philos_Kim_HYTORC_SupplierSearch_Approach_Email_to_Warren_and_Teddy_2026-11-09_0833.docx"}]'::jsonb,
  notes = 'Copy of the email you sent Mon Nov 9, 2026 8:33 AM ET, the day before the Teddy interview. It links the interactive supplier screen.'
where id = '09207175-81fb-4a1f-a69c-3ecb9a4069d4' and application_id = 'JH-014';

insert into public.prep_packages (application_id, company, role, interview_at, interview_end, interview_note, title, doc_stamp, files, status, notes, doc_order, doc_kind)
select * from (values
-- Komline
('JH-100','Komline','Operations Manager','2026-11-09 18:00:00+00'::timestamptz,'2026-11-09 18:30:00+00'::timestamptz,
 'Prepared for: Danai Brooks, President & CEO (Komline). Written after the Sarah round; no CEO interview was scheduled.',
 'First 90 Days at Komline-Sanderson, Sparta (prepared for Danai Brooks, President & CEO)', '2026-11-14 11:38 ET',
 '[{"path":"prep-packages/JH-100_Komline/Philos_Kim_Komline_First90Days_OpsMgr_2026-11-14_1138.pdf","label":"PDF","name":"Philos_Kim_Komline_First90Days_OpsMgr_2026-11-14_1138.pdf"},
   {"path":"prep-packages/JH-100_Komline/Philos_Kim_Komline_First90Days_OpsMgr_2026-11-14_1138.docx","label":"DOCX","name":"Philos_Kim_Komline_First90Days_OpsMgr_2026-11-14_1138.docx"}]'::jsonb,
 'built', 'One-page 90-day plan for the CEO: Days 1–30 safety, people and a listening tour; 31–60 stabilize flow; 61–90.', 1, '90-day plan'),
('JH-100','Komline','Operations Manager','2026-11-09 18:00:00+00','2026-11-09 18:30:00+00',
 'For: interview with Kevin Hardy, Microsoft Teams, Mon Nov 2, 2026 12:30–1:00 PM ET',
 'First 90 Days: Operations Playbook (prepared for Kevin Hardy)', '2026-11-03 10:01 ET',
 '[{"path":"prep-packages/JH-100_Komline/Philos_Kim_Komline_90DayPlan_OpsMgr_2026-11-03_1001.pdf","label":"PDF","name":"Philos_Kim_Komline_90DayPlan_OpsMgr_2026-11-03_1001.pdf"},
   {"path":"prep-packages/JH-100_Komline/Philos_Kim_Komline_90DayPlan_OpsMgr_2026-11-03_1001.docx","label":"DOCX","name":"Philos_Kim_Komline_90DayPlan_OpsMgr_2026-11-03_1001.docx"}]'::jsonb,
 'built', 'Latest Kevin version (Nov 3, 10:01 AM ET), sent to Kevin with your thank-you email. Earlier Nov 3 drafts are not listed.', 2, '90-day plan'),
('JH-100','Komline','Operations Manager','2026-11-09 18:00:00+00','2026-11-09 18:30:00+00',
 'Follow-up to: interview with Kevin Hardy, Mon Nov 2, 2026',
 'Thank-you email to Kevin Hardy, sent with the 90-day plan', '2026-11-03 10:11 ET',
 '[{"path":"prep-packages/JH-100_Komline/Philos_Kim_Komline_ThankYou_and_90DayPlan_Email_to_KevinHardy_2026-11-03_1011.pdf","label":"PDF","name":"Philos_Kim_Komline_ThankYou_and_90DayPlan_Email_to_KevinHardy_2026-11-03_1011.pdf"},
   {"path":"prep-packages/JH-100_Komline/Philos_Kim_Komline_ThankYou_and_90DayPlan_Email_to_KevinHardy_2026-11-03_1011.docx","label":"DOCX","name":"Philos_Kim_Komline_ThankYou_and_90DayPlan_Email_to_KevinHardy_2026-11-03_1011.docx"}]'::jsonb,
 'built', 'Copy of the email you sent Tue Nov 3, 2026 10:11 AM ET. It covers pacing cutting to sewing, lean, multilingual work instructions, and a pay review for sewers and team leads.', 3, 'Thank-you email'),
('JH-100','Komline','Operations Manager','2026-11-09 18:00:00+00','2026-11-09 18:30:00+00',
 'Follow-up to: HR round with Sarah Brinkerhoff, Mon Nov 9, 2026',
 'Thank-you email to Sarah Brinkerhoff (HR round)', '2026-11-09 16:31 ET',
 '[{"path":"prep-packages/JH-100_Komline/Philos_Kim_Komline_ThankYou_Email_to_SarahBrinkerhoff_2026-11-09_1631.pdf","label":"PDF","name":"Philos_Kim_Komline_ThankYou_Email_to_SarahBrinkerhoff_2026-11-09_1631.pdf"},
   {"path":"prep-packages/JH-100_Komline/Philos_Kim_Komline_ThankYou_Email_to_SarahBrinkerhoff_2026-11-09_1631.docx","label":"DOCX","name":"Philos_Kim_Komline_ThankYou_Email_to_SarahBrinkerhoff_2026-11-09_1631.docx"}]'::jsonb,
 'built', 'Copy of the email you sent Mon Nov 9, 2026 4:31 PM ET.', 5, 'Thank-you email'),
-- HYTORC
('JH-014','HYTORC','Global Sourcing Manager','2026-11-10 20:00:00+00','2026-11-10 20:30:00+00',
 'For: Teddy Hume interview, Tue Nov 10, 2026 (the supplier screen was built for it)',
 'Interactive supplier screen (FactorySearch website)', 'Built Nov 2026',
 '[{"url":"https://factorysearch.netlify.app","label":"Open website","name":"factorysearch.netlify.app"}]'::jsonb,
 'built', 'Password-gated supplier scorecard and qualification worksheet for hydraulics, forgings/castings and precision machining. Needs the FactorySearch login.', 1, 'Website'),
('JH-014','HYTORC','Global Sourcing Manager','2026-11-10 20:00:00+00','2026-11-10 20:30:00+00',
 'For: Teddy Hume interview, Tue Nov 10, 2026',
 'Updated supplier candidate list (scale rescan, sent to Warren and Teddy)', '2026-11-10 14:51 ET',
 '[{"path":"prep-packages/JH-014_HYTORC/factorysearch_hytorc_scale_rescan_2026-11-10.csv","label":"CSV","name":"factorysearch_hytorc_scale_rescan_2026-11-10.csv"}]'::jsonb,
 'built', 'CSV attached to your Nov 10, 2:51 PM ET follow-up: "Here is an updated list with candidates more appropriate for Hytorc''s needs."', 3, 'Supplier list'),
('JH-014','HYTORC','Global Sourcing Manager','2026-11-10 20:00:00+00','2026-11-10 20:30:00+00',
 'Follow-up to: recruiter screen with Warren Kwan, Thu Oct 29, 2026 4:00 PM ET (virtual)',
 'Thank-you email to Warren Kwan with the lead-time answer', '2026-10-30 10:50 ET',
 '[{"path":"prep-packages/JH-014_HYTORC/Philos_Kim_HYTORC_ThankYou_and_LeadTime_Answer_Email_to_WarrenKwan_2026-10-30_1050.pdf","label":"PDF","name":"Philos_Kim_HYTORC_ThankYou_and_LeadTime_Answer_Email_to_WarrenKwan_2026-10-30_1050.pdf"},
   {"path":"prep-packages/JH-014_HYTORC/Philos_Kim_HYTORC_ThankYou_and_LeadTime_Answer_Email_to_WarrenKwan_2026-10-30_1050.docx","label":"DOCX","name":"Philos_Kim_HYTORC_ThankYou_and_LeadTime_Answer_Email_to_WarrenKwan_2026-10-30_1050.docx"}]'::jsonb,
 'built', 'Copy of the email you sent Fri Oct 30, 2026 10:50 AM ET, answering Warren''s question about a supplier doubling a lead time. On Nov 2 Warren moved you forward to Teddy.', 4, 'Thank-you email')
) v
where not exists (select 1 from public.prep_packages p where p.application_id = v.column1 and p.title = v.column7);
