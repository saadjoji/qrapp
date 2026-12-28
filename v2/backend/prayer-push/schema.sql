CREATE TABLE IF NOT EXISTS prayer_subscribers (
  subscription_id TEXT PRIMARY KEY,
  latitude REAL NOT NULL,
  longitude REAL NOT NULL,
  timezone TEXT NOT NULL,
  country_code TEXT NOT NULL DEFAULT '',
  enabled INTEGER NOT NULL DEFAULT 1,
  prayers_json TEXT NOT NULL DEFAULT '["Fajr","Dhuhr","Asr","Maghrib","Isha"]',
  prayer_date TEXT,
  timings_json TEXT,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_prayer_subscribers_enabled
  ON prayer_subscribers(enabled);

CREATE TABLE IF NOT EXISTS prayer_deliveries (
  subscription_id TEXT NOT NULL,
  prayer_date TEXT NOT NULL,
  prayer_key TEXT NOT NULL,
  sent_at INTEGER NOT NULL,
  PRIMARY KEY (subscription_id, prayer_date, prayer_key)
);
