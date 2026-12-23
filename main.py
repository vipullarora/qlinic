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


def get_avg_minutes():
    conn = get_conn()
    row = conn.execute(
        "SELECT AVG(done_at - serving_at) AS avg_sec, COUNT(*) AS n "
        "FROM tokens WHERE status = 'done' AND serving_at IS NOT NULL AND done_at IS NOT NULL"
    ).fetchone()
    conn.close()
    if row["n"] and row["avg_sec"]:
        return max(1, round(row["avg_sec"] / 60))
    return DEFAULT_AVG_MINUTES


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
    return [row_to_dict(r) for r in rows]


@app.post("/next", summary="Call Next Token")
def call_next():
    conn = get_conn()
    serving = conn.execute("SELECT * FROM tokens WHERE status = 'serving' LIMIT 1").fetchone()
    if serving is not None:
        conn.close()
        return {"message": "Someone is already being served. Complete first."}
    row = conn.execute(
        "SELECT * FROM tokens WHERE status = 'waiting' ORDER BY is_emergency DESC, number LIMIT 1"
    ).fetchone()
    if row is None:
        conn.close()
        return {"message": "Queue is empty"}
    conn.execute(
        "UPDATE tokens SET status = 'serving', serving_at = ? WHERE number = ?",
        (time.time(), row["number"]),
    )
    conn.commit()
    result = dict(row)
    result["status"] = "serving"
    conn.close()
    return result


@app.post("/complete", summary="Complete Current Token")
def complete_current():
    conn = get_conn()
    row = conn.execute("SELECT * FROM tokens WHERE status = 'serving' LIMIT 1").fetchone()
    if row is None:
        conn.close()
        return {"message": "No one is being served"}
    conn.execute(
        "UPDATE tokens SET status = 'done', done_at = ? WHERE number = ?",
        (time.time(), row["number"]),
    )
    conn.commit()
    result = dict(row)
    result["status"] = "done"
    conn.close()
    return result


@app.post("/cancel/{number}", summary="Cancel Token")
def cancel_token(number: int):
    conn = get_conn()
    row = conn.execute("SELECT * FROM tokens WHERE number = ?", (number,)).fetchone()
    if row is None:
        conn.close()
        return {"message": "Token not found"}
    if row["status"] != "waiting":
        conn.close()
        return {"message": "Only waiting tokens can be cancelled"}
    conn.execute("UPDATE tokens SET status = 'cancelled' WHERE number = ?", (number,))
    conn.commit()
    conn.close()
    return {"message": f"Token {number} cancelled"}


@app.get("/check-alerts", summary="Check Who Is Near Turn")
def check_alerts():
    conn = get_conn()
    rows = conn.execute(
        "SELECT * FROM tokens WHERE status = 'waiting' ORDER BY number LIMIT 2"
    ).fetchall()
    alerts = []
    for person in rows:
        if person["alerted"] == 0:
            msg = f"{person['name']}, your token number {person['number']} is coming up soon!"
            print(f"SMS to {person['phone']}: {msg}")
            conn.execute("UPDATE tokens SET alerted = 1 WHERE number = ?", (person["number"],))
            alerts.append({"phone": person["phone"], "message": msg})
    conn.commit()
    conn.close()
    return alerts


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
    ahead = conn.execute(
        "SELECT COUNT(*) FROM tokens WHERE status = 'waiting' AND number < ?", (number,)
    ).fetchone()[0]
    conn.close()
    avg_minutes = get_avg_minutes()
    return {
        "number": number,
        "people_ahead": ahead,
        "avg_minutes": avg_minutes,
        "estimated_wait_minutes": ahead * avg_minutes,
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
    ahead = conn.execute(
        "SELECT COUNT(*) FROM tokens WHERE status = 'waiting' AND number < ?", (number,)
    ).fetchone()[0]
    conn.close()
    return {
        "number": row["number"],
        "name": row["name"],
        "status": row["status"],
        "people_ahead": ahead,
        "estimated_wait_minutes": ahead * get_avg_minutes() if row["status"] == "waiting" else 0,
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
