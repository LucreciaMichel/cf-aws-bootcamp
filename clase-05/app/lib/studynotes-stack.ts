import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from "aws-cdk-lib";
import { CorsHttpMethod, HttpApi, HttpMethod } from "aws-cdk-lib/aws-apigatewayv2";
import { HttpLambdaIntegration } from "aws-cdk-lib/aws-apigatewayv2-integrations";
import { AttributeType, Billing, TableV2 } from "aws-cdk-lib/aws-dynamodb";
import { Architecture, Runtime } from "aws-cdk-lib/aws-lambda";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import { LogGroup, RetentionDays } from "aws-cdk-lib/aws-logs";
import { BlockPublicAccess, Bucket, BucketEncryption, HttpMethods } from "aws-cdk-lib/aws-s3";
import type { Construct } from "constructs";
import { fileURLToPath } from "node:url";

export class StudyNotesClass5Stack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    // ── Base de datos: DynamoDB, una sola tabla, pago por petición ──────────
    const table = new TableV2(this, "Notes", {
      partitionKey: { name: "PK", type: AttributeType.STRING },
      sortKey: { name: "SK", type: AttributeType.STRING },
      billing: Billing.onDemand(), // $0 sin tráfico; sin capacidad que adivinar
      removalPolicy: RemovalPolicy.DESTROY, // bootcamp: cdk destroy deja todo limpio
      // En producción: pointInTimeRecoverySpecification + RemovalPolicy.RETAIN
    });

    // ── Archivos: S3 privado; los navegadores suben con URL prefirmada ──────
    const attachments = new Bucket(this, "Attachments", {
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL, // nada público, nunca
      encryption: BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      cors: [
        {
          // Para el frontend de la clase 6. Ahí cambiaremos "*" por el dominio real.
          allowedMethods: [HttpMethods.PUT, HttpMethods.GET],
          allowedOrigins: ["*"],
          allowedHeaders: ["*"],
          maxAge: 3000,
        },
      ],
      lifecycleRules: [{ abortIncompleteMultipartUploadAfter: Duration.days(1) }],
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true, // vacía el bucket al hacer cdk destroy
    });

    // ── Cómputo: una Lambda para toda la API (viene de la clase 4) ───────────
    const logGroup = new LogGroup(this, "ApiLogs", {
      retention: RetentionDays.ONE_WEEK,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const api = new NodejsFunction(this, "Api", {
      entry: fileURLToPath(new URL("../lambda/api.ts", import.meta.url)),
      runtime: Runtime.NODEJS_22_X,
      architecture: Architecture.ARM_64,
      memorySize: 256,
      timeout: Duration.seconds(10),
      logGroup,
      environment: {
        TABLE_NAME: table.tableName,
        BUCKET_NAME: attachments.bucketName,
      },
    });

    // Mínimo privilegio: solo esta tabla y este bucket, solo lo que la API usa.
    table.grantReadWriteData(api);
    attachments.grantPut(api); // firmar URLs de subida
    attachments.grantRead(api); // firmar URLs de descarga
    attachments.grantDelete(api); // borrar los archivos al borrar una nota

    // ── API HTTP ─────────────────────────────────────────────────────────────
    const http = new HttpApi(this, "Http", {
      corsPreflight: {
        allowOrigins: ["*"],
        allowMethods: [CorsHttpMethod.ANY],
        allowHeaders: ["content-type", "x-user-id"],
      },
    });
    const integracion = new HttpLambdaIntegration("ApiIntegration", api);

    const rutas: [string, HttpMethod[]][] = [
      ["/health", [HttpMethod.GET]],
      ["/notes", [HttpMethod.GET, HttpMethod.POST]],
      ["/notes/{id}", [HttpMethod.GET, HttpMethod.DELETE]],
      ["/notes/{id}/attachments", [HttpMethod.POST]],
    ];
    for (const [path, methods] of rutas) {
      http.addRoutes({ path, methods, integration: integracion });
    }

    new CfnOutput(this, "ApiUrl", { value: http.apiEndpoint });
    new CfnOutput(this, "TableName", { value: table.tableName });
    new CfnOutput(this, "BucketName", { value: attachments.bucketName });
  }
}
