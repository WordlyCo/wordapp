# WordApp (iPhone, Android and web)

Expo SDK 58. Sign-in uses Amazon Cognito (`lib/cognito.ts`, `lib/session.ts`); everything else comes from our backend (`lib/api.ts`, `src/stores/slice.ts`).

## Run it on your computer

```bash
yarn install
cp .env.example .env   # then fill it in
yarn start
```

Check your changes with `yarn typecheck` and `yarn lint`.

## Release a new version

First deploy the backend ([../infra/README.md](../infra/README.md)). It prints the three values below.

1. On [expo.dev](https://expo.dev), open the project → **Environment variables**. Set these for **production** and **preview**, with visibility **Plain text**. They end up inside the app, so they can't be secrets.

   | Name | Value from the AWS deploy |
   | --- | --- |
   | `EXPO_PUBLIC_API_URL` | `ApiUrl` |
   | `EXPO_PUBLIC_COGNITO_REGION` | `CognitoRegion` |
   | `EXPO_PUBLIC_COGNITO_CLIENT_ID` | `CognitoClientId` |

   Delete the old `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`. A build stops early if a value is missing, but it can't tell if one is old, so check that the API address no longer mentions `nverk.me`.

2. Sign in: `npx eas-cli login`
3. Try it on a real phone first: `npx eas-cli build --platform ios --profile preview`
   Sign up with a real email address, add a list, finish a quiz, change your photo, then delete the account.
4. Build for the App Store: `npx eas-cli build --platform ios --profile production`
5. Send it to Apple: `npx eas-cli submit --platform ios --latest`
   In App Store Connect, set the privacy policy link to `PrivacyPolicyUrl` from the AWS deploy, and give Apple's reviewers a working test login.

Steps 3 to 5 need access to the Apple developer team that owns `com.nverkhachoyan.wordapp`.

Before the next release, raise `version` in `app.json`. Expo raises the build number.

## The website

The same code also builds a website. Windows at least 900 pixels wide get a side menu and wider pages (`src/hooks/useWide.ts`); smaller ones look like the phone app. What a browser does differently, such as sharing and storing the sign-in, is in `src/platform/index.web.ts`.

- Try it: `yarn web`
- Build it: `yarn build:web`. The site is then in `dist`.
- Publish `dist` with any static host. Every address has to return `index.html`, or reloading a page fails.

The backend only answers websites it knows. Add the site's address, such as `https://example.com`, to `ALLOWED_ORIGINS` on the server, or signing in works but nothing loads.
