-- Keep cancelled conversations intact while allowing a fresh request.
ALTER TABLE connections DROP CONSTRAINT IF EXISTS connections_recruitment_id_candidate_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS connections_nonwithdrawn_unique
 ON connections(recruitment_id,candidate_id) WHERE status <> 'withdrawn';
INSERT INTO schema_migrations(version) VALUES (3) ON CONFLICT DO NOTHING;
