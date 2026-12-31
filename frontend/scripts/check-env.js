// Runs on Expo's build servers. These values are copied into the app while it
// is built, so a missing one would only show up as a broken app on a phone.
const missing = [
  "EXPO_PUBLIC_API_URL",
  "EXPO_PUBLIC_COGNITO_REGION",
  "EXPO_PUBLIC_COGNITO_CLIENT_ID",
].filter((name) => !process.env[name]);

if (missing.length) {
  console.error(
    `Missing in this Expo environment: ${missing.join(", ")}. ` +
      "Add them on expo.dev under Environment variables, then build again."
  );
  process.exit(1);
}
