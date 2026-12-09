const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

const text = (value, max) => String(value ?? '').trim().slice(0, max);

export async function onRequestPost({ request, env }) {
  if (!env.ADMIN_PIN || (request.headers.get('x-admin-pin') || '') !== env.ADMIN_PIN) {
    return json({ error: 'unauthorized' }, 401);
  }

  const token = String(env.TELEGRAM_BOT_TOKEN || '').trim();
  if (!token) return json({ error: 'telegram-not-configured' }, 503);

  let body = {};
  try {
    body = await request.json();
  } catch {}

  let saved = '';
  try {
    const row = await env.DB.prepare('SELECT data FROM store WHERE id = 1').first();
    if (row?.data) saved = JSON.parse(row.data).settings?.telegramIds || '';
  } catch {}

  // The owner page sends what is currently typed, so a wrong ID is caught before saving.
  const ids = [...new Set([
    ...String(env.TELEGRAM_CHAT_ID || '').split(/[\s,]+/),
    ...String(body?.ids ?? saved).split(/[\s,]+/),
  ].map((id) => id.trim()).filter(Boolean).slice(0, 10))];

  if (!ids.length) return json({ error: 'no-ids' }, 400);

  const results = await Promise.all(ids.map(async (chatId) => {
    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text: 'اختبار من الموقع: إذا وصلت هذه الرسالة فأنت تستلم الطلبات ✅' }),
        signal: AbortSignal.timeout(20000),
      });
      const data = await res.json().catch(() => ({}));
      return { id: text(chatId, 40), ok: res.ok, error: res.ok ? '' : text(data?.description || res.status, 120) };
    } catch (e) {
      return { id: text(chatId, 40), ok: false, error: text(e, 120) };
    }
  }));

  return json({ results });
}
