import { CfnOutput, Duration, Stack, StackProps } from "aws-cdk-lib";
import * as iam from "aws-cdk-lib/aws-iam";
import { Construct } from "constructs";

const GITHUB = "token.actions.githubusercontent.com";

/**
 * Lets GitHub Actions deploy without a stored AWS key: GitHub proves which
 * repo, branch and environment a job runs in, and AWS answers with a login
 * that expires within the hour.
 */
export class DeployAccessStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const github = new iam.OidcProviderNative(this, "GitHub", {
      url: `https://${GITHUB}`,
      clientIds: ["sts.amazonaws.com"],
    });

    const role = new iam.Role(this, "Role", {
      description: "Used by .github/workflows/deploy.yml in WordlyCo/wordapp",
      maxSessionDuration: Duration.hours(1),
      assumedBy: new iam.WebIdentityPrincipal(github.oidcProviderArn, {
        StringEquals: {
          [`${GITHUB}:aud`]: "sts.amazonaws.com",
          // The "aws" environment waits for a person to approve each deploy.
          [`${GITHUB}:sub`]: "repo:WordlyCo/wordapp:environment:aws",
          [`${GITHUB}:ref`]: "refs/heads/main",
          // The repo's permanent number: its name could be reused by others.
          [`${GITHUB}:repository_id`]: "881685316",
        },
      }),
    });

    // The same rights as deploying by hand: only CDK's own deploy roles.
    role.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: ["sts:AssumeRole"],
        resources: [
          `arn:aws:iam::${this.account}:role/cdk-hnb659fds-*-${this.account}-${this.region}`,
        ],
      }),
    );

    new CfnOutput(this, "DeployRoleArn", { value: role.roleArn });
  }
}
