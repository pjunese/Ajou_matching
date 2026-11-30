export const schema = `
CREATE TABLE IF NOT EXISTS schema_migrations (version integer PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS users (
 id uuid PRIMARY KEY, google_sub text UNIQUE, email text NOT NULL UNIQUE,
 name text NOT NULL, major text NOT NULL DEFAULT '', bio text NOT NULL DEFAULT '',
 skills text[] NOT NULL DEFAULT '{}', interests text[] NOT NULL DEFAULT '{}',
 roles text[] NOT NULL DEFAULT '{}', courses text[] NOT NULL DEFAULT '{}',
 available_hours integer NOT NULL DEFAULT 0 CHECK(available_hours BETWEEN 0 AND 80),
 school_email text UNIQUE, school_verified_at timestamptz,
 profile_public boolean NOT NULL DEFAULT false,
 participation text NOT NULL DEFAULT 'looking' CHECK(participation IN ('looking','open','busy')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS school_verifications (
 user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 email text NOT NULL, code_hash text NOT NULL, attempts integer NOT NULL DEFAULT 0,
 expires_at timestamptz NOT NULL, sent_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS projects (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES users(id),
 title text NOT NULL, description text NOT NULL,
 category text NOT NULL CHECK(category IN ('course','study','capstone','graduation','side','program','other')),
 course text NOT NULL DEFAULT '', professor text NOT NULL DEFAULT '', section text NOT NULL DEFAULT '',
 current_roles text[] NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS recruitments (
 id uuid PRIMARY KEY, project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 title text NOT NULL, role text NOT NULL, description text NOT NULL,
 skills text[] NOT NULL DEFAULT '{}', interests text[] NOT NULL DEFAULT '{}',
 capacity integer NOT NULL CHECK(capacity BETWEEN 1 AND 30),
 weekly_hours integer NOT NULL CHECK(weekly_hours BETWEEN 0 AND 80),
 mode text NOT NULL CHECK(mode IN ('online','offline','hybrid')),
 deadline date NOT NULL, status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed')),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS recruitments_created_idx ON recruitments(created_at DESC);
CREATE INDEX IF NOT EXISTS recruitments_project_idx ON recruitments(project_id);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS embeddings (
 cache_key text PRIMARY KEY, values jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO schema_migrations(version) VALUES (1) ON CONFLICT DO NOTHING;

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
-- Keep cancelled conversations intact while allowing a fresh request.
ALTER TABLE connections DROP CONSTRAINT IF EXISTS connections_recruitment_id_candidate_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS connections_nonwithdrawn_unique
 ON connections(recruitment_id,candidate_id) WHERE status <> 'withdrawn';
INSERT INTO schema_migrations(version) VALUES (3) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS recruitment_roles (
  id uuid PRIMARY KEY,
  recruitment_id uuid NOT NULL REFERENCES recruitments(id) ON DELETE CASCADE,
  name text NOT NULL, capacity integer NOT NULL CHECK (capacity BETWEEN 1 AND 30),
  external_filled integer NOT NULL DEFAULT 0 CHECK (external_filled BETWEEN 0 AND capacity),
  position integer NOT NULL,
  UNIQUE (recruitment_id, id)
);
ALTER TABLE connections ADD COLUMN IF NOT EXISTS role_id uuid;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='connections'::regclass AND conname='connections_recruitment_role_fk') THEN
    ALTER TABLE connections ADD CONSTRAINT connections_recruitment_role_fk
      FOREIGN KEY (recruitment_id, role_id) REFERENCES recruitment_roles(recruitment_id, id);
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS connections_role_idx ON connections(recruitment_id, role_id, status);
-- Legacy posts retain one editable slot until the owner explicitly splits it.
CREATE OR REPLACE VIEW recruitment_role_status AS
SELECT s.*, counts.joined, counts.history FROM (
  SELECT id, recruitment_id, name, capacity, external_filled, position FROM recruitment_roles
  UNION ALL
  SELECT r.id, r.id, r.role, r.capacity, 0, 0 FROM recruitments r
  WHERE NOT EXISTS (SELECT 1 FROM recruitment_roles s WHERE s.recruitment_id=r.id)
) s CROSS JOIN LATERAL (
  SELECT count(*) FILTER (WHERE c.status='joined')::int AS joined, count(*)::int AS history
  FROM connections c WHERE c.recruitment_id=s.recruitment_id AND coalesce(c.role_id,c.recruitment_id)=s.id
) counts;
INSERT INTO schema_migrations(version) VALUES (4) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS school_mail_daily_quota (
  send_day date NOT NULL,
  recipient_hash text NOT NULL,
  sends integer NOT NULL CHECK (sends > 0),
  PRIMARY KEY (send_day, recipient_hash)
);
INSERT INTO schema_migrations(version) VALUES (5) ON CONFLICT DO NOTHING;
ALTER TABLE recruitment_roles ADD COLUMN IF NOT EXISTS skills text[] NOT NULL DEFAULT '{}';
INSERT INTO schema_migrations(version) VALUES (6) ON CONFLICT DO NOTHING;
`;
