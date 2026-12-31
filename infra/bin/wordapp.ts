import { App } from "aws-cdk-lib";
import { DeployAccessStack } from "../lib/deploy-access-stack";
import { WordAppStack } from "../lib/wordapp-stack";

const app = new App();
const env = {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  // Ohio costs the same as Virginia, but in Virginia one zone (use1-az3)
  // can't host the private link from API Gateway and the deploy could fail.
  region: "us-east-2",
};

new WordAppStack(app, "WordApp", {
  env,
  // Deleting the stack would change the API address inside every installed app.
  terminationProtection: true,
  alertEmail: process.env.ALERT_EMAIL,
});

// Set up once by hand; see "Deploy from GitHub" in the README.
new DeployAccessStack(app, "WordAppDeployAccess", { env });
