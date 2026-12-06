# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.

## Supabase (login e capturas na nuvem)

O app guarda o login e as capturas (com as fotos) no Supabase quando existe um arquivo `.env` na raiz:

```
EXPO_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

- Copie o `.env.example` para `.env` e preencha com os dados do projeto (painel do Supabase → **Connect**). Use a chave **publishable**; a chave secreta nunca entra no app.
- Depois de criar ou mudar o `.env`, reinicie o servidor com `npx expo start --clear`.
- Sem `.env`, o app funciona com os dados só no aparelho (é assim que os testes rodam). O Perfil mostra onde as capturas estão.
- O banco está descrito em `supabase/migrations/`: tabela `sightings`, bucket privado `sightings` e as regras (RLS) que deixam cada usuário ver só o que é seu.

### Teste contra o Supabase de verdade

`npm test` não usa a rede. Para conferir login, upload e isolamento entre contas no projeto real, crie dois usuários de teste já confirmados e um `.env.test.local` (fora do git):

```
CARDEX_TEST_USER_A=email-a:senha-a
CARDEX_TEST_USER_B=email-b:senha-b
```

Depois rode `npm run test:cloud`. O teste apaga a foto que envia; a linha de teste some quando os usuários de teste são apagados.
