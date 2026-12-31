# WordApp on AWS

Everything the backend needs, described as code in `lib/wordapp-stack.ts`. One command creates it; the same command later updates it.

```
phone ── HTTPS ──> API Gateway ── private link ──> container (Fargate) ──> PostgreSQL (RDS)
  └── sign-in ──> Cognito                               └── photos ──> S3
```

Expected cost in Ohio (`us-east-2`), at list prices with light use: **about $29 a month**. Roughly $12 for the container and its address, $14 for the database, and $2–3 for secrets, logs, images and the internal address book. Cognito is free up to 10,000 monthly users.

## Deploy by hand

For the first setup, or if GitHub is unavailable. Normal updates go through [GitHub](#deploy-from-github).

You need Node 22, [Docker Desktop](https://www.docker.com/products/docker-desktop/) running, and the [AWS CLI](https://aws.amazon.com/cli/).

1. Create the AWS account and turn on MFA for the root user. If AWS offers a Free or Paid plan, the Free plan may reject some settings here (such as 7 days of database backups); the Paid plan doesn't have those limits.
2. Create an admin user in IAM Identity Center, then sign in with `aws configure sso` and `aws sso login`. Avoid long-lived access keys.
3. Check that you're in the right account: `aws sts get-caller-identity`
4. Install and check: `npm ci && npm run check`
5. Once per account: `npx cdk bootstrap aws://ACCOUNT_ID/us-east-2`
6. See what would be created: `npm run diff`
7. Create it (about 15 minutes): `ALERT_EMAIL=you@example.com npm run deploy`

`ALERT_EMAIL` sets up an email warning at $32 spent or $40 forecast, counted before any AWS credits. Pass it on every deploy, or the warning is removed.

If you use a named AWS profile, add `--profile NAME` to the `aws` commands and `-- --profile NAME` to the `npm run` ones.

The deploy prints the values the app needs. Test the first one in a browser by opening its address without `/api/v1`.

| Output | Goes in the app as |
| --- | --- |
| `ApiUrl` | `EXPO_PUBLIC_API_URL` |
| `CognitoRegion` | `EXPO_PUBLIC_COGNITO_REGION` |
| `CognitoClientId` | `EXPO_PUBLIC_COGNITO_CLIENT_ID` |
| `PrivacyPolicyUrl` | Privacy policy link in App Store Connect |

## Deploy from GitHub

This is the normal way to update the backend. When a change to `backend/` or `infra/` reaches `main`, GitHub runs every test and then waits. Open the run under **Actions → Deploy to AWS** and choose **Review deployments** to approve it. Nothing reaches AWS before that.

No AWS key is stored on GitHub. AWS trusts only this repository's `main` branch, in the `aws` environment, and hands out a login that expires within the hour.

Set up once:

1. Create the AWS side: `npx cdk deploy WordAppDeployAccess`
2. On GitHub, under **Settings → Environments**, create `aws`. Add yourself under **Required reviewers**, turn off **Allow administrators to bypass**, and allow deployments from `main` only.
3. In that environment, add the secret `ALERT_EMAIL` and the variable `AWS_DEPLOY_ROLE_ARN` (printed by step 1).

## Later

- **Update the backend or word lists:** merge the change into `main` and approve the deploy, or run the deploy command again. The new version replaces the old one only once it is healthy; otherwise AWS goes back by itself. The database changes made by migrations are not undone, so keep migrations compatible with the previous version.
- **Read the logs:** CloudWatch → Log groups → the one starting `WordApp-Logs`.
- **Add content through the API:** the admin key is in Secrets Manager, under the name in `AdminKeySecretName`.
- **Before a big launch:** Cognito's built-in email sender has a low daily limit. Connect the user pool to Amazon SES, or sign-up codes stop arriving when it is reached.
- **Don't delete the stack.** Its API address is built into every installed app, and a new stack gets a new address. Deletion protection is on for that reason.
