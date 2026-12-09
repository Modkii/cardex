-- O app passa a apagar capturas (pedido do Gabriel em 2026-12-09: "deletar foto" no card).
-- Cada usuário apaga só as próprias capturas. A foto no bucket já podia ser apagada
-- pelo dono (sightings_photos_delete_own).
grant delete on table public.sightings to authenticated;

create policy sightings_delete_own on public.sightings
  for delete to authenticated using ((select auth.uid()) = user_id);
