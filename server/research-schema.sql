-- Optional provisioning by the database administrator, outside request handling.
CREATE SCHEMA IF NOT EXISTS lunaris;
CREATE TABLE IF NOT EXISTS lunaris.memberships (
  group_id text NOT NULL CHECK (group_id ~ '^[A-Za-z0-9_-]{1,80}$'),
  actor_id text NOT NULL,
  role text NOT NULL CHECK (role IN ('owner','editor','reader')),
  active boolean NOT NULL DEFAULT false,
  PRIMARY KEY (group_id, actor_id)
);
CREATE TABLE IF NOT EXISTS lunaris.briefs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  group_id text NOT NULL, author_id text NOT NULL, received_ms bigint NOT NULL,
  entry jsonb NOT NULL CHECK (jsonb_typeof(entry) = 'object'),
  state text NOT NULL DEFAULT 'unverified' CHECK (state = 'unverified')
);
CREATE INDEX IF NOT EXISTS briefs_by_group ON lunaris.briefs (group_id, id DESC);
CREATE TABLE IF NOT EXISTS lunaris.actions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id text NOT NULL, group_id text NOT NULL, created_ms bigint NOT NULL,
  item_count integer NOT NULL CHECK (item_count BETWEEN 0 AND 50),
  action text NOT NULL CHECK (action IN ('appendBrief','readBriefs'))
);
