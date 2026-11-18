-- Development only. SQLite cannot change a column's type in place, so both
-- tables are rebuilt. This deletes existing rows. That is acceptable only
-- because the rows are test data. In a real system you would copy rows into
-- the new tables first.
DROP TABLE IF EXISTS weight_change;

DROP TABLE IF EXISTS messages;

CREATE TABLE messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    received_at TEXT NOT NULL,
    topic TEXT NOT NULL,
    device_id TEXT,
    event_type TEXT,
    msg_id INTEGER,
    raw_payload TEXT NOT NULL,
    status TEXT NOT NULL CHECK (
        status IN ('accepted', 'duplicate', 'rejected', 'error')
    ),
    reason TEXT NOT NULL
);

CREATE INDEX messages_received_idx ON messages (received_at);

CREATE TABLE weight_change (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id TEXT NOT NULL,
    msg_id INTEGER NOT NULL,
    device_time TEXT,
    received_at TEXT NOT NULL,
    weight_g REAL NOT NULL,
    UNIQUE (device_id, msg_id)
);
