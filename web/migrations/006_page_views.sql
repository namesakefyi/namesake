-- One row per page view, from /api/view. No cookies, IP addresses or user
-- agents are stored: `visitor` is a hash made with a salt that is replaced
-- each day (kept in the VISITOR_SALTS KV namespace), so a visitor can't be
-- traced or linked across days.
CREATE TABLE page_views (
  id INTEGER PRIMARY KEY,
  utc_timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  path TEXT NOT NULL,
  referrer_host TEXT,
  visitor TEXT NOT NULL,
  screen_width INTEGER,
  device TEXT,
  os TEXT,
  engine TEXT,
  country TEXT,
  region TEXT
);

CREATE INDEX page_views_utc_timestamp ON page_views (utc_timestamp);
