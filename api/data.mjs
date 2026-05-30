import { json, readAll } from "./_db.mjs";

export default async function handler(request, response) {
  if (request.method !== "GET") {
    json(response, 405, { error: "Method not allowed" });
    return;
  }

  try {
    json(response, 200, await readAll());
  } catch (error) {
    json(response, 500, { error: error.message });
  }
}
