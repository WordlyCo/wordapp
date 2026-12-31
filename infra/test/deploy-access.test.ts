import assert from "node:assert/strict";
import { test } from "node:test";
import { App } from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { DeployAccessStack } from "../lib/deploy-access-stack";

const template = Template.fromStack(new DeployAccessStack(new App(), "Test"));

test("only approved deploys from this repo's main branch can log in", () => {
  const [role] = Object.values(template.findResources("AWS::IAM::Role"));
  const statements = role.Properties.AssumeRolePolicyDocument.Statement;
  assert.equal(statements.length, 1);
  assert.equal(statements[0].Action, "sts:AssumeRoleWithWebIdentity");
  const github = "token.actions.githubusercontent.com";
  assert.deepEqual(statements[0].Condition, {
    StringEquals: {
      [`${github}:aud`]: "sts.amazonaws.com",
      [`${github}:sub`]: "repo:WordlyCo/wordapp:environment:aws",
      [`${github}:ref`]: "refs/heads/main",
      [`${github}:repository_id`]: "881685316",
    },
  });
});

test("the login can only use CDK's deploy roles", () => {
  const policies = Object.values(template.findResources("AWS::IAM::Policy"));
  assert.equal(policies.length, 1);
  const statements = policies[0].Properties.PolicyDocument.Statement;
  assert.equal(statements.length, 1);
  assert.equal(statements[0].Action, "sts:AssumeRole");
  assert.match(JSON.stringify(statements[0].Resource), /role\/cdk-hnb659fds-\*/);
  const [role] = Object.values(template.findResources("AWS::IAM::Role"));
  assert.equal(role.Properties.ManagedPolicyArns, undefined);
});
