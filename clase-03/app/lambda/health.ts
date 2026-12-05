import type { APIGatewayProxyResultV2 } from "aws-lambda";

export const handler = async (): Promise<APIGatewayProxyResultV2> => {
  const body = {
    ok: true,
    service: process.env.SERVICE ?? "studynotes",
    class: Number(process.env.CLASS_NUMBER ?? 3),
    region: process.env.AWS_REGION ?? "unknown",
    time: new Date().toISOString(),
  };

  console.log(JSON.stringify({ event: "health", ...body }));

  return {
    statusCode: 200,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
};
