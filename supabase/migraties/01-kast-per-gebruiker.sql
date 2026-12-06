-- Je kast online zonder wachtwoord: de rij hoort bij jouw account, en row
-- level security zorgt dat niemand anders erbij kan. De publieke sleutel uit
-- de paginabron is dan niet genoeg; je moet ingelogd zijn.
--
-- Zo voer je dit uit:
--   1. Ga naar https://supabase.com/dashboard/project/osuqtfsxmquwqsbgzlqn/sql/new
--   2. Plak alles hieronder in het vak.
--   3. Druk op Run (of ctrl/cmd + Enter).
-- Je hoeft er verder niets voor te weten; het verandert niets aan wat er in je
-- kast staat, het zet er alleen een slot op.
--
-- De primaire sleutel blijft (key): beide wegen — ingelogd met een mailtje, en
-- de oude weg via de functie griette-prive met wachtwoord — schrijven zo
-- dezelfde rij bij en lopen dus nooit uit elkaar. De service-role die die
-- functie gebruikt gaat langs row level security heen, dus je wachtwoord
-- blijft werken als terugvaloptie.

alter table public.stijlstudio_data
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

-- De bestaande rij aan jouw account hangen, zodat er niets kwijtraakt.
update public.stijlstudio_data
   set user_id = '667c4193-93b1-4fc2-8ea0-f8b80eca02d1'
 where user_id is null;

-- Een nieuwe rij hoort vanzelf bij wie hem schrijft.
alter table public.stijlstudio_data
  alter column user_id set default auth.uid();

alter table public.stijlstudio_data enable row level security;

-- Alleen je eigen rijen, en alleen als je ingelogd bent.
drop policy if exists "eigen rijen lezen" on public.stijlstudio_data;
create policy "eigen rijen lezen" on public.stijlstudio_data
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "eigen rijen toevoegen" on public.stijlstudio_data;
create policy "eigen rijen toevoegen" on public.stijlstudio_data
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "eigen rijen bijwerken" on public.stijlstudio_data;
create policy "eigen rijen bijwerken" on public.stijlstudio_data
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "eigen rijen verwijderen" on public.stijlstudio_data;
create policy "eigen rijen verwijderen" on public.stijlstudio_data
  for delete to authenticated using (auth.uid() = user_id);

-- Nakijken of het gelukt is. Je hoort te zien: kolom_bestaat = true,
-- beleidsregels = 4, rij_aan_account = 1.
select
  exists (select 1 from information_schema.columns
           where table_schema = 'public' and table_name = 'stijlstudio_data'
             and column_name = 'user_id')                              as kolom_bestaat,
  (select count(*) from pg_policies where tablename = 'stijlstudio_data') as beleidsregels,
  (select count(*) from public.stijlstudio_data where user_id is not null) as rij_aan_account;
