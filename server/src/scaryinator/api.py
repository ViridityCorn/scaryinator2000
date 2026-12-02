import os
import sqlite3
from contextlib import closing

from fastapi import FastAPI, HTTPException, Query

DB_PATH = os.environ.get("DB_PATH", "events.db")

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
