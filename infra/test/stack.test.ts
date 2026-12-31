import assert from "node:assert/strict";
import { test } from "node:test";
import { App } from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";
import { WordAppStack } from "../lib/wordapp-stack";

const build = (alertEmail?: string) =>
  Template.fromStack(new WordAppStack(new App(), "Test", { alertEmail }));
const template = build();

test("nothing accepts traffic from the whole internet", () => {
  const groups = template.findResources("AWS::EC2::SecurityGroup");
  for (const group of Object.values(groups))
    assert.equal(group.Properties.SecurityGroupIngress, undefined);
  const rules = Object.values(
    template.findResources("AWS::EC2::SecurityGroupIngress"),
  ).map((rule) => rule.Properties);
  assert.deepEqual(rules.map((rule) => rule.FromPort).sort(), [5432, 8000]);
  for (const rule of rules) {
    assert.ok(rule.SourceSecurityGroupId);
    assert.equal(rule.CidrIp, undefined);
  }
});

test("the database is private, encrypted, backed up and hard to delete", () => {
  template.hasResource("AWS::RDS::DBInstance", {
    DeletionPolicy: "Snapshot",
    Properties: {
      PubliclyAccessible: false,
      StorageEncrypted: true,
      BackupRetentionPeriod: 7,
      DeletionProtection: true,
    },
  });
});

test("nothing expensive slips in", () => {
  template.resourceCountIs("AWS::EC2::NatGateway", 0);
  template.resourceCountIs("AWS::ElasticLoadBalancingV2::LoadBalancer", 0);
  template.hasResourceProperties("AWS::RDS::DBInstance", {
    DBInstanceClass: "db.t4g.micro",
    AllocatedStorage: "20",
    MultiAZ: Match.absent(),
  });
  template.hasResourceProperties("AWS::ECS::TaskDefinition", {
    Cpu: "256",
    Memory: "1024",
    RuntimePlatform: { CpuArchitecture: "ARM64" },
  });
  template.hasResourceProperties("AWS::ECS::Service", { DesiredCount: 1 });
});

test("passwords and keys come from Secrets Manager, not plain settings", () => {
  const [task] = Object.values(
    template.findResources("AWS::ECS::TaskDefinition"),
  );
  const [container] = task.Properties.ContainerDefinitions;
  const names = (items: { Name: string }[]) => items.map((i) => i.Name).sort();
  assert.deepEqual(names(container.Secrets), [
    "ADMIN_API_KEY",
    "DB_PASSWORD",
    "DB_USER",
  ]);
  assert.deepEqual(names(container.Environment), [
    "ALLOWED_HOSTS",
    "ALLOWED_ORIGINS",
    "COGNITO_CLIENT_ID",
    "COGNITO_USER_POOL_ID",
    "DB_HOST",
    "DB_NAME",
    "ENV",
    "PHOTOS_BUCKET",
    "PORT",
  ]);
});

test("photos and user accounts are protected", () => {
  template.hasResource("AWS::S3::Bucket", {
    DeletionPolicy: "Retain",
    Properties: {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      },
    },
  });
  template.hasResource("AWS::Cognito::UserPool", {
    DeletionPolicy: "Retain",
    Properties: {
      DeletionProtection: "ACTIVE",
      AutoVerifiedAttributes: ["email"],
      UsernameAttributes: ["email"],
    },
  });
});

test("API Gateway can find the container's port, and requests are capped", () => {
  template.hasResourceProperties("AWS::ServiceDiscovery::Service", {
    DnsConfig: { DnsRecords: [{ Type: "SRV", TTL: 10 }] },
  });
  template.hasResourceProperties("AWS::ApiGatewayV2::Stage", {
    StageName: "$default",
    DefaultRouteSettings: {
      ThrottlingRateLimit: 50,
      ThrottlingBurstLimit: 100,
    },
  });
});

test("the cost alarm exists only when an email is given", () => {
  template.resourceCountIs("AWS::Budgets::Budget", 0);
  build("me@example.com").resourceCountIs("AWS::Budgets::Budget", 1);
});

test("the cost alarm counts spending before credits", () => {
  build("me@example.com").hasResourceProperties("AWS::Budgets::Budget", {
    Budget: { CostTypes: { IncludeCredit: false } },
  });
});
