import { App } from "aws-cdk-lib";
import { WordAppStack } from "../lib/wordapp-stack";

new WordAppStack(new App(), "WordApp", {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    // Ohio costs the same as Virginia, but in Virginia one zone (use1-az3)
    // can't host the private link from API Gateway and the deploy could fail.
    region: "us-east-2",
  },
  // Deleting the stack would change the API address inside every installed app.
  terminationProtection: true,
  alertEmail: process.env.ALERT_EMAIL,
});
