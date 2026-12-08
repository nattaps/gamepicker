const MAX_GAMES = 500;

const DEFAULT_STORE = {
  games: [],
  settings: { name: 'مكتبة ألعاب PS4', whatsapp: '', currency: 'د.ع' },
};

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

const text = (value, max) => String(value ?? '').trim().slice(0, max);

function cleanStore(input) {
  const games = Array.isArray(input?.games) ? input.games : [];
  const settings = input?.settings && typeof input.settings === 'object' ? input.settings : {};

  return {
    games: games.slice(0, MAX_GAMES).map((game, index) => {
      const price = Number(game?.price);
      return {
        id: text(game?.id, 64) || `g${index + 1}`,
        title: text(game?.title, 120),
        price: Number.isFinite(price) && price >= 0 ? Math.round(price * 100) / 100 : 0,
        category: text(game?.category, 60),
        drive: text(game?.drive, 60),
        image: text(game?.image, 500),
      };
    }).filter((game) => game.title),
    settings: {
      name: text(settings.name, 120) || DEFAULT_STORE.settings.name,
      whatsapp: text(settings.whatsapp, 30),
      currency: text(settings.currency, 10) || DEFAULT_STORE.settings.currency,
    },
  };
}

// Customers must never see the hard-drive column; it only travels in the order message.
const publicView = (data) => ({
  settings: data.settings,
  games: data.games.map(({ id, title, price, category, image, drive }) => ({ id, title, price, category, image, drive })),
});

async function readStore(env) {
  const row = await env.DB.prepare('SELECT data FROM store WHERE id = 1').first();
  if (!row?.data) return DEFAULT_STORE;
  try {
    return cleanStore(JSON.parse(row.data));
  } catch {
    return DEFAULT_STORE;
  }
}

function isAdmin(request, env) {
  return Boolean(env.ADMIN_PIN) && (request.headers.get('x-admin-pin') || '') === env.ADMIN_PIN;
}

const telegramReady = (env) => Boolean(
  String(env.TELEGRAM_BOT_TOKEN || '').trim() && String(env.TELEGRAM_CHAT_ID || '').trim()
);

export async function onRequestGet({ request, env }) {
  try {
    const provided = request.headers.get('x-admin-pin');
    if (provided !== null && !isAdmin(request, env)) {
      return json({ error: 'unauthorized' }, 401);
    }
    const data = await readStore(env);
    return json({
      ...(provided !== null ? data : publicView(data)),
      telegram: telegramReady(env),
    });
  } catch {
    return json({ error: 'db', message: 'قاعدة البيانات غير مربوطة (DB).' }, 500);
  }
}

export async function onRequestPut({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: 'unauthorized' }, 401);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'bad-json' }, 400);
  }

  try {
    const data = cleanStore(body);
    await env.DB.prepare(
      'INSERT INTO store (id, data) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data'
    ).bind(JSON.stringify(data)).run();
    return json(data);
  } catch {
    return json({ error: 'db', message: 'تعذّر الحفظ في قاعدة البيانات.' }, 500);
  }
}
