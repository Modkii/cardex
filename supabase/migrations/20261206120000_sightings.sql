-- Cardex Fase 2: capturas na nuvem.
-- Cada usuario so le e cria as proprias linhas; as fotos ficam num bucket privado,
-- na pasta <user_id>/. A tabela nao tem update/delete porque o app ainda nao edita nem apaga.

create table public.sightings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  generation_id text check (char_length(generation_id) between 1 and 120),
  custom_name text check (char_length(custom_name) between 1 and 120),
  photo_path text not null,
  taken_at timestamptz not null,
  source text not null check (source in ('camera', 'gallery')),
  lat double precision,
  lng double precision,
  created_at timestamptz not null default now(),
  constraint sightings_one_identity check (num_nonnulls(generation_id, custom_name) = 1),
  constraint sightings_photo_in_own_folder check (photo_path = user_id::text || '/' || id::text || '.jpg')
);
create index sightings_user_created_idx on public.sightings (user_id, created_at desc);

alter table public.sightings enable row level security;
grant select, insert on table public.sightings to authenticated;

create policy sightings_select_own on public.sightings
  for select to authenticated using ((select auth.uid()) = user_id);
create policy sightings_insert_own on public.sightings
  for insert to authenticated with check ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sightings', 'sightings', false, 5242880, array['image/jpeg']);

create policy sightings_photos_select_own on storage.objects
  for select to authenticated
  using (bucket_id = 'sightings' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy sightings_photos_insert_own on storage.objects
  for insert to authenticated
  with check (bucket_id = 'sightings' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy sightings_photos_delete_own on storage.objects
  for delete to authenticated
  using (bucket_id = 'sightings' and (storage.foldername(name))[1] = (select auth.uid())::text);
