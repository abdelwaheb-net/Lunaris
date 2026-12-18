-- Optional and independent of the v6 brief exchange. Provision memberships outside the API.
CREATE SCHEMA IF NOT EXISTS lunaris;
CREATE TABLE IF NOT EXISTS lunaris.spaces (
  org text NOT NULL, space text NOT NULL, label text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('team','lab','group')),
  PRIMARY KEY (org,space)
);
CREATE TABLE IF NOT EXISTS lunaris.access (
  org text NOT NULL, space text NOT NULL, actor text NOT NULL,
  role text NOT NULL CHECK(role IN ('reader','student','contributor','editor','owner')),
  active boolean NOT NULL DEFAULT false,
  PRIMARY KEY (org,space,actor),
  FOREIGN KEY (org,space) REFERENCES lunaris.spaces(org,space)
);
CREATE TABLE IF NOT EXISTS lunaris.records (
  org text NOT NULL, space text NOT NULL, id bigint GENERATED ALWAYS AS IDENTITY,
  actor text NOT NULL, kind text NOT NULL, title text NOT NULL, content text NOT NULL,
  created timestamptz NOT NULL DEFAULT now(), parent bigint,
  PRIMARY KEY (org,space,id),
  FOREIGN KEY (org,space,actor) REFERENCES lunaris.access(org,space,actor),
  FOREIGN KEY (org,space,parent) REFERENCES lunaris.records(org,space,id)
);
CREATE TABLE IF NOT EXISTS lunaris.federation_log (
  org text NOT NULL, space text NOT NULL, actor text NOT NULL, action text NOT NULL,
  created timestamptz NOT NULL DEFAULT now(), record_id bigint
);
CREATE INDEX IF NOT EXISTS federation_history ON lunaris.records(org,space,id DESC);
