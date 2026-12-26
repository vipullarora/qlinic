import sqlite3
import time
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://192.168.1.3:5173",
        "https://qlinic-1.onrender.com",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)

DB_FILE = "queueless.db"
DEFAULT_AVG_MINUTES = 5
BUSY_THRESHOLD = 5  # is se zyada waiting tokens ho to doctor "Busy"


def get_conn():
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    return conn


def ensure_column(conn, table, column, ddl):
    """Purani table mein column na ho to add kar do (migration)."""
    cols = [r["name"] for r in conn.execute(f"PRAGMA table_info({table})").fetchall()]
    if column not in cols:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {ddl}")


def init_db():
    conn = get_conn()
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS tokens (
            number INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            phone TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'waiting',
            alerted INTEGER NOT NULL DEFAULT 0,
            is_emergency INTEGER NOT NULL DEFAULT 0,
            created_at REAL,
            serving_at REAL,
            done_at REAL
        )
        """
    )
    ensure_column(conn, "tokens", "doctor_id", "doctor_id INTEGER")
    conn.commit()
    conn.close()


def init_doctors():
    conn = get_conn()
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS doctors (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            consult_fee INTEGER NOT NULL DEFAULT 0,
            avg_minutes INTEGER NOT NULL DEFAULT 5
        )
        """
    )
    ensure_column(
        conn, "doctors", "specialty",
        "specialty TEXT NOT NULL DEFAULT 'General Physician'",
    )
    conn.commit()
    conn.close()


init_db()
init_doctors()


class Person(BaseModel):
    name: str
    phone: str
    is_emergency: bool = False
    doctor_id: int | None = None


class Doctor(BaseModel):
    name: str
    specialty: str = "General Physician"
    consult_fee: int = 0
    avg_minutes: int = 5


def row_to_dict(row):
    return dict(row) if row else None


def get_avg_minutes(doctor_id=None, conn=None):
    owns_conn = conn is None
    conn = conn or get_conn()
    if doctor_id is not None:
        row = conn.execute(
            "SELECT AVG(done_at - serving_at) AS avg_sec, COUNT(*) AS n "
            "FROM tokens WHERE status = 'done' AND serving_at IS NOT NULL "
            "AND done_at IS NOT NULL AND doctor_id = ?",
            (doctor_id,),
        ).fetchone()
        if row["n"] and row["avg_sec"]:
            result = max(1, round(row["avg_sec"] / 60))
            if owns_conn:
                conn.close()
            return result
        doctor = conn.execute(
            "SELECT avg_minutes FROM doctors WHERE id = ?", (doctor_id,)
        ).fetchone()
        if doctor:
            result = max(1, int(doctor["avg_minutes"]))
            if owns_conn:
                conn.close()
            return result
    row = conn.execute(
        "SELECT AVG(done_at - serving_at) AS avg_sec, COUNT(*) AS n "
        "FROM tokens WHERE status = 'done' AND serving_at IS NOT NULL AND done_at IS NOT NULL"
    ).fetchone()
    if owns_conn:
        conn.close()
    if row["n"] and row["avg_sec"]:
        return max(1, round(row["avg_sec"] / 60))
    return DEFAULT_AVG_MINUTES


def get_avg_minutes_map(doctor_ids, conn):
    """Resolve service durations with a bounded number of database queries."""
    fallback = get_avg_minutes(conn=conn)
    ids = {doctor_id for doctor_id in doctor_ids if doctor_id is not None}
    if not ids:
        return fallback, {}

    history_rows = conn.execute(
        "SELECT doctor_id, AVG(done_at - serving_at) AS avg_sec, COUNT(*) AS n "
        "FROM tokens WHERE status = 'done' AND serving_at IS NOT NULL "
        "AND done_at IS NOT NULL AND doctor_id IS NOT NULL GROUP BY doctor_id"
    ).fetchall()
    history = {
        row["doctor_id"]: max(1, round(row["avg_sec"] / 60))
        for row in history_rows
        if row["n"] and row["avg_sec"]
    }
    doctor_rows = conn.execute("SELECT id, avg_minutes FROM doctors").fetchall()
    configured = {row["id"]: max(1, int(row["avg_minutes"])) for row in doctor_rows}

    result = {}
    for doctor_id in ids:
        if doctor_id in history:
            result[doctor_id] = history[doctor_id]
        elif doctor_id in configured:
            result[doctor_id] = configured[doctor_id]
        else:
            result[doctor_id] = fallback
    return fallback, result


# ---------- Tokens ----------

@app.post("/token", summary="Create Token")
def create_token(p: Person):
    conn = get_conn()
    cur = conn.execute(
        "INSERT INTO tokens (name, phone, status, alerted, is_emergency, created_at, doctor_id) "
        "VALUES (?, ?, 'waiting', 0, ?, ?, ?)",
        (p.name, p.phone, int(p.is_emergency), time.time(), p.doctor_id),
    )
    conn.commit()
    number = cur.lastrowid
    row = conn.execute("SELECT * FROM tokens WHERE number = ?", (number,)).fetchone()
    conn.close()
    return row_to_dict(row)


@app.get("/queue", summary="View Queue")
def view_queue():
    conn = get_conn()
    rows = conn.execute(
        "SELECT * FROM tokens WHERE status NOT IN ('done', 'cancelled') "
        "ORDER BY is_emergency DESC, number"
    ).fetchall()
    conn.close()
    # The public queue needs no contact details. Keep the fields used by both UIs.
    return [
        {
            "number": r["number"],
            "status": r["status"],
            "is_emergency": bool(r["is_emergency"]),
            "doctor_id": r["doctor_id"],
        }
        for r in rows
    ]


@app.post("/next", summary="Call Next Token")
def call_next():
    conn = get_conn()
    conn.execute("BEGIN IMMEDIATE")
    serving = conn.execute("SELECT * FROM tokens WHERE status = 'serving' LIMIT 1").fetchone()
    if serving is not None:
        conn.commit()
        conn.close()
        return {"message": "Someone is already being served. Complete first."}
    row = conn.execute(
        "SELECT * FROM tokens WHERE status = 'waiting' ORDER BY is_emergency DESC, number LIMIT 1"
    ).fetchone()
    if row is None:
        conn.commit()
        conn.close()
        return {"message": "Queue is empty"}
    conn.execute(
        "UPDATE tokens SET status = 'serving', serving_at = ? WHERE number = ?",
        (time.time(), row["number"]),
    )
    conn.commit()
    result = {
        "number": row["number"],
        "status": "serving",
        "is_emergency": bool(row["is_emergency"]),
        "doctor_id": row["doctor_id"],
    }
    conn.close()
    return result


@app.post("/complete", summary="Complete Current Token")
def complete_current():
    conn = get_conn()
    conn.execute("BEGIN IMMEDIATE")
    row = conn.execute("SELECT * FROM tokens WHERE status = 'serving' LIMIT 1").fetchone()
    if row is None:
        conn.commit()
        conn.close()
        return {"message": "No one is being served"}
    conn.execute(
        "UPDATE tokens SET status = 'done', done_at = ? WHERE number = ?",
        (time.time(), row["number"]),
    )
    conn.commit()
    result = {
        "number": row["number"],
        "status": "done",
        "doctor_id": row["doctor_id"],
    }
    conn.close()
    return result


@app.post("/cancel/{number}", summary="Cancel Token")
def cancel_token(number: int, phone: str):
    conn = get_conn()
    row = conn.execute(
        "SELECT * FROM tokens WHERE number = ? AND phone = ?", (number, phone)
    ).fetchone()
    if row is None:
        conn.close()
        return {"message": "No waiting token found for this number and phone"}
    if row["status"] != "waiting":
        conn.close()
        return {"message": "Only waiting tokens can be cancelled"}
    conn.execute("UPDATE tokens SET status = 'cancelled' WHERE number = ?", (number,))
    conn.commit()
    conn.close()
    return {"message": f"Token {number} cancelled"}


@app.get("/wait-time/{number}", summary="Estimated Wait Time")
def wait_time(number: int):
    conn = get_conn()
    me = conn.execute("SELECT * FROM tokens WHERE number = ?", (number,)).fetchone()
    if me is None:
        conn.close()
        return {"message": "Token not found"}
    if me["status"] != "waiting":
        conn.close()
        return {"number": number, "status": me["status"], "people_ahead": 0, "estimated_wait_minutes": 0}
    ahead_rows = conn.execute(
        "SELECT doctor_id FROM tokens WHERE status = 'waiting' "
        "AND (is_emergency > ? OR (is_emergency = ? AND number < ?)) "
        "ORDER BY is_emergency DESC, number",
        (me["is_emergency"], me["is_emergency"], number),
    ).fetchall()
    ahead = len(ahead_rows)
    serving = conn.execute(
        "SELECT doctor_id, serving_at FROM tokens WHERE status = 'serving' LIMIT 1"
    ).fetchone()
    doctor_ids = [r["doctor_id"] for r in ahead_rows]
    doctor_ids.append(me["doctor_id"])
    if serving:
        doctor_ids.append(serving["doctor_id"])
    fallback, duration_by_doctor = get_avg_minutes_map(doctor_ids, conn)
    def duration(doctor_id):
        return duration_by_doctor.get(doctor_id, fallback)

    avg_minutes = duration(me["doctor_id"])
    estimated_wait = sum(duration(r["doctor_id"]) for r in ahead_rows)
    if serving:
        service_minutes = duration(serving["doctor_id"])
        elapsed_minutes = max(0, (time.time() - serving["serving_at"]) / 60)
        estimated_wait += max(0, service_minutes - elapsed_minutes)
    conn.close()
    return {
        "number": number,
        "people_ahead": ahead,
        "avg_minutes": avg_minutes,
        "estimated_wait_minutes": round(estimated_wait),
    }


@app.get("/stats", summary="Service Stats")
def stats():
    conn = get_conn()
    row = conn.execute("SELECT COUNT(*) AS served FROM tokens WHERE status = 'done'").fetchone()
    conn.close()
    return {"served_total": row["served"], "avg_service_minutes": get_avg_minutes()}


@app.get("/status", summary="Check Token Status")
def token_status(number: int, phone: str):
    conn = get_conn()
    row = conn.execute(
        "SELECT * FROM tokens WHERE number = ? AND phone = ?", (number, phone)
    ).fetchone()
    if row is None:
        conn.close()
        return {"message": "No token found with this number and phone"}
    ahead_rows = conn.execute(
        "SELECT doctor_id FROM tokens WHERE status = 'waiting' "
        "AND (is_emergency > ? OR (is_emergency = ? AND number < ?)) "
        "ORDER BY is_emergency DESC, number",
        (row["is_emergency"], row["is_emergency"], number),
    ).fetchall()
    ahead = len(ahead_rows) if row["status"] == "waiting" else 0
    serving = None
    if row["status"] == "waiting":
        serving = conn.execute(
            "SELECT doctor_id, serving_at FROM tokens WHERE status = 'serving' LIMIT 1"
        ).fetchone()
    doctor_ids = [r["doctor_id"] for r in ahead_rows]
    if serving:
        doctor_ids.append(serving["doctor_id"])
    fallback, duration_by_doctor = get_avg_minutes_map(doctor_ids, conn)
    def duration(doctor_id):
        return duration_by_doctor.get(doctor_id, fallback)

    estimated_wait = sum(duration(r["doctor_id"]) for r in ahead_rows)
    if serving:
        service_minutes = duration(serving["doctor_id"])
        elapsed_minutes = max(0, (time.time() - serving["serving_at"]) / 60)
        estimated_wait += max(0, service_minutes - elapsed_minutes)
    conn.close()
    return {
        "number": row["number"],
        "name": row["name"],
        "status": row["status"],
        "people_ahead": ahead,
        "estimated_wait_minutes": round(estimated_wait) if row["status"] == "waiting" else 0,
    }


# ---------- Doctors ----------

@app.post("/doctors", summary="Add Doctor")
def add_doctor(d: Doctor):
    conn = get_conn()
    cur = conn.execute(
        "INSERT INTO doctors (name, specialty, consult_fee, avg_minutes) VALUES (?, ?, ?, ?)",
        (d.name, d.specialty, d.consult_fee, d.avg_minutes),
    )
    conn.commit()
    row = conn.execute("SELECT * FROM doctors WHERE id = ?", (cur.lastrowid,)).fetchone()
    conn.close()
    return dict(row)


@app.get("/doctors", summary="List Doctors")
def list_doctors():
    conn = get_conn()
    rows = conn.execute("SELECT * FROM doctors ORDER BY id").fetchall()
    conn.close()
    return [dict(r) for r in rows]


@app.get("/doctors/availability", summary="Doctors with waiting count")
def doctors_availability():
    conn = get_conn()
    rows = conn.execute("SELECT * FROM doctors ORDER BY id").fetchall()
    result = []
    for r in rows:
        waiting = conn.execute(
            "SELECT COUNT(*) FROM tokens WHERE doctor_id = ? AND status = 'waiting'",
            (r["id"],),
        ).fetchone()[0]
        d = dict(r)
        d["waiting"] = waiting
        d["available"] = waiting < BUSY_THRESHOLD
        result.append(d)
    conn.close()
    return result
