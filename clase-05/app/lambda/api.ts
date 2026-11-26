import { DeleteObjectsCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  BatchWriteCommand,
  DynamoDBDocumentClient,
  PutCommand,
  QueryCommand,
} from "@aws-sdk/lib-dynamodb";
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { randomBytes } from "node:crypto";

// Clientes fuera del handler: se reutilizan entre invocaciones (menos latencia).
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const s3 = new S3Client({});
const TABLE_NAME = process.env.TABLE_NAME!;
const BUCKET_NAME = process.env.BUCKET_NAME!;

const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp", "application/pdf", "text/plain"];

// ── Utilidades ───────────────────────────────────────────────────────────────

const json = (statusCode: number, body: unknown): APIGatewayProxyResultV2 => ({
  statusCode,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

/** Id ordenable por fecha: 8 chars de timestamp en base 36 + 4 aleatorios. */
const newId = () =>
  Date.now().toString(36).padStart(8, "0") + randomBytes(3).toString("hex").slice(0, 4);

const VALID_ID = /^[0-9a-z]{12}$/;

/** Nombre de archivo seguro para usarlo como parte de una llave de S3. */
const sanitizeFileName = (name: string) =>
  name.normalize("NFKD").replace(/[^\w.\-]+/g, "_").slice(0, 100);

/**
 * ⚠️ TEMPORAL (clase 5): el usuario viene de un header.
 * En la clase 6 saldrá del token de inicio de sesión y este header desaparece.
 */
const userFrom = (event: APIGatewayProxyEventV2) => {
  const u = event.headers["x-user-id"] ?? "demo";
  return /^[\w-]{1,40}$/.test(u) ? u : "demo";
};

const pk = (userId: string) => `USER#${userId}`;
const noteSk = (id: string) => `NOTE#${id}`;

/** El note y sus attachments comparten prefijo: una sola Query los trae juntos. */
async function getNoteItems(userId: string, id: string) {
  const r = await ddb.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: "PK = :pk AND begins_with(SK, :sk)",
      ExpressionAttributeValues: { ":pk": pk(userId), ":sk": noteSk(id) },
    }),
  );
  return r.Items ?? [];
}

// ── Rutas ────────────────────────────────────────────────────────────────────

async function createNote(userId: string, body: any) {
  if (!body?.title || typeof body.title !== "string") {
    return json(400, { error: "Missing 'title'" });
  }
  const id = newId();
  const item = {
    PK: pk(userId),
    SK: noteSk(id),
    itemType: "note",
    id,
    title: body.title.slice(0, 200),
    content: typeof body.content === "string" ? body.content.slice(0, 20_000) : "",
    tags: Array.isArray(body.tags) ? body.tags.slice(0, 10).map(String) : [],
    createdAt: new Date().toISOString(),
  };
  await ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: item }));
  return json(201, item);
}

async function listNotes(userId: string) {
  const r = await ddb.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: "PK = :pk AND begins_with(SK, :sk)",
      FilterExpression: "itemType = :t",
      ExpressionAttributeValues: { ":pk": pk(userId), ":sk": "NOTE#", ":t": "note" },
      ScanIndexForward: false, // más recientes primero
      Limit: 50,
    }),
  );
  const notes = (r.Items ?? []).map(({ PK, SK, itemType, ...rest }) => rest);
  return json(200, { notes });
}

async function getNote(userId: string, id: string) {
  const items = await getNoteItems(userId, id);
  const note = items.find((i) => i.itemType === "note");
  if (!note) return json(404, { error: "Not found" });

  const attachments = await Promise.all(
    items
      .filter((i) => i.itemType === "attachment")
      .map(async (a) => ({
        name: a.name,
        contentType: a.contentType,
        // URL de descarga temporal: el bucket sigue privado.
        url: await getSignedUrl(s3, new GetObjectCommand({ Bucket: BUCKET_NAME, Key: a.s3Key }), {
          expiresIn: 300,
        }),
      })),
  );
  const { PK, SK, itemType, ...rest } = note;
  return json(200, { ...rest, attachments });
}

async function createAttachment(userId: string, id: string, body: any) {
  const items = await getNoteItems(userId, id);
  if (!items.some((i) => i.itemType === "note")) return json(404, { error: "Not found" });

  const contentType = String(body?.contentType ?? "");
  if (!ALLOWED_TYPES.includes(contentType)) {
    return json(400, { error: `Content type not allowed. Use: ${ALLOWED_TYPES.join(", ")}` });
  }
  const name = sanitizeFileName(String(body?.name ?? "file"));
  const s3Key = `users/${userId}/notes/${id}/${name}`;

  // El navegador sube directo a S3: los bytes nunca pasan por la Lambda.
  const uploadUrl = await getSignedUrl(
    s3,
    new PutObjectCommand({ Bucket: BUCKET_NAME, Key: s3Key, ContentType: contentType }),
    { expiresIn: 300 },
  );

  await ddb.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: {
        PK: pk(userId),
        SK: `${noteSk(id)}#ATT#${name}`,
        itemType: "attachment",
        name,
        contentType,
        s3Key,
        createdAt: new Date().toISOString(),
      },
    }),
  );

  return json(201, {
    uploadUrl,
    method: "PUT",
    headers: { "content-type": contentType },
    expiresInSeconds: 300,
  });
}

async function deleteNote(userId: string, id: string) {
  const items = await getNoteItems(userId, id);
  if (items.length === 0) return json(404, { error: "Not found" });

  const keys = items.filter((i) => i.s3Key).map((i) => ({ Key: i.s3Key as string }));
  if (keys.length > 0) {
    await s3.send(new DeleteObjectsCommand({ Bucket: BUCKET_NAME, Delete: { Objects: keys } }));
  }
  // BatchWrite acepta hasta 25 items por llamada.
  for (let i = 0; i < items.length; i += 25) {
    await ddb.send(
      new BatchWriteCommand({
        RequestItems: {
          [TABLE_NAME]: items
            .slice(i, i + 25)
            .map((it) => ({ DeleteRequest: { Key: { PK: it.PK, SK: it.SK } } })),
        },
      }),
    );
  }
  return { statusCode: 204 };
}

// ── Router ───────────────────────────────────────────────────────────────────

export const handler = async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
  const route = event.routeKey; // p. ej. "GET /notes/{id}"
  const userId = userFrom(event);
  const id = event.pathParameters?.id;

  if (id !== undefined && !VALID_ID.test(id)) return json(400, { error: "Invalid id" });

  let body: unknown = undefined;
  if (event.body) {
    try {
      const raw = event.isBase64Encoded ? Buffer.from(event.body, "base64").toString() : event.body;
      body = JSON.parse(raw);
    } catch {
      return json(400, { error: "Body must be JSON" });
    }
  }

  try {
    switch (route) {
      case "GET /health":
        return json(200, { ok: true, service: "studynotes", class: 5, time: new Date().toISOString() });
      case "POST /notes":
        return await createNote(userId, body);
      case "GET /notes":
        return await listNotes(userId);
      case "GET /notes/{id}":
        return await getNote(userId, id!);
      case "DELETE /notes/{id}":
        return await deleteNote(userId, id!);
      case "POST /notes/{id}/attachments":
        return await createAttachment(userId, id!, body);
      default:
        return json(404, { error: `Route not found: ${route}` });
    }
  } catch (err) {
    console.error(JSON.stringify({ event: "error", route, message: (err as Error).message }));
    return json(500, { error: "Internal error" });
  }
};
