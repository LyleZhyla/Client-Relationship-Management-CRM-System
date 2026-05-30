import { deleteRecord, ensureSchema, json, tables, updateRecord, upsert } from "./_db.mjs";

async function readPayload(request) {
  if (request.body && typeof request.body === "object") return request.body;
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  if (chunks.length === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export default async function handler(request, response) {
  const url = new URL(request.url, "http://localhost");
  const collection = url.searchParams.get("collection");
  const id = url.searchParams.get("id");

  if (!tables[collection]) {
    json(response, 404, { error: "API route not found" });
    return;
  }

  try {
    await ensureSchema();

    if (request.method === "POST" && !id) {
      json(response, 201, await upsert(collection, await readPayload(request)));
      return;
    }

    if (request.method === "PUT" && id) {
      const record = await updateRecord(collection, id, await readPayload(request));
      json(response, record ? 200 : 404, record || { error: "Record not found" });
      return;
    }

    if (request.method === "DELETE" && id) {
      const deleted = await deleteRecord(collection, id);
      json(response, deleted ? 200 : 404, deleted ? { ok: true } : { error: "Record not found" });
      return;
    }

    json(response, 405, { error: "Method not allowed" });
  } catch (error) {
    json(response, 500, { error: error.message });
  }
}
