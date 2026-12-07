-- Initial domain schema for the Starter System.
-- Note: NTR-OS Core automatically provisions and manages the _ntr.outbox and _ntr.inbox_dedupe schema.

CREATE TABLE IF NOT EXISTS items (
    id         UUID        PRIMARY KEY,                  -- Mandatory UUIDv7
    title      TEXT        NOT NULL,
    status     TEXT        NOT NULL DEFAULT 'ACTIVE',
    version    BIGINT      NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
