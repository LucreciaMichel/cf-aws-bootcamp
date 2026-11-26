import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from "aws-cdk-lib";
import { Architecture, FunctionUrlAuthType, Runtime } from "aws-cdk-lib/aws-lambda";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import { LogGroup, RetentionDays } from "aws-cdk-lib/aws-logs";
import type { Construct } from "constructs";
import { fileURLToPath } from "node:url";

export class StudyNotesClass3Stack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    // Log group explícito: con retención corta y borrado al destruir el stack
    // (si no, los logs quedan huérfanos y acumulando costo).
    const logGroup = new LogGroup(this, "HealthLogs", {
      retention: RetentionDays.ONE_WEEK,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    // CDK crea un rol de ejecución con solo permisos para escribir logs.
    const health = new NodejsFunction(this, "Health", {
      entry: fileURLToPath(new URL("../lambda/health.ts", import.meta.url)),
      runtime: Runtime.NODEJS_22_X,
      architecture: Architecture.ARM_64, // más barato que x86 por ms
      memorySize: 128,
      timeout: Duration.seconds(5),
      logGroup,
      environment: { SERVICE: "studynotes", CLASS_NUMBER: "3" },
    });

    // ⚠️ Pública a propósito: es un health check sin datos de usuarios.
    // En la clase 6 las rutas con datos llevarán autenticación.
    const url = health.addFunctionUrl({ authType: FunctionUrlAuthType.NONE });

    new CfnOutput(this, "HealthUrl", { value: url.url });
  }
}
