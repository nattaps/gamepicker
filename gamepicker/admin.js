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
        <div class="image-field">
          <span>صورة اللعبة</span>
          <div class="image-edit">
            <div class="cover-preview">${game.image ? `<img src="${esc(Lib.thumb(game.image))}" alt="">` : ''}</div>
            <div class="image-actions">
              <label class="file-btn">اختيار صورة من الجهاز<input data-f="photo" type="file" accept="image/*" hidden></label>
              <span class="upload-note">JPG أو PNG — تُصغَّر تلقائياً.</span>
            </div>
          </div>
          <input data-f="image" dir="ltr" value="${esc(game.image)}" maxlength="500" placeholder="أو الصق رابط الصورة">
        </div>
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

function updatePreview(row) {
  const value = row.querySelector('[data-f="image"]').value.trim();
  row.querySelector('.cover-preview').innerHTML = value ? `<img src="${esc(Lib.thumb(value))}" alt="">` : '';
}

// Fit any chosen photo into a 480x640 cover and shrink it before upload.
function compressImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 640;
      const ctx = canvas.getContext('2d');
      const scale = Math.max(480 / img.width, 640 / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.drawImage(img, (480 - w) / 2, (640 - h) / 2, w, h);
      resolve(canvas.toDataURL('image/webp', 0.75));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad-image')); };
    img.src = url;
  });
}

async function uploadPhoto(row, file) {
  const note = row.querySelector('.upload-note');
  note.textContent = 'جارٍ تجهيز الصورة...';
  try {
    const data = await compressImage(file);
    if (data.length > 500000) throw new Error('too-big');
    note.textContent = 'جارٍ رفع الصورة...';
    const res = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'x-admin-pin': pin, 'content-type': 'application/json' },
      body: JSON.stringify({ data }),
    });
    if (!res.ok) throw new Error('upload-failed');
    const out = await res.json();
    row.querySelector('[data-f="image"]').value = out.url;
    updatePreview(row);
    note.textContent = 'تم رفع الصورة.';
    updateDirty();
  } catch {
    note.textContent = 'تعذّر رفع الصورة. جرّب صورة JPG أو PNG أصغر.';
  }
}

function renderSettings() {
  $('#s-name').value = settings.name || '';
  $('#s-currency').value = settings.currency || '';
  $('#s-telegram-ids').value = settings.telegramIds || '';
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
      currency: $('#s-currency').value.trim(),
      telegramIds: $('#s-telegram-ids').value.trim(),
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

  $('#admin-panel').addEventListener('change', (e) => {
    const row = e.target.closest('.edit-game');
    if (!row) return;
    if (e.target.matches('[data-f="photo"]')) {
      const file = e.target.files && e.target.files[0];
      if (file) uploadPhoto(row, file);
      e.target.value = '';
    }
    if (e.target.matches('[data-f="image"]')) updatePreview(row);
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

  $('#tg-test').addEventListener('click', async () => {
    const out = $('#tg-test-result');
    const button = $('#tg-test');
    button.disabled = true;
    out.textContent = 'جارٍ الإرسال... قد يأخذ حتى ٢٠ ثانية.';
    try {
      const res = await fetch('/api/test-telegram', {
        method: 'POST',
        headers: { 'x-admin-pin': pin, 'content-type': 'application/json' },
        body: JSON.stringify({ ids: $('#s-telegram-ids').value }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || String(res.status));
      const bad = data.results.filter((r) => !r.ok);
      out.textContent = data.results.map((r) => (r.ok ? `✅ ${r.id}` : `❌ ${r.id} — ${r.error}`)).join('  ·  ')
        + (bad.length ? '  —  ❌ يعني ما وصلت. إذا كان الخطأ Timeout جرّب مرة أخرى.' : '  —  الكل يستلم الطلبات.');
    } catch (err) {
      out.textContent = err.message === 'telegram-not-configured'
        ? 'تيليجرام غير مضبوط في Cloudflare (شوف README).'
        : 'تعذّر الاختبار. تحقق من الاتصال وحاول مرة أخرى.';
    } finally {
      button.disabled = false;
    }
  });

  $('#save').addEventListener('click', async () => {    const nextGames = collectGames();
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
      currency: $('#s-currency').value.trim(),
      telegramIds: $('#s-telegram-ids').value.trim(),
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
