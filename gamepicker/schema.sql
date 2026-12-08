CREATE TABLE IF NOT EXISTS store (
  id INTEGER PRIMARY KEY,
  data TEXT NOT NULL
);

INSERT OR IGNORE INTO store (id, data)
VALUES (1, '{"games":[],"settings":{"name":"مكتبة ألعاب PS4","whatsapp":"","currency":"د.ع"}}');
