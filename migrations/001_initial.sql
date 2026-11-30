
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
