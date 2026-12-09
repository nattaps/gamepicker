const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

const text = (value, max) => String(value ?? '').trim().slice(0, max);
const money = (amount, currency) => `${Number(amount || 0).toLocaleString('en-US')} ${currency || 'د.ع'}`;

// Price and title come from the saved store, never from the request.
export async function onRequestPost({ request, env, waitUntil }) {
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
  ].map((id) => id.trim()).filter(Boolean))];
  if (!chatIds.length) return json({ error: 'telegram-not-configured' }, 503);

  const lines = (Array.isArray(store.games) ? store.games : [])
    .filter((game) => wanted.has(game.id))
    .map((game) => {
      const qty = wanted.get(game.id);
      return { title: text(game.title, 120), qty, total: Number(game.price) * qty, drive: text(game.drive, 60) };
    });

  if (!lines.length) return json({ error: 'empty' }, 400);

  const customer = text(body?.customer, 60);
  if (!customer) return json({ error: 'name-required' }, 400);
  const phone = text(body?.phone, 30);
  const note = text(body?.note, 300);
  const message = [
    `طلب جديد من ${text(store.settings?.name, 120) || 'المحل'}`,
    `الزبون: ${customer}`,
    ...(phone ? [`الهاتف: ${phone}`] : []),
    ...(note ? [`ملاحظة: ${note}`] : []),
    '',
    ...lines.map((line) => `• ${line.title} × ${line.qty} = ${money(line.total, currency)}${line.drive ? ` — ${line.drive}` : ''}`),
    '',
    `المجموع: ${money(lines.reduce((sum, line) => sum + line.total, 0), currency)}`,
  ].join('\n').slice(0, 4000);

  // shortcut: Telegram is called in the background after 1.2s so a slow API
  // never keeps the customer waiting; add a retry queue if delivery must be exact.
  const sent = Promise.all(chatIds.map((chatId) =>
    fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: message, disable_web_page_preview: true }),
    }).then((r) => r.ok).catch(() => false)
  )).then((results) => results.some(Boolean));

  // No background slot available: wait for Telegram so the order is not lost.
  if (typeof waitUntil !== 'function') {
    return (await sent) ? json({ ok: true }) : json({ error: 'telegram-failed' }, 502);
  }

  let timer;
  const outcome = await Promise.race([
    sent,
    new Promise((resolve) => { timer = setTimeout(() => resolve('timeout'), 1200); }),
  ]);
  clearTimeout(timer);

  // Slow Telegram keeps sending after the customer gets the answer; a bad ID
  // must not make them retry and duplicate the order.
  if (outcome === 'timeout') waitUntil(sent.catch(() => {}));
  else if (!outcome) return json({ error: 'telegram-failed' }, 502);

  return json({ ok: true });
}
