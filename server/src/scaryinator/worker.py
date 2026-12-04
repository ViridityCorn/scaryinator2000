import json
import logging
import os
import sqlite3
from datetime import UTC, datetime
from pathlib import Path

import paho.mqtt.client as mqtt
from jsonschema import Draft202012Validator

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("worker")

HOST = os.environ.get("MQTT_HOST", "panda-pi.local")
PORT = int(os.environ.get("MQTT_PORT", "1883"))
USER = os.environ["MQTT_USER"]
PASSWORD = os.environ["MQTT_PASSWORD"]
DB_PATH = os.environ.get("DB_PATH", "events.db")

PACKAGE_DIR = Path(__file__).parent
MIGRATIONS_DIR = PACKAGE_DIR / "migrations"

# One validator per event type, loaded once at startup. Only registered event
# types are used as database table names.
VALIDATORS = {
    path.stem: Draft202012Validator(json.loads(path.read_text()))
    for path in (PACKAGE_DIR / "schemas").glob("*.json")
}


def migrate(db):
    """Apply each migration file whose number is above the stored version."""
    current = db.execute("PRAGMA user_version").fetchone()[0]
    for path in sorted(MIGRATIONS_DIR.glob("*.sql")):
        number = int(path.name.split("_", 1)[0])
        if number <= current:
            continue
        db.executescript(path.read_text())
        db.execute(f"PRAGMA user_version = {number}")
        log.info("applied migration %s", path.name)


db = sqlite3.connect(DB_PATH)
migrate(db)


def reject_constant(name):
    # Python's json accepts NaN and Infinity. JSON does not, so refuse them.
    raise ValueError(f"{name} is not allowed")


def now_utc():
    return datetime.now(UTC).isoformat()


def split_topic(topic):
    """events/<device>/<event> gives (device, event). Anything else gives (None, None)."""
    parts = topic.split("/")
    if len(parts) == 3 and parts[0] == "events":
        return parts[1], parts[2]
    return None, None


def handle(device_id, event_type, raw):
    """Validate one message and store it if valid. Return (status, reason, msg_id)."""
    if device_id is None:
        return "rejected", "topic must look like events/<device>/<event>", None

    validator = VALIDATORS.get(event_type)
    if validator is None:
        return "accepted", f"unknown event type '{event_type}'; stored raw only", None

    try:
        body = json.loads(raw, parse_constant=reject_constant)
    except ValueError as err:
        return "rejected", f"invalid JSON: {err}", None

    # Keep the msg_id only if it is a real integer, so the log can show it.
    msg_id = body.get("msg_id") if isinstance(body, dict) else None
    if isinstance(msg_id, bool) or not isinstance(msg_id, int):
        msg_id = None

    error = next(validator.iter_errors(body), None)
    if error is not None:
        where = ".".join(str(p) for p in error.absolute_path) or "message"
        return "rejected", f"{where}: {error.message}", msg_id

    # Safe: the schema allows only the fields listed in it, so these column
    # names are known. The values still go through ? placeholders.
    row = {
        "device_id": device_id,
        "msg_id": body["msg_id"],
        "device_time": body.get("device_time"),
        "received_at": now_utc(),
        **body["data"],
    }

    # Make sure all weights are over 0 as values beneath 0 does not make sense
    if "weight_g" in row:
        row["weight_g"] = max(0, row["weight_g"])

    columns = ", ".join(row)
    placeholders = ", ".join("?" for _ in row)
    cursor = db.execute(
        f"INSERT OR IGNORE INTO {event_type} ({columns}) VALUES ({placeholders})",
        list(row.values()),
    )
    db.commit()

    if cursor.rowcount == 1:
        return "accepted", "stored", msg_id
    return "duplicate", "already stored", msg_id


def record_message(
    received_at, topic, raw, device_id, event_type, msg_id, status, reason
):
    db.execute(
        "INSERT INTO messages "
        "(received_at, topic, device_id, event_type, msg_id, raw_payload, status, reason) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        (received_at, topic, device_id, event_type, msg_id, raw, status, reason),
    )
    db.commit()


def on_connect(client, userdata, flags, reason_code, properties):
    log.info("connected to broker: %s", reason_code)
    client.subscribe("events/#", qos=1)


def on_message(client, userdata, msg):
    received_at = now_utc()
    raw = msg.payload.decode("utf-8", errors="replace")
    device_id, event_type = split_topic(msg.topic)

    msg_id = None
    try:
        status, reason, msg_id = handle(device_id, event_type, raw)
    except Exception as err:
        status, reason = "error", f"internal error: {err}"
        log.exception("unexpected failure on %s", msg.topic)

    record_message(
        received_at, msg.topic, raw, device_id, event_type, msg_id, status, reason
    )

    level = logging.WARNING if status in ("rejected", "error") else logging.INFO
    log.log(level, "%s %s: %s", status, msg.topic, reason)


client = mqtt.Client(
    mqtt.CallbackAPIVersion.VERSION2,
    client_id="scaryinator-worker",
    clean_session=False,
)
client.username_pw_set(USER, PASSWORD)
client.on_connect = on_connect
client.on_message = on_message
client.connect(HOST, PORT)
client.loop_forever()
