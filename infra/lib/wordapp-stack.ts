import * as path from "node:path";
import { CfnOutput, Duration, RemovalPolicy, Stack, StackProps } from "aws-cdk-lib";
import * as apigw from "aws-cdk-lib/aws-apigatewayv2";
import { HttpServiceDiscoveryIntegration } from "aws-cdk-lib/aws-apigatewayv2-integrations";
import * as budgets from "aws-cdk-lib/aws-budgets";
import * as cognito from "aws-cdk-lib/aws-cognito";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import { Platform } from "aws-cdk-lib/aws-ecr-assets";
import * as ecs from "aws-cdk-lib/aws-ecs";
import * as logs from "aws-cdk-lib/aws-logs";
import * as rds from "aws-cdk-lib/aws-rds";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as secrets from "aws-cdk-lib/aws-secretsmanager";
import * as servicediscovery from "aws-cdk-lib/aws-servicediscovery";
import { Construct } from "constructs";

const PORT = 8000;
const DB_PORT = 5432;

export interface WordAppStackProps extends StackProps {
  /** Gets an email when the month's bill is heading past the budget. */
  alertEmail?: string;
}

/**
 * phone -> API Gateway (HTTPS) -> private link -> container -> PostgreSQL
 *   \-> Cognito (sign-in)                             \-> S3 (profile photos)
 */
export class WordAppStack extends Stack {
  constructor(scope: Construct, id: string, props: WordAppStackProps) {
    super(scope, id, props);

    // --- Network -----------------------------------------------------------
    // The container sits in a public subnet so it can reach AWS services
    // without a NAT gateway (about $32 a month). Its firewall below still
    // refuses all traffic from the internet. The database has no route out.
    const vpc = new ec2.Vpc(this, "Vpc", {
      maxAzs: 2,
      natGateways: 0,
      subnetConfiguration: [
        { name: "app", subnetType: ec2.SubnetType.PUBLIC },
        { name: "db", subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
      ],
    });

    // Each firewall accepts only the step before it: link -> app -> database.
    const linkFirewall = new ec2.SecurityGroup(this, "LinkFirewall", {
      vpc,
      allowAllOutbound: false,
    });
    const appFirewall = new ec2.SecurityGroup(this, "AppFirewall", { vpc });
    const dbFirewall = new ec2.SecurityGroup(this, "DbFirewall", {
      vpc,
      allowAllOutbound: false,
    });
    linkFirewall.connections.allowTo(appFirewall, ec2.Port.tcp(PORT));
    dbFirewall.connections.allowFrom(appFirewall, ec2.Port.tcp(DB_PORT));

    // --- Sign-in -----------------------------------------------------------
    const users = new cognito.UserPool(this, "Users", {
      selfSignUpEnabled: true,
      signInAliases: { email: true },
      signInCaseSensitive: false,
      autoVerify: { email: true },
      // A new email address only takes over once its owner confirms it.
      keepOriginal: { email: true },
      passwordPolicy: {
        minLength: 8,
        requireLowercase: true,
        requireUppercase: true,
        requireDigits: true,
        requireSymbols: false,
      },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      userVerification: {
        emailSubject: "Your WordApp code",
        emailBody: "Your WordApp code is {####}",
      },
      deletionProtection: true,
      removalPolicy: RemovalPolicy.RETAIN,
    });

    const appClient = users.addClient("App", {
      // No secret: anything shipped inside an app can be read out of it.
      generateSecret: false,
      authFlows: { userPassword: true },
      disableOAuth: true,
      // Don't reveal whether an email address has an account.
      preventUserExistenceErrors: true,
      accessTokenValidity: Duration.hours(1),
      refreshTokenValidity: Duration.days(90),
      enableTokenRevocation: true,
    });

    // --- Storage -----------------------------------------------------------
    const database = new rds.DatabaseInstance(this, "Database", {
      engine: rds.DatabaseInstanceEngine.postgres({
        version: rds.PostgresEngineVersion.VER_16,
      }),
      instanceType: ec2.InstanceType.of(
        ec2.InstanceClass.T4G,
        ec2.InstanceSize.MICRO,
      ),
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
      securityGroups: [dbFirewall],
      databaseName: "wordapp",
      // AWS makes up the password; no person ever needs to see it.
      credentials: rds.Credentials.fromGeneratedSecret("wordapp"),
      allocatedStorage: 20,
      storageType: rds.StorageType.GP3,
      storageEncrypted: true,
      backupRetention: Duration.days(7),
      deletionProtection: true,
      removalPolicy: RemovalPolicy.SNAPSHOT,
    });

    const photos = new s3.Bucket(this, "Photos", {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.RETAIN,
    });

    const adminKey = new secrets.Secret(this, "AdminKey", {
      description: "WordApp X-Admin-Key: allows adding and changing content",
      generateSecretString: { passwordLength: 40, excludePunctuation: true },
    });

    // --- Backend -----------------------------------------------------------
    const cluster = new ecs.Cluster(this, "Cluster", { vpc });
    const task = new ecs.FargateTaskDefinition(this, "Task", {
      cpu: 256,
      memoryLimitMiB: 1024,
      runtimePlatform: {
        cpuArchitecture: ecs.CpuArchitecture.ARM64, // 20% cheaper than Intel
        operatingSystemFamily: ecs.OperatingSystemFamily.LINUX,
      },
    });
    photos.grantRead(task.taskRole, "photos/*");
    photos.grantPut(task.taskRole, "photos/*");
    photos.grantDelete(task.taskRole, "photos/*");

    const container = task.addContainer("api", {
      image: ecs.ContainerImage.fromAsset(
        path.join(__dirname, "../../backend"),
        { platform: Platform.LINUX_ARM64 },
      ),
      portMappings: [{ containerPort: PORT }],
      environment: {
        ENV: "production",
        PORT: String(PORT),
        DB_HOST: database.dbInstanceEndpointAddress,
        DB_NAME: "wordapp",
        PHOTOS_BUCKET: photos.bucketName,
        COGNITO_USER_POOL_ID: users.userPoolId,
        COGNITO_CLIENT_ID: appClient.userPoolClientId,
        // The websites that may call the API. The phone apps don't need this.
        ALLOWED_ORIGINS:
          "https://wordheist.luiscedeno.me,https://wordapp.nverk.me",
        // Only API Gateway can reach the container, and AWS doesn't document
        // which Host header it sends, so checking it here could block everyone.
        ALLOWED_HOSTS: "*",
      },
      secrets: {
        DB_USER: ecs.Secret.fromSecretsManager(database.secret!, "username"),
        DB_PASSWORD: ecs.Secret.fromSecretsManager(database.secret!, "password"),
        ADMIN_API_KEY: ecs.Secret.fromSecretsManager(adminKey),
      },
      logging: ecs.LogDrivers.awsLogs({
        streamPrefix: "api",
        logGroup: new logs.LogGroup(this, "Logs", {
          retention: logs.RetentionDays.ONE_MONTH,
          removalPolicy: RemovalPolicy.DESTROY,
        }),
      }),
      healthCheck: {
        command: [
          "CMD",
          "python",
          "-c",
          `import urllib.request as r; r.urlopen('http://127.0.0.1:${PORT}/', timeout=4)`,
        ],
        interval: Duration.seconds(30),
        timeout: Duration.seconds(5),
        startPeriod: Duration.minutes(3), // time for migrations and word lists
      },
    });

    const service = new ecs.FargateService(this, "Service", {
      cluster,
      taskDefinition: task,
      desiredCount: 1,
      assignPublicIp: true,
      vpcSubnets: { subnetType: ec2.SubnetType.PUBLIC },
      securityGroups: [appFirewall],
      // Start the new version, wait until it's healthy, then stop the old one.
      minHealthyPercent: 100,
      maxHealthyPercent: 200,
      // If the new version never gets healthy, go back to the old one.
      circuitBreaker: { rollback: true },
      cloudMapOptions: {
        cloudMapNamespace: new servicediscovery.PrivateDnsNamespace(
          this,
          "Namespace",
          { name: "wordapp.internal", vpc },
        ),
        name: "api",
        container,
        containerPort: PORT,
        // API Gateway reads the port from the SRV record.
        dnsRecordType: servicediscovery.DnsRecordType.SRV,
        dnsTtl: Duration.seconds(10),
      },
    });
    service.node.addDependency(database);

    // --- Public address ----------------------------------------------------
    const link = new apigw.VpcLink(this, "Link", {
      vpc,
      subnets: { subnetType: ec2.SubnetType.PUBLIC },
      securityGroups: [linkFirewall],
    });
    const api = new apigw.HttpApi(this, "Api", {
      apiName: "wordapp",
      createDefaultStage: false,
      defaultIntegration: new HttpServiceDiscoveryIntegration(
        "Backend",
        service.cloudMapService!,
        { vpcLink: link },
      ),
    });
    new apigw.HttpStage(this, "Stage", {
      httpApi: api,
      stageName: "$default",
      autoDeploy: true,
      // A cap on requests, so a flood can't run up the bill.
      throttle: { rateLimit: 50, burstLimit: 100 },
    });

    // --- Cost alarm --------------------------------------------------------
    if (props.alertEmail) {
      const tellMe = (notificationType: string, threshold: number) => ({
        notification: {
          notificationType,
          threshold,
          comparisonOperator: "GREATER_THAN",
          thresholdType: "PERCENTAGE",
        },
        subscribers: [{ subscriptionType: "EMAIL", address: props.alertEmail! }],
      });
      new budgets.CfnBudget(this, "Budget", {
        budget: {
          budgetType: "COST",
          timeUnit: "MONTHLY",
          budgetLimit: { amount: 40, unit: "USD" },
          // Count spending before credits, or no warning comes until they run out.
          costTypes: { includeCredit: false },
        },
        notificationsWithSubscribers: [
          tellMe("ACTUAL", 80),
          tellMe("FORECASTED", 100),
        ],
      });
    }

    // --- Values the app needs (all safe to publish) ------------------------
    const output = (name: string, value: string) =>
      new CfnOutput(this, name, { value });
    output("ApiUrl", `${api.apiEndpoint}/api/v1`);
    output("CognitoRegion", this.region);
    output("CognitoClientId", appClient.userPoolClientId);
    output("PrivacyPolicyUrl", `${api.apiEndpoint}/privacy-policy`);
    output("AdminKeySecretName", adminKey.secretName);
  }
}
