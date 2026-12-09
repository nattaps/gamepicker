const state = { games: [], settings: {}, query: '', category: '' };

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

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
          <span class="download-badge">متاحة للتحميل</span>
        </div>
      </article>`).join('')
    : '<div class="empty">ما موجود ألعاب تحميل مطابقة.</div>';
}

async function boot() {
  $('#search').addEventListener('input', (e) => {
    state.query = e.target.value;
    renderGames();
  });
  $('#category').addEventListener('change', (e) => {
    state.category = e.target.value;
    renderGames();
  });

  try {
    const res = await fetch('/api/games');
    if (!res.ok) throw new Error('http');
    const data = await res.json();
    state.games = (Array.isArray(data.games) ? data.games : []).filter((game) => game.download);
    state.settings = data.settings || {};
  } catch {
    $('#games').innerHTML = '<div class="empty">تعذّر تحميل الألعاب. تحقق من الاتصال وحدّث الصفحة.</div>';
    return;
  }

  $('#shop-name').textContent = state.settings.name || 'مكتبة ألعاب PS4';
  document.title = `ألعاب التحميل — ${$('#shop-name').textContent}`;
  renderCategoryOptions();
  renderGames();
}

boot();
