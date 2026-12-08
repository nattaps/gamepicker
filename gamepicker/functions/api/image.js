const UUID = /^[a-f0-9-]{36}$/i;

export async function onRequestGet({ request, env }) {
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!UUID.test(id)) return new Response('not found', { status: 404 });

  const cache = typeof caches !== 'undefined' ? caches.default : null;
  if (cache) {
    const hit = await cache.match(request);
    if (hit) return hit;
  }

  let row;
  try {
    row = await env.DB.prepare('SELECT mime, data FROM cover_images WHERE id = ?').bind(id).first();
  } catch {
    return new Response('not found', { status: 404 });
  }
  if (!row) return new Response('not found', { status: 404 });

  const binary = atob(row.data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

  const res = new Response(bytes, {
    headers: {
      'content-type': row.mime,
      'cache-control': 'public, max-age=31536000, immutable',
    },
  });
  if (cache) {
    try { await cache.put(request, res.clone()); } catch {}
  }
  return res;
}
