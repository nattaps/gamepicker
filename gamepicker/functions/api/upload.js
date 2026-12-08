const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

const MAX_BASE64 = 500000;

export async function onRequestPost({ request, env }) {
  if (!env.ADMIN_PIN || (request.headers.get('x-admin-pin') || '') !== env.ADMIN_PIN) {
    return json({ error: 'unauthorized' }, 401);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'bad-json' }, 400);
  }

  const match = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(String(body?.data || ''));
  if (!match) return json({ error: 'bad-image' }, 400);
  if (match[2].length > MAX_BASE64) return json({ error: 'too-big' }, 413);

  const id = crypto.randomUUID();
  try {
    // Created on first upload so an existing database needs no manual SQL step.
    // shortcut: unused cover rows are never deleted; add cleanup if storage grows.
    await env.DB.prepare(
      'CREATE TABLE IF NOT EXISTS cover_images (id TEXT PRIMARY KEY, mime TEXT NOT NULL, data TEXT NOT NULL)'
    ).run();
    await env.DB.prepare('INSERT INTO cover_images (id, mime, data) VALUES (?, ?, ?)')
      .bind(id, match[1], match[2]).run();
    return json({ url: `/api/image?id=${id}` });
  } catch {
    return json({ error: 'db' }, 500);
  }
}
