const CART_KEY = 'ps4_cart';
const NAME_KEY = 'ps4_name';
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

function visibleGames() {
  const query = state.query.trim().toLowerCase();
  return state.games.filter((game) =>
    (!state.category || game.category === state.category) &&
    (!query || game.title.toLowerCase().includes(query))
  );
}

function renderCategoryOptions() {
  const categories = [...new Set(state.games.map((g) => g.category).filter(Boolean))];
  $('#category').innerHTML = ['<option value="">كل التصنيفات</option>']
    .concat(categories.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`))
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

  $('#cart-count').textContent = `${count} ${count === 1 ? 'لعبة' : 'ألعاب'}`;
  $('#cart-total').textContent = Lib.money(Lib.cartTotal(state.cart, state.games), state.settings.currency);
  $('#send-order').disabled = !lines.length;
  $('#send-telegram').disabled = !lines.length;

  $('#cart-items').innerHTML = lines.length
    ? lines.map((line) => `
      <div class="cart-item">
        <span>${esc(line.title)}</span>
        <div class="qty-controls">
          <button type="button" data-dec="${esc(line.id)}" aria-label="تقليل">−</button>
          <b>${line.qty}</b>
          <button type="button" data-inc="${esc(line.id)}" aria-label="زيادة">+</button>
        </div>
        <strong>${Lib.money(line.lineTotal, state.settings.currency)}</strong>
        <button class="remove-btn" type="button" data-del="${esc(line.id)}">حذف</button>
      </div>`).join('')
    : '<p class="muted">ما اخترت أي لعبة بعد.</p>';
}

function setNotice(message, type) {
  const el = $('#notice');
  el.textContent = message;
  el.className = `notice ${type || ''}`;
}

function changeQty(id, delta) {
  const next = (state.cart[id] || 0) + delta;
  if (next > 0) state.cart[id] = next;
  else delete state.cart[id];
  writeCart();
  renderCart();
}

function addToCart(id) {
  state.cart[id] = (state.cart[id] || 0) + 1;
  writeCart();
  renderCart();
  setNotice('أضفنا اللعبة إلى السلة.', 'success');
}

function sendOrder() {
  const text = Lib.orderText(state.cart, state.games, state.settings, $('#customer').value, $('#phone').value);
  if (!text) return;

  const phone = String(state.settings.whatsapp || '').replace(/\D/g, '');
  if (!phone) {
    setNotice('رقم واتساب المحل غير مضبوط. اطلب من صاحب المحل إضافته من صفحة الإدارة.', 'error');
    return;
  }

  setNotice('فتحنا واتساب. أرسل الرسالة لإكمال الطلب.', 'success');
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, '_blank');
}

async function sendTelegram() {
  const items = Lib.cartLines(state.cart, state.games).map((line) => ({ id: line.id, qty: line.qty }));
  if (!items.length) return;

  const button = $('#send-telegram');
  button.disabled = true;
  button.textContent = 'جارٍ الإرسال...';

  try {
    const res = await fetch('/api/order', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ customer: $('#customer').value, phone: $('#phone').value, items }),
    });
    if (!res.ok) throw new Error('failed');
    setNotice('وصل طلبك إلى المحل عبر تيليجرام. راح يتواصلون وياك.', 'success');
  } catch {
    setNotice('تعذّر الإرسال عبر تيليجرام. جرّب واتساب.', 'error');
  } finally {
    button.disabled = !Lib.cartLines(state.cart, state.games).length;
    button.textContent = 'إرسال عبر تيليجرام';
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

  $('#send-order').addEventListener('click', sendOrder);
  $('#send-telegram').addEventListener('click', sendTelegram);

  const name = $('#customer');
  try { name.value = localStorage.getItem(NAME_KEY) || ''; } catch {}
  name.addEventListener('input', () => {
    try { localStorage.setItem(NAME_KEY, name.value); } catch {}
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
  $('#send-telegram').classList.toggle('hidden', !state.telegram);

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
