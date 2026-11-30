CREATE TABLE IF NOT EXISTS school_mail_daily_quota (
  send_day date NOT NULL,
  recipient_hash text NOT NULL,
  sends integer NOT NULL CHECK (sends > 0),
  PRIMARY KEY (send_day, recipient_hash)
);
INSERT INTO schema_migrations(version) VALUES (5) ON CONFLICT DO NOTHING;
