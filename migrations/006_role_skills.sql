ALTER TABLE recruitment_roles ADD COLUMN IF NOT EXISTS skills text[] NOT NULL DEFAULT '{}';
INSERT INTO schema_migrations(version) VALUES (6) ON CONFLICT DO NOTHING;
