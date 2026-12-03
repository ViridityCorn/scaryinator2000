import os
import sqlite3
from contextlib import closing
from datetime import UTC, datetime

from fastapi import FastAPI, HTTPException, Query
from paho.mqtt import MQTTException, publish

DB_PATH = os.environ.get("DB_PATH", "events.db")
MQTT_HOST = os.environ.get("MQTT_HOST", "panda-pi.local")
MQTT_PORT = int(os.environ.get("MQTT_PORT", "1883"))
MQTT_USER = os.environ.get("MQTT_USER")
MQTT_PASSWORD = os.environ.get("MQTT_PASSWORD")

app = FastAPI(
    title="Scaryinator API", docs_url="/api/docs", openapi_url="/api/openapi.json"
)


def connect():
    # mode=ro: this process can read the database but never change it.
    # timeout=5: wait up to 5 seconds if the worker is writing at that moment.
    return sqlite3.connect(f"file:{DB_PATH}?mode=ro", uri=True, timeout=5)


@app.get("/api/health")
def health():
    return {"ok": True}


@app.get("/api/devices")
def list_devices():
    with closing(connect()) as db:
        rows = db.execute(
            """
            SELECT device_id, COUNT(*), MAX(id), MAX(received_at)
            FROM weight_change
            GROUP BY device_id
            ORDER BY device_id
            """
        ).fetchall()
    return [
        {
            "device_id": device_id,
            "weight_change_count": count,
            "latest_id": latest_id,
            "latest_received_at": latest_at,
        }
        for device_id, count, latest_id, latest_at in rows
    ]


@app.get("/api/devices/{device_id}/weight_change")
def weight_changes(
    device_id: str,
    after: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
):
    with closing(connect()) as db:
        known = db.execute(
            "SELECT 1 FROM weight_change WHERE device_id = ? LIMIT 1", (device_id,)
        ).fetchone()
        if known is None:
            raise HTTPException(status_code=404, detail=f"unknown device '{device_id}'")

        rows = db.execute(
            """
            SELECT id, msg_id, device_time, received_at, weight_g
            FROM weight_change
            WHERE device_id = ? AND id > ?
            ORDER BY id
            LIMIT ?
            """,
            (device_id, after, limit),
        ).fetchall()

    return [
        {
            "id": row_id,
            "msg_id": msg_id,
            "device_time": device_time,
            "received_at": received_at,
            "weight_g": weight_g,
        }
        for row_id, msg_id, device_time, received_at, weight_g in rows
    ]


@app.get("/api/devices/{device_id}/tare")
def run_tare(device_id: str):
    if any(char in device_id for char in ("/", "+", "#")):
        raise HTTPException(status_code=400, detail="invalid device_id")
    if not MQTT_USER or not MQTT_PASSWORD:
        raise HTTPException(status_code=503, detail="MQTT credentials are not configured")

    topic = f"commands/{device_id}/tare"
    current_time = datetime.now(UTC).isoformat()
    try:
        publish.single(
            topic,
            payload=current_time,
            qos=1,
            hostname=MQTT_HOST,
            port=MQTT_PORT,
            auth={"username": MQTT_USER, "password": MQTT_PASSWORD},
        )
    except (OSError, RuntimeError, MQTTException) as err:
        raise HTTPException(
            status_code=502, detail="failed to publish tare command"
        ) from err

    return {"result": "published", "topic": topic, "time": current_time}

# @app.delete("/api/devices/{device_id}/weight_change")
# def weight_change_deletion(
#     device_id: str,
#     id: int = Query(..., ge=0),
# ):
#     with closing(connect()) as db:
#         known = db.execute(
#             "SELECT 1 FROM weight_change WHERE device_id = ? LIMIT 1", (device_id,)
#         ).fetchone()
#         if known is None:
#             raise HTTPException(status_code=404, detail=f"unknown device '{device_id}'")

#         cursor = db.execute(
#             """
#             DELETE FROM weight_change
#             WHERE device_id = ? AND id = ?
#             """,
#             (device_id, id),
#         )

#         db.commit()

#         if cursor.rowcount == 0:
#             raise HTTPException(
#                 status_code=404,
#                 detail=f"event '{id}' not found for device '{device_id}'",
#             )

#     return {
#         "result": "success",
#         "deleted_id": id,
#     }
