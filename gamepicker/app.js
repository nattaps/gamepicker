const CART_KEY = 'ps4_cart';
const NAME_KEY = 'ps4_name';
const PHONE_KEY = 'ps4_phone';
const state = { games: [], settings: {}, cart: readCart(), query: '', category: '', telegram: false };

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

function readCart() {
  try {
    const value = JSON.parse(localStorage.getItem(CART_KEY));
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function writeCart() {
  try { localStorage.setItem(CART_KEY, JSON.stringify(state.cart)); } catch {}
}

function saveLocal(key, value) {
  try { localStorage.setItem(key, value); } catch {}
}

function visibleGames() {
  const query = state.query.trim().toLowerCase();
  return state.games.filter((game) =>
    (!state.category || game.category === state.category) &&
    (!query || game.title.toLowerCase().includes(query))
  );
}

function renderCategoryOptions() {
  const counts = new Map();
  for (const game of state.games) {
    if (game.category) counts.set(game.category, (counts.get(game.category) || 0) + 1);
  }
  const categories = [...counts.keys()].sort((a, b) => a.localeCompare(b, 'ar'));
  $('#category').innerHTML = ['<option value="">كل التصنيفات</option>']
    .concat(categories.map((c) => `<option value="${esc(c)}">${esc(c)} (${counts.get(c)})</option>`))
    .join('');
}

function renderGames() {
  const games = visibleGames();
  $('#games').innerHTML = games.length
    ? games.map((game) => `
      <article class="game-card">
        <div class="cover-wrap">${game.image ? `<img src="${esc(Lib.thumb(game.image))}" alt="${esc(game.title)}" loading="lazy" decoding="async" onerror="this.remove()">` : ''}</div>
        <div class="game-info">
          <h3>${esc(game.title)}</h3>
          <small>${esc(game.category)}</small>
          <strong>${Lib.money(game.price, state.settings.currency)}</strong>
          <button class="add-btn" type="button" data-add="${esc(game.id)}">إضافة للسلة +</button>
        </div>
      </article>`).join('')
    : '<div class="empty">ما موجود ألعاب مطابقة.</div>';
}

function renderCart() {
  const lines = Lib.cartLines(state.cart, state.games);
  const count = lines.reduce((sum, line) => sum + line.qty, 0);
  const total = Lib.cartTotal(state.cart, state.games);
  const label = count ? `${count} ${count === 1 ? 'لعبة' : 'ألعاب'}` : 'السلة';

  $('#cart-count').textContent = label;
  $('#fab-count').textContent = label;
  $('#fab-total').textContent = count ? Lib.money(total, state.settings.currency) : '';
  $('#cart-total').textContent = Lib.money(total, state.settings.currency);
  $('#send-order').disabled = !lines.length || !state.telegram;

  $('#cart-items').innerHTML = lines.length
    ? lines.map((line) => `
      <div class="cart-item">
        <div class="cart-thumb">${line.image ? `<img src="${esc(Lib.thumb(line.image))}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : ''}</div>
        <div class="cart-line">
          <span class="cart-title">${esc(line.title)}</span>
          <div class="qty-controls">
            <button type="button" data-dec="${esc(line.id)}" aria-label="تقليل">−</button>
            <b>${line.qty}</b>
            <button type="button" data-inc="${esc(line.id)}" aria-label="زيادة">+</button>
          </div>
        </div>
        <div class="cart-side">
          <strong>${Lib.money(line.lineTotal, state.settings.currency)}</strong>
          <button class="remove-btn" type="button" data-del="${esc(line.id)}">حذف</button>
        </div>
      </div>`).join('')
    : '<p class="muted">ما اخترت أي لعبة بعد.</p>';
}

function setNotice(message, type) {
  const el = $('#notice');
  el.textContent = message;
  el.className = `notice ${type || ''}`;
}

function setCart(open) {
  $('#cart-drawer').classList.toggle('open', open);
  $('#cart-drawer').setAttribute('aria-hidden', String(!open));
  $('#cart-backdrop').classList.toggle('hidden', !open);
  $('#cart-fab').setAttribute('aria-expanded', String(open));
  document.body.style.overflow = open ? 'hidden' : '';
  if (open) setTimeout(() => $('#cart-close').focus(), 0);
  else $('#cart-fab').focus();
}

function addToCart(id) {
  state.cart[id] = (state.cart[id] || 0) + 1;
  writeCart();
  renderCart();

  const fab = $('#cart-fab');
  fab.classList.remove('pulse');
  void fab.offsetWidth;
  fab.classList.add('pulse');
}

function changeQty(id, delta) {
  const next = (state.cart[id] || 0) + delta;
  if (next > 0) state.cart[id] = next;
  else delete state.cart[id];
  writeCart();
  renderCart();
}

async function sendOrder() {
  const items = Lib.cartLines(state.cart, state.games).map((line) => ({ id: line.id, qty: line.qty }));
  if (!items.length) return;

  const customer = $('#customer').value.trim();
  if (!customer) {
    setNotice('اكتب اسمك أولاً حتى نعرف صاحب الطلب.', 'error');
    $('#customer').focus();
    return;
  }

  const button = $('#send-order');
  button.disabled = true;
  button.textContent = 'جارٍ الإرسال...';
  setNotice('', 'hidden');

  try {
    const res = await fetch('/api/order', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ customer, phone: $('#phone').value, note: $('#note').value, items }),
    });
    if (!res.ok) throw new Error(String(res.status));

    state.cart = {};
    writeCart();
    renderCart();
    $('#note').value = '';
    setNotice('وصل طلبك إلى المحل. راح يتواصلون وياك قريباً.', 'success');
  } catch {
    setNotice('تعذّر الإرسال. تحقق من اتصالك وحاول مرة أخرى.', 'error');
  } finally {
    button.textContent = 'إرسال الطلب';
    renderCart();
  }
}

function bindEvents() {
  $('#search').addEventListener('input', (e) => {
    state.query = e.target.value;
    renderGames();
  });

  $('#category').addEventListener('change', (e) => {
    state.category = e.target.value;
    renderGames();
  });

  $('#games').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-add]');
    if (btn) addToCart(btn.dataset.add);
  });

  $('#cart-items').addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.inc) changeQty(btn.dataset.inc, 1);
    if (btn.dataset.dec) changeQty(btn.dataset.dec, -1);
    if (btn.dataset.del) {
      delete state.cart[btn.dataset.del];
      writeCart();
      renderCart();
    }
  });

  $('#cart-fab').addEventListener('click', () => setCart(true));
  $('#cart-close').addEventListener('click', () => setCart(false));
  $('#cart-backdrop').addEventListener('click', () => setCart(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('#cart-drawer').classList.contains('open')) setCart(false);
  });

  $('#send-order').addEventListener('click', sendOrder);

  const name = $('#customer');
  const phone = $('#phone');
  try {
    name.value = localStorage.getItem(NAME_KEY) || '';
    phone.value = localStorage.getItem(PHONE_KEY) || '';
  } catch {}
  name.addEventListener('input', () => saveLocal(NAME_KEY, name.value));
  phone.addEventListener('input', () => saveLocal(PHONE_KEY, phone.value));
  name.addEventListener('input', () => {
    if (name.value.trim()) setNotice('', 'hidden');
  });
}

async function boot() {
  bindEvents();

  try {
    const res = await fetch('/api/games');
    if (!res.ok) throw new Error('http');
    const data = await res.json();
    state.games = Array.isArray(data.games) ? data.games : [];
    state.settings = data.settings || {};
    state.telegram = Boolean(data.telegram);
  } catch {
    $('#games').innerHTML = '<div class="empty">تعذّر تحميل الألعاب. تحقق من الاتصال وحدّث الصفحة.</div>';
    return;
  }

  $('#shop-name').textContent = state.settings.name || 'مكتبة ألعاب PS4';
  document.title = $('#shop-name').textContent;
  if (!state.telegram) $('#order-hint').textContent = 'إرسال الطلبات غير مفعّل حالياً. تواصل مع المحل.';

  const existing = new Set(state.games.map((game) => game.id));
  for (const id of Object.keys(state.cart)) {
    if (!existing.has(id)) delete state.cart[id];
  }
  writeCart();

  renderCategoryOptions();
  renderGames();
  renderCart();
}

boot();
