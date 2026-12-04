import json
import logging
import os
import sqlite3
import threading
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
WEIGHT_SETTLE_SECONDS = 1.0  # Wait this long after the last reading before saving.
MIN_WEIGHT_CHANGE_G = 1.0  # Ignore settled changes smaller than this.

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


# Each entry holds (row, timer, token, message ID); the token rejects stale timers.
pending_weight_changes = {}
pending_weight_changes_lock = threading.Lock()


def store_pending_weight_change(device_id, token):
    """Persist the pending reading if this timer was not superseded."""
    with pending_weight_changes_lock:
        pending = pending_weight_changes.get(device_id)
        if pending is None or pending[2] is not token:
            return
        row, _, _, message_record_id = pending_weight_changes.pop(device_id)

    connection = None
    try:
        connection = sqlite3.connect(DB_PATH)
        previous = connection.execute(
            "SELECT weight_g FROM weight_change "
            "WHERE device_id = ? ORDER BY id DESC LIMIT 1",
            (device_id,),
        ).fetchone()
        reason = "stored"
        # Check that weight change is above threshold
        if previous is not None:
            change = abs(row["weight_g"] - previous[0])
            if change == 0:
                reason = "unchanged"
            elif change < MIN_WEIGHT_CHANGE_G:
                reason = (
                    f"change {change:.3f}g below {MIN_WEIGHT_CHANGE_G:.3f}g threshold"
                )

        if reason == "stored":
            columns = ", ".join(row)
            placeholders = ", ".join("?" for _ in row)
            cursor = connection.execute(
                f"INSERT OR IGNORE INTO weight_change ({columns}) VALUES ({placeholders})",
                list(row.values()),
            )
            if cursor.rowcount != 1:
                reason = "already stored"

        connection.execute(
            "UPDATE messages SET reason = ? WHERE id = ?",
            (reason, message_record_id),
        )
        connection.commit()
        if reason == "stored":
            log.info("stored settled weight for %s: %.3fg", device_id, row["weight_g"])
        else:
            log.info("settled weight for %s: %s", device_id, reason)
    except sqlite3.Error:
        log.exception("failed to store settled weight for %s", device_id)
    finally:
        if connection is not None:
            connection.close()


def queue_weight_change(row):
    """Replace this device's pending reading and cancel its previous timer."""
    device_id = row["device_id"]
    with pending_weight_changes_lock:
        pending = pending_weight_changes.get(device_id)
        if pending is not None and pending[1] is not None:
            pending[1].cancel()

        token = object()
        pending_weight_changes[device_id] = (row, None, token, None)


def start_pending_weight_change(device_id, msg_id, message_record_id):
    """Start the quiet-period timer after the message row has been recorded."""
    with pending_weight_changes_lock:
        pending = pending_weight_changes.get(device_id)
        if pending is None or pending[0]["msg_id"] != msg_id:
            return

        row, timer, token, _ = pending
        if timer is not None:
            timer.cancel()
        timer = threading.Timer(
            WEIGHT_SETTLE_SECONDS,
            store_pending_weight_change,
            args=(device_id, token),
        )
        pending_weight_changes[device_id] = (row, timer, token, message_record_id)
        timer.daemon = True
        timer.start()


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

    # Clamp negative weights to zero before persistence.
    if "weight_g" in row:
        row["weight_g"] = max(0, row["weight_g"])

    if event_type == "weight_change":
        queue_weight_change(row)
        return "accepted", "settling", msg_id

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
    cursor = db.execute(
        "INSERT INTO messages "
        "(received_at, topic, device_id, event_type, msg_id, raw_payload, status, reason) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        (received_at, topic, device_id, event_type, msg_id, raw, status, reason),
    )
    db.commit()
    return cursor.lastrowid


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

    message_record_id = record_message(
        received_at, msg.topic, raw, device_id, event_type, msg_id, status, reason
    )
    if status == "accepted" and reason == "settling":
        start_pending_weight_change(device_id, msg_id, message_record_id)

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
