-- O projeto concede tudo em tabelas novas de public para anon e authenticated.
-- O RLS ja barrava, mas a tabela fica so com o que o app usa: ler e criar, logado.
revoke all on table public.sightings from anon, authenticated;
grant select, insert on table public.sightings to authenticated;
