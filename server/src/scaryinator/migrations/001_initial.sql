-- Every message the worker receives, accepted or not.
CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    received_at TEXT NOT NULL,
    topic TEXT NOT NULL,
    device_id TEXT,
    event_type TEXT,
    msg_id TEXT,
    raw_payload TEXT NOT NULL,
    status TEXT NOT NULL CHECK (
        status IN ('accepted', 'duplicate', 'rejected', 'error')
    ),
    reason TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS messages_received_idx ON messages (received_at);

-- Validated weight readings.
CREATE TABLE IF NOT EXISTS weight_change (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id TEXT NOT NULL,
    msg_id TEXT NOT NULL,
    device_time TEXT,
    received_at TEXT NOT NULL,
    weight_g REAL NOT NULL,
    UNIQUE (device_id, msg_id)
);
