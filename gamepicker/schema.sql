CREATE TABLE IF NOT EXISTS store (
  id INTEGER PRIMARY KEY,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cover_images (
  id TEXT PRIMARY KEY,
  mime TEXT NOT NULL,
  data TEXT NOT NULL
);

INSERT OR IGNORE INTO store (id, data)
VALUES (1, '{"games":[],"settings":{"name":"مكتبة ألعاب PS4","currency":"د.ع","telegramIds":""}}');
