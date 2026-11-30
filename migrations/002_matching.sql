CREATE TABLE IF NOT EXISTS connections (
 id uuid PRIMARY KEY, recruitment_id uuid NOT NULL REFERENCES recruitments(id),
 candidate_id uuid NOT NULL REFERENCES users(id), kind text NOT NULL CHECK(kind IN ('application','invitation')),
 message text NOT NULL, status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','rejected','withdrawn','joined','left')),
 owner_confirmed boolean NOT NULL DEFAULT false, candidate_confirmed boolean NOT NULL DEFAULT false,
 owner_read_at timestamptz, candidate_read_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(recruitment_id,candidate_id)
);
CREATE TABLE IF NOT EXISTS messages (
 id uuid PRIMARY KEY, connection_id uuid NOT NULL REFERENCES connections(id),
 sender_id uuid NOT NULL REFERENCES users(id), body text NOT NULL CHECK(length(body) BETWEEN 1 AND 2000),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS messages_connection_idx ON messages(connection_id,created_at);
CREATE TABLE IF NOT EXISTS notifications (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id), connection_id uuid NOT NULL REFERENCES connections(id),
 body text NOT NULL, read_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications(user_id,created_at);
CREATE TABLE IF NOT EXISTS user_blocks (
 user_id uuid NOT NULL REFERENCES users(id), blocked_id uuid NOT NULL REFERENCES users(id),
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,blocked_id), CHECK(user_id<>blocked_id)
);
CREATE TABLE IF NOT EXISTS reports (
 id uuid PRIMARY KEY, reporter_id uuid NOT NULL REFERENCES users(id), connection_id uuid NOT NULL REFERENCES connections(id),
 reason text NOT NULL CHECK(length(reason) BETWEEN 5 AND 1000), created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO schema_migrations(version) VALUES (2) ON CONFLICT DO NOTHING;
