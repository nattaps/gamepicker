const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

const text = (value, max) => String(value ?? '').trim().slice(0, max);
const money = (amount, currency) => `${Number(amount || 0).toLocaleString('en-US')} ${currency || 'د.ع'}`;

// Price and title come from the saved store, never from the request.
export async function onRequestPost({ request, env }) {
  const token = String(env.TELEGRAM_BOT_TOKEN || '').trim();
  if (!token) return json({ error: 'telegram-not-configured' }, 503);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'bad-json' }, 400);
  }

  const wanted = new Map();
  for (const item of Array.isArray(body?.items) ? body.items.slice(0, 100) : []) {
    const id = text(item?.id, 64);
    const qty = Math.floor(Number(item?.qty));
    if (id && Number.isFinite(qty) && qty > 0) wanted.set(id, Math.min(99, qty));
  }

  let store;
  try {
    const row = await env.DB.prepare('SELECT data FROM store WHERE id = 1').first();
    store = row?.data ? JSON.parse(row.data) : { games: [], settings: {} };
  } catch {
    return json({ error: 'db' }, 500);
  }

  const currency = store.settings?.currency || 'د.ع';

  // Main owner chat plus any extra IDs saved from the owner page.
  const chatIds = [...new Set([
    ...String(env.TELEGRAM_CHAT_ID || '').split(/[\s,]+/),
    ...String(store.settings?.telegramIds || '').split(/[\s,]+/),
  ].map((id) => id.trim()).filter((id) => /^-?\d+$/.test(id)))];
  if (!chatIds.length) return json({ error: 'telegram-not-configured' }, 503);

  const lines = (Array.isArray(store.games) ? store.games : [])
    .filter((game) => wanted.has(game.id))
    .map((game) => {
      const qty = wanted.get(game.id);
      return { title: text(game.title, 120), qty, total: Number(game.price) * qty, drive: text(game.drive, 60) };
    });

  if (!lines.length) return json({ error: 'empty' }, 400);

  const customer = text(body?.customer, 60);
  const phone = text(body?.phone, 30);
  const message = [
    `طلب جديد من ${text(store.settings?.name, 120) || 'المحل'}`,
    ...(customer ? [`الزبون: ${customer}`] : []),
    ...(phone ? [`الهاتف: ${phone}`] : []),
    '',
    ...lines.map((line) => `• ${line.title} × ${line.qty} = ${money(line.total, currency)}${line.drive ? ` — ${line.drive}` : ''}`),
    '',
    `المجموع: ${money(lines.reduce((sum, line) => sum + line.total, 0), currency)}`,
  ].join('\n').slice(0, 4000);

  try {
    // shortcut: no per-visitor throttle; add Turnstile or a D1 counter if the bot gets spammed.
    const results = await Promise.all(chatIds.map((chatId) =>
      fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text: message, disable_web_page_preview: true }),
      }).then((r) => r.ok).catch(() => false)
    ));
    // One bad ID must not make the customer retry (and duplicate the order).
    if (!results.some(Boolean)) return json({ error: 'telegram-failed' }, 502);
  } catch {
    return json({ error: 'telegram-failed' }, 502);
  }

  return json({ ok: true });
}
