-- 0007_dna_unique.sql — one DNA profile per designer (upsert target)
alter table designer_dna_profiles
  add constraint designer_dna_profiles_owner_id_key unique (owner_id);
