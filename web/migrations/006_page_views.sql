CREATE TABLE page_views (
  id INTEGER PRIMARY KEY,
  utc_timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  path TEXT NOT NULL,
  referrer_host TEXT,
  visitor TEXT NOT NULL,
  screen_width INTEGER,
  device TEXT,
  os TEXT,
  os_version TEXT,
  engine TEXT,
  browser TEXT,
  browser_version TEXT,
  browser_type TEXT,
  country TEXT,
  region TEXT,
  language TEXT,
  utm_source TEXT,
  utm_campaign TEXT,
  installed INTEGER NOT NULL DEFAULT 0,
  not_found INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX page_views_utc_timestamp ON page_views (utc_timestamp);
