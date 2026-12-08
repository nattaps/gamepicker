const PIN_KEY = 'ps4_pin';
let pin = '';
let games = [];
let settings = {};
let cleanState = '';

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

function setNotice(message, type) {
  const el = $('#notice');
  el.textContent = message;
  el.className = `notice ${type || ''}`;
}

function showLogin(message) {
  $('#admin-panel').classList.add('hidden');
  $('#login-card').classList.remove('hidden');
  $('#login-error').textContent = message || '';
  $('#login-error').classList.toggle('hidden', !message);
}

function showPanel() {
  $('#login-card').classList.add('hidden');
  $('#admin-panel').classList.remove('hidden');
}

async function request(method, body) {
  const res = await fetch('/api/games', {
    method,
    headers: { 'x-admin-pin': pin, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) throw new Error('unauthorized');
  if (!res.ok) throw new Error('failed');
  return res.json();
}

function gameRow(game, open = false, isNew = false) {
  const meta = [Lib.money(game.price, settings.currency), game.drive].filter(Boolean).join(' · ');
  return `
    <details class="edit-game${isNew ? ' is-new' : ''}" data-id="${esc(game.id)}"${open ? ' open' : ''}>
      <summary>
        <span class="game-summary-title">${esc(game.title) || 'لعبة جديدة'}</span>
        <span class="game-summary-meta">${esc(meta)}</span>
      </summary>
      <div class="admin-form">
        <label>اسم اللعبة<input data-f="title" value="${esc(game.title)}" maxlength="120" placeholder="مثال: GTA V"></label>
        <label>السعر<input data-f="price" type="number" min="0" step="any" inputmode="decimal" value="${esc(game.price)}" placeholder="0"></label>
        <label>التصنيف<input data-f="category" list="category-options" value="${esc(game.category)}" maxlength="60" placeholder="مثال: أكشن"></label>
        <label>مكان الهارد<input data-f="drive" list="drive-options" value="${esc(game.drive)}" maxlength="60" placeholder="مثال: هارد 1"></label>
        <label>رابط صورة (اختياري)<input data-f="image" dir="ltr" value="${esc(game.image)}" maxlength="500" placeholder="https://..."></label>
      </div>
      <button class="delete-btn" type="button" data-del>حذف اللعبة</button>
    </details>`;
}

function updateCount() {
  $('#games-count').textContent = `${document.querySelectorAll('.edit-game').length} لعبة`;
}

function renderSuggestions() {
  const options = (field) => [...new Set(games.map((game) => game[field]).filter(Boolean))]
    .map((value) => `<option value="${esc(value)}"></option>`).join('');
  $('#category-options').innerHTML = options('category');
  $('#drive-options').innerHTML = options('drive');
}

function renderGames() {
  $('#games-list').innerHTML = games.length
    ? games.map((game) => gameRow(game)).join('')
    : '<p class="muted empty-games">ما عندك ألعاب بعد. اضغط «إضافة لعبة جديدة».</p>';
  updateCount();
  renderSuggestions();
}

function refreshSummary(row) {
  const value = (field) => row.querySelector(`[data-f="${field}"]`).value;
  const meta = [Lib.money(Number(value('price')) || 0, settings.currency), value('drive').trim()]
    .filter(Boolean).join(' · ');
  row.querySelector('.game-summary-title').textContent = value('title').trim() || 'لعبة جديدة';
  row.querySelector('.game-summary-meta').textContent = meta;
}

function renderSettings() {
  $('#s-name').value = settings.name || '';
  $('#s-whatsapp').value = settings.whatsapp || '';
  $('#s-currency').value = settings.currency || '';
  $('#shop-name').textContent = settings.name || 'مكتبة ألعاب PS4';
}

function collectGames() {
  return [...document.querySelectorAll('.edit-game')].map((row) => {
    const value = (field) => row.querySelector(`[data-f="${field}"]`).value;
    return {
      id: row.dataset.id,
      title: value('title').trim(),
      price: Number(value('price')) || 0,
      category: value('category').trim(),
      drive: value('drive').trim(),
      image: value('image').trim(),
    };
  });
}

function currentState() {
  return JSON.stringify({
    games: collectGames(),
    settings: {
      name: $('#s-name').value.trim(),
      whatsapp: $('#s-whatsapp').value.trim(),
      currency: $('#s-currency').value.trim(),
    },
  });
}

function updateDirty() {
  const dirty = !$('#admin-panel').classList.contains('hidden') && currentState() !== cleanState;
  $('#dirty').classList.toggle('hidden', !dirty);
}

async function unlock() {
  try {
    const data = await request('GET');
    games = data.games || [];
    settings = data.settings || {};
    sessionStorage.setItem(PIN_KEY, pin);
    renderSettings();
    renderGames();
    $('#telegram-status').textContent = data.telegram
      ? 'تيليجرام مضبوط: الزبائن يقدرون يرسلون الطلب مباشرة.'
      : 'تيليجرام غير مضبوط: أضف TELEGRAM_BOT_TOKEN و TELEGRAM_CHAT_ID في Cloudflare (شوف README).';
    cleanState = currentState();
    showPanel();
    updateDirty();
    return true;
  } catch {
    sessionStorage.removeItem(PIN_KEY);
    pin = '';
    return false;
  }
}

async function boot() {
  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const value = $('#pin').value.trim();
    if (!value) return;
    pin = value;
    if (await unlock()) setNotice('', 'hidden');
    else showLogin('الرمز غير صحيح.');
  });

  $('#logout').addEventListener('click', () => {
    sessionStorage.removeItem(PIN_KEY);
    pin = '';
    games = [];
    settings = {};
    $('#pin').value = '';
    showLogin();
    updateDirty();
  });

  $('#admin-panel').addEventListener('input', (e) => {
    const row = e.target.closest('.edit-game');
    if (row) refreshSummary(row);
    updateDirty();
  });

  $('#add-game').addEventListener('click', () => {
    const id = crypto.randomUUID();
    $('#games-list').querySelector('.empty-games')?.remove();
    $('#games-list').insertAdjacentHTML('afterbegin', gameRow({ id, title: '', price: 0, category: '', drive: '', image: '' }, true, true));
    const row = $('#games-list').firstElementChild;
    row.scrollIntoView({ behavior: 'smooth', block: 'center' });
    row.querySelector('[data-f="title"]').focus();
    updateCount();
    updateDirty();
  });

  $('#games-list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-del]');
    if (!btn || !confirm('حذف هذه اللعبة؟')) return;
    btn.closest('.edit-game').remove();
    if (!document.querySelector('.edit-game')) {
      $('#games-list').innerHTML = '<p class="muted empty-games">ما عندك ألعاب بعد. اضغط «إضافة لعبة جديدة».</p>';
    }
    updateCount();
    updateDirty();
  });

  $('#save').addEventListener('click', async () => {
    const nextGames = collectGames();
    const blank = [...document.querySelectorAll('.edit-game')]
      .find((row) => !row.querySelector('[data-f="title"]').value.trim());
    if (blank) {
      blank.open = true;
      blank.scrollIntoView({ behavior: 'smooth', block: 'center' });
      blank.querySelector('[data-f="title"]').focus();
      setNotice('اكتب اسم اللعبة أولاً.', 'error');
      return;
    }
    const nextSettings = {
      name: $('#s-name').value.trim(),
      whatsapp: $('#s-whatsapp').value.trim(),
      currency: $('#s-currency').value.trim(),
    };

    try {
      const data = await request('PUT', { games: nextGames, settings: nextSettings });
      games = data.games || nextGames;
      settings = data.settings || nextSettings;
      renderGames();
      renderSettings();
      cleanState = currentState();
      updateDirty();
      setNotice('تم الحفظ.', 'success');
    } catch (err) {
      if (err.message === 'unauthorized') {
        sessionStorage.removeItem(PIN_KEY);
        pin = '';
        showLogin('انتهت الجلسة. أدخل الرمز مرة أخرى.');
      } else {
        setNotice('تعذّر الحفظ. تحقق من الاتصال وحاول مرة أخرى.', 'error');
      }
    }
  });

  try {
    const res = await fetch('/api/games');
    if (res.ok) {
      const data = await res.json();
      $('#shop-name').textContent = data.settings?.name || 'مكتبة ألعاب PS4';
    }
  } catch {}

  pin = sessionStorage.getItem(PIN_KEY) || '';
  if (pin && await unlock()) showPanel();
  else showLogin(pin ? 'الرمز لم يعد صالحاً.' : '');
}

window.addEventListener('beforeunload', (e) => {
  if (!$('#admin-panel').classList.contains('hidden') && currentState() !== cleanState) {
    e.preventDefault();
    e.returnValue = '';
  }
});

boot();
