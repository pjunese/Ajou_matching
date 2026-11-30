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
