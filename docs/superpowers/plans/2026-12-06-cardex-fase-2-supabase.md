# Cardex Fase 2 (Supabase) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Login real e capturas (com fotos) guardadas no Supabase, sem mudar as telas de fonte de dados.

**Architecture:** Duas implementações novas das interfaces da Fase 1 (`SupabaseAuthService`, `SupabaseSightingsRepository`) atrás do `ServicesProvider`. A regra de negócio fala com o Supabase por interfaces estreitas (`AuthGateway`, `SightingsGateway`), testadas com fakes; só um adaptador fino conhece o `supabase-js`. Sem `.env`, `createServices()` continua devolvendo as implementações locais.

**Tech Stack:** Expo SDK 58 (Expo Go), TypeScript strict, `@supabase/supabase-js` + `react-native-url-polyfill` (JS puro), AsyncStorage para a sessão, `expo-file-system` para ler a foto, Jest + RNTL 14.

**Spec:** `docs/superpowers/specs/2026-12-03-cardex-design.md` (seção 7 e 7.1; modelo de dados na 6.5).

## Global Constraints

- **Custo zero:** projeto Supabase no plano Free; nada pago, nenhuma recarga automática.
- **Expo Go no iPhone:** só bibliotecas JS puras ou incluídas no Expo Go, instaladas com `npx expo install`. Se algo exigir development build, parar e perguntar.
- **TypeScript strict** e **TDD** nas regras de negócio.
- Textos do app em **português do Brasil**.
- As telas falam com os dados só por `AuthService` e `SightingsRepository`, via `ServicesProvider`.
- O app usa **só** a URL do projeto e a chave *publishable*. A chave secreta (`sb_secret_…` / `service_role`) nunca entra no repositório nem no app.
- RLS ligado em toda tabela de `public`; políticas com `to authenticated` e `(select auth.uid()) = user_id`; `grant` explícito na mesma migration.
- Versões dos pacotes Supabase fixadas (sem `^`) e `package-lock.json` commitado.
- Commits pequenos, autor Gabriel, **sem** atribuição ao Claude.
- Foto: máximo 1600 px no lado maior, JPEG qualidade 0.8 (`preparePhoto`, já existe).

## Review Focus

1. **Abrir o app sem internet com o token vencido:** quem já entrou continua logado (não cai na tela de login). Teste na Task 3.
2. **Criar conta com a confirmação de e-mail ligada:** sem sessão na resposta → aviso para confirmar; e-mail já cadastrado vem disfarçado (`identities: []`) → "Já existe uma conta". Testes na Task 3.
3. **A linha não grava depois do upload:** a foto órfã é apagada e o erro chega à tela. Teste na Task 4.
4. **Mais capturas do que cabe numa página (1000):** `list` busca todas as páginas. Teste na Task 4.
5. **Foto sem URL assinada (arquivo sumiu):** a captura continua na lista com `photoUri` vazio e a tela não quebra. Testes na Task 4.

---

### Task 1: Projeto Supabase, tabela, bucket e RLS

**Files:**
- Create: `supabase/migrations/20261206045346_sightings.sql` (o nome segue a versão que o Supabase registrou ao aplicar; a segunda migration, `20261206045437_sightings_least_privilege.sql`, revoga os grants automáticos e deixa só `select, insert` para `authenticated`)
- Create: `.env.example`, `.env` (fora do git)
- Modify: `.gitignore` (ignorar `.env`)

**Interfaces:**
- Produces: tabela `public.sightings` com colunas `id uuid`, `user_id uuid`, `generation_id text`, `custom_name text`, `photo_path text`, `taken_at timestamptz`, `source text`, `lat double precision`, `lng double precision`, `created_at timestamptz`; bucket privado `sightings`; variáveis `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

- [ ] **Step 1: Criar o projeto** `cardex` na organização do Gabriel (plano Free, custo $0 conferido), região `sa-east-1`. Esperar `ACTIVE_HEALTHY`.

- [ ] **Step 2: Escrever a migration** com exatamente isto:

```sql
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
```

Sem políticas de `update`/`delete` na tabela (o app não edita nem apaga). `delete` no bucket existe só para apagar a foto órfã quando a linha não grava.

- [ ] **Step 3: Aplicar a migration** no projeto e conferir: `sightings` com RLS ligado; 2 políticas na tabela e 3 em `storage.objects`; bucket `sightings` com `public = false`.

- [ ] **Step 4: Testar o isolamento em SQL** (dentro de uma transação com `rollback`), simulando dois usuários com `set local role authenticated` e `set local request.jwt.claims`:
  - A insere a própria linha → ok; A lê → 1 linha; B lê → 0 linhas.
  - B tenta inserir com `user_id` de A → erro de RLS.
  - Linha com `photo_path` na pasta de outro usuário → erro do `check`.
  - `anon` lê a tabela → `permission denied`.

- [ ] **Step 5: Rodar os avisos de segurança** do Supabase. Expected: nenhum aviso sobre `public.sightings` nem sobre o bucket.

- [ ] **Step 6: `.env`** com a URL e a chave *publishable* do projeto; `.env.example` com os dois nomes e valores de exemplo; `.gitignore` ganha `.env`. Conferir com `git status` que `.env` não aparece.

- [ ] **Step 7: Commit** `feat: supabase schema for sightings (table, bucket, RLS)`.

### Task 2: Configuração e cliente Supabase

**Files:**
- Create: `src/data/supabase/config.ts`, `src/data/supabase/config.test.ts`, `src/data/supabase/client.ts`
- Modify: `package.json`, `package-lock.json`

**Interfaces:**
- Produces:
  - `interface SupabaseConfig { url: string; publishableKey: string }`
  - `parseSupabaseConfig(url: string | undefined, key: string | undefined): SupabaseConfig | null`
  - `getSupabaseConfig(): SupabaseConfig | null` (lê `process.env.EXPO_PUBLIC_SUPABASE_URL` e `process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` por acesso literal, que é como o Expo embute as variáveis)
  - `createSupabaseClient(config: SupabaseConfig): SupabaseClient`

- [ ] **Step 1: Instalar** `npx expo install @supabase/supabase-js react-native-url-polyfill` e fixar as duas versões no `package.json` (sem `^`).

- [ ] **Step 2: Testes que falham** em `config.test.ts`:

```ts
test('sem URL ou sem chave não há configuração', () => {
  expect(parseSupabaseConfig(undefined, 'sb_publishable_x')).toBeNull();
  expect(parseSupabaseConfig('https://abc.supabase.co', undefined)).toBeNull();
  expect(parseSupabaseConfig('  ', '  ')).toBeNull();
});
test('apara espaços e tira a barra final da URL', () => {
  expect(parseSupabaseConfig(' https://abc.supabase.co/ ', ' sb_publishable_x ')).toEqual({
    url: 'https://abc.supabase.co',
    publishableKey: 'sb_publishable_x',
  });
});
test('URL que não é https é recusada', () => {
  expect(() => parseSupabaseConfig('abc.supabase.co', 'sb_publishable_x')).toThrow('EXPO_PUBLIC_SUPABASE_URL');
});
test('chave secreta é recusada', () => {
  expect(() => parseSupabaseConfig('https://abc.supabase.co', 'sb_secret_x')).toThrow('chave secreta');
});
```

- [ ] **Step 3: Rodar** `npx jest src/data/supabase/config.test.ts`. Expected: FAIL (módulo não existe).

- [ ] **Step 4: Implementar** `config.ts`. Chave secreta = começa com `sb_secret_`, ou é um JWT cujo payload tem `"role":"service_role"`.

- [ ] **Step 5: Implementar** `client.ts`: importa `react-native-url-polyfill/auto` e chama `createClient(url, publishableKey, { auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } })`.

- [ ] **Step 6: Rodar** os testes (PASS), `npx tsc --noEmit` (limpo) e `npx expo export --platform ios --output-dir <pasta temporária>`. Expected: o bundle fecha sem erro de módulo (prova que o `supabase-js` resolve no Metro).

- [ ] **Step 7: Commit** `feat: supabase config and client`.

### Task 3: Login com Supabase Auth

**Files:**
- Modify: `src/data/AuthService.ts` (códigos novos)
- Create: `src/data/supabase/SupabaseAuthService.ts`, `src/data/supabase/SupabaseAuthService.test.ts`
- Modify: `src/state/AuthContext.tsx`, `src/state/AuthContext.test.tsx` (mensagens)
- Modify: `src/app/(auth)/login.tsx`, `__tests__/screens/login.test.tsx`
- Modify: `src/app/(tabs)/profile.tsx`, `__tests__/screens/profile.test.tsx`

**Interfaces:**
- Produces:
  - `AuthErrorCode` ganha `'email_not_confirmed' | 'confirmation_required' | 'network' | 'rate_limited' | 'unknown'`
  - `interface AuthGatewayError { name?: string; code?: string; status?: number; message?: string }`
  - `interface AuthGatewayUser { id: string; email?: string | null; identities?: unknown[] | null }`
  - `interface AuthGateway { getSession(): Promise<{ data: { session: { user: AuthGatewayUser } | null }; error: AuthGatewayError | null }>; signUp(c: { email: string; password: string }): Promise<{ data: { user: AuthGatewayUser | null; session: unknown | null }; error: AuthGatewayError | null }>; signInWithPassword(c: { email: string; password: string }): Promise<{ data: { user: AuthGatewayUser | null }; error: AuthGatewayError | null }>; signOut(o: { scope: 'local' }): Promise<{ error: AuthGatewayError | null }> }` (o `client.auth` do `supabase-js` satisfaz essa forma)
  - `mapAuthError(error: AuthGatewayError): AuthErrorCode`
  - `class SupabaseAuthService implements AuthService { constructor(auth: AuthGateway) }`
  - `LAST_USER_KEY = 'cardex.auth.lastUser'` (AsyncStorage, JSON de `User`)

Mapa de erros: `name === 'AuthRetryableFetchError'` → `network`; `invalid_credentials` → `invalid_credentials`; `email_not_confirmed` → `email_not_confirmed`; `user_already_exists` e `email_exists` → `email_taken`; `weak_password` → `weak_password`; `email_address_invalid` e `validation_failed` → `invalid_email`; `over_email_send_rate_limit` e `over_request_rate_limit` → `rate_limited`; o resto → `unknown`.

Mensagens novas: `email_not_confirmed` "Confirme seu e-mail pelo link que enviamos e depois entre."; `confirmation_required` "Conta criada. Confirme pelo link que enviamos ao seu e-mail e depois entre."; `network` "Sem conexão. Verifique a internet e tente de novo."; `rate_limited` "Muitas tentativas. Espere um pouco e tente de novo."; `unknown` e erro que não é `AuthError`: "Não foi possível concluir. Tente de novo."

- [ ] **Step 1: Testes que falham** em `SupabaseAuthService.test.ts` (fake de `AuthGateway` com `jest.fn`):
  - `signIn` normaliza o e-mail, devolve `{ id, email }` e grava `LAST_USER_KEY`.
  - `signIn` com erro `{ code: 'invalid_credentials' }` → `AuthError` com `code: 'invalid_credentials'`; com `{ code: 'email_not_confirmed' }` → `email_not_confirmed`; com `{ name: 'AuthRetryableFetchError' }` → `network`.
  - `signUp` com e-mail inválido → `invalid_email` e com senha de 5 caracteres → `weak_password`, **sem** chamar o gateway.
  - `signUp` com sessão → devolve o usuário e grava `LAST_USER_KEY`.
  - `signUp` sem sessão e com `identities: [{}]` → `confirmation_required`; sem sessão e com `identities: []` → `email_taken`.
  - `signUp` com erro `user_already_exists` → `email_taken`; `over_email_send_rate_limit` → `rate_limited`; código desconhecido → `unknown`.
  - `getCurrentUser` com sessão → usuário (e atualiza `LAST_USER_KEY`); sem sessão e sem erro → `null` e apaga `LAST_USER_KEY`.
  - **Review Focus 1:** `getCurrentUser` quando `getSession` devolve `{ session: null, error: { name: 'AuthRetryableFetchError' } }` e há `LAST_USER_KEY` salvo → devolve o usuário salvo; o mesmo quando `getSession` rejeita.
  - `signOut` chama `signOut({ scope: 'local' })` e apaga `LAST_USER_KEY`. **Corrigido na revisão final:** se o gateway responde, mesmo com erro de rede, sair vale (o `supabase-js` apaga a sessão do aparelho antes de falar com o servidor); só uma chamada que lança vira `AuthError` e mantém `LAST_USER_KEY`.
  - **Corrigido na revisão final:** `getCurrentUser` lê primeiro o `LAST_USER_KEY`; havendo usuário salvo, espera o `getSession` por no máximo `SESSION_WAIT_MS = 2500` e abre com o usuário salvo (sem internet o `supabase-js` insiste em renovar o token por ~25 s). Sem usuário salvo, espera o `getSession` o tempo que for. Enquanto isso, `src/navigation/RootNavigator.tsx` mostra "Carregando…" em vez de tela preta.

- [ ] **Step 2: Rodar** `npx jest src/data/supabase/SupabaseAuthService.test.ts`. Expected: FAIL (módulo não existe).

- [ ] **Step 3: Implementar** os códigos em `AuthService.ts`, `mapAuthError` e `SupabaseAuthService`. `signUp` valida com `isValidEmail` e `MIN_PASSWORD_LENGTH` antes da rede.

- [ ] **Step 4: Rodar** o arquivo. Expected: PASS.

- [ ] **Step 5: Testes que falham** das telas:
  - `AuthContext.test.tsx`: as cinco mensagens novas e o novo texto do erro genérico.
  - `login.test.tsx`: depois de `signUp` rejeitar com `confirmation_required`, a tela mostra a mensagem e volta ao modo "Entrar" (o botão passa a ser "Entrar").
  - `profile.test.tsx`: se `signOut` rejeitar com `AuthError('unknown')`, a tela mostra "Não foi possível concluir. Tente de novo."

- [ ] **Step 6: Rodar** os três arquivos (FAIL pelos motivos certos), implementar em `AuthContext.tsx`, `login.tsx` e `profile.tsx`, rodar de novo (PASS).

- [ ] **Step 7: Commit** `feat: supabase auth service and auth messages`.

### Task 4: Capturas e fotos na nuvem

**Files:**
- Create: `src/data/supabase/sightingRow.ts`, `src/data/supabase/sightingRow.test.ts`
- Create: `src/data/supabase/SupabaseSightingsRepository.ts`, `src/data/supabase/SupabaseSightingsRepository.test.ts`
- Create: `src/data/supabase/sightingsGateway.ts` (adaptador do `supabase-js`)
- Create: `src/data/photoSource.ts`, `src/data/photoSource.test.ts`
- Modify: `src/components/GenerationTile.tsx`, `src/app/card/[generationId].tsx`, `src/app/(tabs)/profile.tsx`

**Interfaces:**
- Produces:
  - `interface SightingRow { id: string; user_id: string; generation_id: string | null; custom_name: string | null; photo_path: string; taken_at: string; source: 'camera' | 'gallery'; lat: number | null; lng: number | null; created_at: string }`
  - `type NewSightingRow = Omit<SightingRow, 'created_at'>`
  - `SIGHTING_COLUMNS = 'id,user_id,generation_id,custom_name,photo_path,taken_at,source,lat,lng,created_at'`
  - `photoPathFor(userId: string, id: string): string` → `<userId>/<id>.jpg`
  - `rowToSighting(row: SightingRow, photoUri: string): Sighting`
  - `interface SightingsGateway { selectPage(userId: string, from: number, to: number): Promise<SightingRow[]>; insert(row: NewSightingRow): Promise<SightingRow>; upload(path: string, bytes: ArrayBuffer): Promise<void>; remove(path: string): Promise<void>; signUrls(paths: string[], expiresInSeconds: number): Promise<Map<string, string>> }`
  - `createSightingsGateway(client: SupabaseClient): SightingsGateway` (bucket `sightings`; `selectPage` ordena por `created_at` e depois `id`, ambos decrescentes; `upload` com `contentType: 'image/jpeg'` e `upsert: false`; todo erro do `supabase-js` vira `throw`)
  - `SIGNED_URL_TTL_SECONDS = 86400`, `PAGE_SIZE = 1000`
  - `class SupabaseSightingsRepository implements SightingsRepository { constructor(gateway: SightingsGateway, deps?: { preparePhoto?: (uri: string) => Promise<{ uri: string }>; readPhoto?: (uri: string) => Promise<ArrayBuffer>; newId?: () => string; pageSize?: number }) }` (padrões: `preparePhoto` de `../photo`, `new File(uri).arrayBuffer()` do `expo-file-system`, `Crypto.randomUUID()`, `PAGE_SIZE`)
  - `photoSource(uri: string | null | undefined): { uri: string; cacheKey: string } | null` (`cacheKey` = URI sem `?…` e sem `#…`; vazio ou nulo → `null`)

- [ ] **Step 1: Testes que falham** em `sightingRow.test.ts`: `photoPathFor('u1', 'abc')` é `'u1/abc.jpg'`; `rowToSighting` troca snake_case por camelCase, mantém `null`s e usa a `photoUri` recebida.

- [ ] **Step 2: Rodar** (FAIL), implementar `sightingRow.ts`, rodar (PASS).

- [ ] **Step 3: Testes que falham** em `SupabaseSightingsRepository.test.ts` (fake de `SightingsGateway` em memória):
  - `add` prepara a foto, lê os bytes do arquivo preparado, envia para `<userId>/<id>.jpg`, insere a linha com esse `photo_path` e devolve a captura com `createdAt` vindo do banco e `photoUri` = URI do arquivo preparado.
  - `add` faz o upload **antes** do insert.
  - **Review Focus 3:** se `insert` rejeitar, `remove` é chamado com o caminho enviado e o erro original é propagado; se `remove` também falhar, o erro propagado continua sendo o do insert.
  - Se `upload` rejeitar, `insert` não é chamado.
  - `list` devolve as capturas na ordem do gateway, com `photoUri` = URL assinada de cada `photo_path`, pedida com `SIGNED_URL_TTL_SECONDS`.
  - `list` sem capturas não chama `signUrls`.
  - **Review Focus 4:** com `pageSize: 2` e 5 linhas, `selectPage` é chamado com `(0,1)`, `(2,3)`, `(4,5)` e `list` devolve as 5.
  - **Review Focus 5:** linha cujo caminho não veio no mapa de URLs → `photoUri: ''`.

- [ ] **Step 4: Rodar** (FAIL), implementar o repositório e `createSightingsGateway`, rodar (PASS).

- [ ] **Step 5: Testes que falham** em `photoSource.test.ts`: URL assinada `https://x.supabase.co/storage/v1/object/sign/sightings/u1/a.jpg?token=abc` → `cacheKey` sem o `?token=abc` e `uri` inteira; `file:///doc/sightings/a.jpg` → `cacheKey` igual à URI; `''`, `null` e `undefined` → `null`. E em `GenerationTile.test.tsx`: capturada com `photoUri: ''` renderiza sem imagem e sem quebrar.

- [ ] **Step 6: Rodar** (FAIL), implementar `photoSource.ts` e usar nas três telas que mostram foto de captura, rodar a suíte inteira (PASS) e `npx tsc --noEmit`.

- [ ] **Step 7: Commit** `feat: supabase sightings repository with photo upload`.

### Task 5: Carregando e erro nas telas

**Files:**
- Modify: `src/state/SightingsContext.tsx`, `src/state/SightingsContext.test.tsx`
- Modify: `src/state/useCardexData.ts`
- Modify: `src/test/providers.tsx` (opção `repository?: Partial<SightingsRepository>`)
- Modify: `src/app/(tabs)/index.tsx`, `__tests__/screens/cardex.test.tsx`
- Modify: `src/app/(tabs)/profile.tsx`, `__tests__/screens/profile.test.tsx`
- Modify: `src/app/register.tsx`, `__tests__/screens/register.test.tsx`

**Interfaces:**
- Produces: `SightingsContextValue` ganha `error: boolean`; `reload()` liga `loading`, limpa `error`, e em caso de falha liga `error` **sem** apagar as capturas que já estavam na tela. `useCardexData()` devolve também `loading`, `error` e `reload`.

- [ ] **Step 1: Testes que falham:**
  - `SightingsContext.test.tsx`: `list` rejeita → `error === true`, `loading === false`, `sightings` vazio; `reload()` depois, com `list` resolvendo → `error === false` e as capturas aparecem; `reload()` que falha com capturas já carregadas mantém as capturas.
  - `cardex.test.tsx`: enquanto `list` não resolve, o título é "Carregando…"; quando `list` rejeita, aparecem "Não foi possível carregar suas capturas. Verifique a conexão." e o botão "Tentar de novo", que chama `list` de novo e, dando certo, mostra o progresso.
  - `profile.test.tsx`: com erro de carga, "Total de capturas" mostra "—".
  - `register.test.tsx`: quando `add` rejeita, a mensagem é "Não foi possível salvar a captura. Verifique a conexão e tente de novo." e o botão volta a ficar ativo.

- [ ] **Step 2: Rodar** os quatro arquivos. Expected: FAIL pelos textos e campos que ainda não existem.

- [ ] **Step 3: Implementar** no contexto, no hook e nas três telas.

- [ ] **Step 4: Rodar** `npm test` e `npx tsc --noEmit`. Expected: tudo verde.

- [ ] **Step 5: Commit** `feat: loading and error states for cloud data`.

### Task 6: Ligar os serviços e conferir na nuvem

**Files:**
- Modify: `src/data/services.tsx`, `src/data/services.test.tsx`
- Modify: `src/test/providers.tsx` (campo `storage`)
- Modify: `src/app/(tabs)/profile.tsx`, `__tests__/screens/profile.test.tsx`
- Create: `src/data/supabase/cloud.test.ts` (só roda com `CARDEX_CLOUD_TEST=1`)
- Modify: `package.json` (script `test:cloud`), `README.md` (como configurar o `.env`)

**Interfaces:**
- Consumes: `getSupabaseConfig`, `createSupabaseClient`, `SupabaseAuthService`, `createSightingsGateway`, `SupabaseSightingsRepository`.
- Produces: `Services` ganha `storage: 'cloud' | 'local'`; `createServices(config: SupabaseConfig | null = getSupabaseConfig()): Services`.

- [ ] **Step 1: Testes que falham:**
  - `services.test.tsx`: `createServices(null)` → implementações locais e `storage: 'local'`; `createServices({ url: 'https://abc.supabase.co', publishableKey: 'sb_publishable_x' })` → `SupabaseAuthService`, `SupabaseSightingsRepository` e `storage: 'cloud'`.
  - `profile.test.tsx`: com `storage: 'cloud'` aparece "Capturas salvas na nuvem"; com `'local'`, "Capturas salvas só neste aparelho".

- [ ] **Step 2: Rodar** (FAIL), implementar, rodar (PASS).

- [ ] **Step 3: Teste na nuvem** `cloud.test.ts`, com dois usuários de teste (credenciais em variáveis de ambiente, nunca no repositório), contra o projeto real:
  - A entra, `add` com um JPEG pequeno → `list` de A traz a captura e a URL assinada responde 200 com `image/jpeg`.
  - B entra → `list` de B vem vazia; B pedindo URL assinada do caminho de A não recebe URL; B inserindo linha com `user_id` de A é recusado.
  - Limpeza: os arquivos de teste são removidos pelo próprio teste.

- [ ] **Step 4: Rodar** `npm run test:cloud` com os dois usuários de teste. Expected: PASS. Depois apagar os usuários de teste e conferir que tabela e bucket ficaram vazios.

- [ ] **Step 5: Rodar tudo:** `npm test`, `npx tsc --noEmit`, `npx expo export --platform ios` (bundle fecha) e os avisos de segurança do Supabase.

- [ ] **Step 6: README** com a seção "Supabase": variáveis do `.env`, onde pegar a chave *publishable* e que sem `.env` o app roda local.

- [ ] **Step 7: Commit** `feat: switch services to Supabase when configured`.

---

## Depois do plano (fica com o Gabriel)

- Testar no iPhone os itens 1 a 5 da seção 7.1 da spec.
- Decidir se desativa a confirmação de e-mail no painel do Supabase (Authentication → Sign In / Providers → Email → Confirm email).

---

## Correções da revisão final (2026-12-06)

A revisão independente da fase apontou quatro problemas importantes; cada um ganhou um teste que falhava antes da correção.

1. **Abrir sem internet com o token vencido** deixava ~25 s de tela preta. `getCurrentUser` agora abre com o último usuário depois de `SESSION_WAIT_MS` (2,5 s), o `RootNavigator` mostra "Carregando…" e `SupabaseSightingsRepository.list` desiste depois de `LIST_TIMEOUT_MS` (10 s), para a Cardex mostrar o aviso com "Tentar de novo".
2. **Sair sem internet** mostrava erro e deixava a tela logada com a sessão já apagada. Agora sair vale sempre que o `supabase-js` responde.
3. **Foto grande do card** não usava `photoSource` (baixava de novo a cada dia e quebrava com `photoUri` vazia). Agora usa a chave de cache sem o token e mostra "Foto indisponível" quando não há URL.
4. **Limpeza de foto órfã** podia apagar a foto de uma captura gravada quando a resposta do insert se perdia. O gateway ganhou `findById(id)`: linha encontrada → a captura vale; `null` → apaga a foto e propaga o erro; sem conseguir conferir → mantém a foto e propaga o erro.
