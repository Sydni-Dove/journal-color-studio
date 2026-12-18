"""Single-worker private preview. Only the local owner CLI may import snapshots or grant access."""

import asyncio
import hashlib
import json
import os
import re
import secrets
import sqlite3
import sys
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

from fastapi import Depends, FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.security import HTTPBearer
from pydantic import BaseModel, ConfigDict, Field

from render import ROOT, render

os.umask(0o077)
home = Path(os.environ.get("DOVE_PREVIEW_DIR", Path.home() / ".dove-preview")).resolve()
if home.is_relative_to(ROOT):
    raise RuntimeError("Use private storage outside the website")
bucket = home / "private"
bucket.mkdir(parents=True, exist_ok=True)
db = sqlite3.connect(home / "preview.db", isolation_level=None, check_same_thread=False)
db.row_factory = sqlite3.Row
db.executescript("""
CREATE TABLE IF NOT EXISTS agent_keys(hash TEXT PRIMARY KEY,label TEXT,projects TEXT,revoked INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS export_jobs(id TEXT PRIMARY KEY,agent TEXT,created INTEGER,spec TEXT,status TEXT,attempt INTEGER DEFAULT 1,result TEXT,expires INTEGER,token TEXT);
""")


def now():
    return int(time.time())


def digest(s):
    return hashlib.sha256(s.encode()).hexdigest()


def audit(event, agent, job=""):
    with (home / "activity.jsonl").open("a") as f:
        print(json.dumps([now(), event, agent[:12], job]), file=f)


def snapshot(pid):
    return json.loads((home / (pid + ".json")).read_text())


class Export(BaseModel):
    model_config = ConfigDict(extra="forbid")
    project: str = Field(
        min_length=1,
        max_length=160,
        description="Granted snapshot ID or unique exact name",
    )
    journal: (
        Literal["dream", "prayer", "warrior", "warring", "mwg", "mwg:planner2027", "jg"]
        | None
    ) = None
    part: Literal["whole", "cover", "interior"] = "whole"
    palette: str | None = Field(None, max_length=120)
    arrangement: int = Field(1, ge=1, le=100)


class Batch(BaseModel):
    items: list[Export] = Field(min_length=1, max_length=66)


def cleanup():
    for row in db.execute(
        "SELECT id FROM export_jobs WHERE expires<=? AND status='ready'", (now(),)
    ).fetchall():
        (bucket / (row["id"] + ".pdf")).unlink(missing_ok=True)
        db.execute(
            "UPDATE export_jobs SET status='expired',token=NULL WHERE id=?",
            (row["id"],),
        )
    db.execute(
        "DELETE FROM export_jobs WHERE created<? AND status in ('expired','failed','cancelled')",
        (now() - 604800,),
    )


async def worker():
    db.execute(
        "UPDATE export_jobs SET status='failed' WHERE status NOT IN ('queued','ready','expired','failed','cancelled')"
    )
    for file in bucket.glob("*.tmp"):
        file.unlink()
    while True:
        cleanup()
        row = db.execute(
            "SELECT j.* FROM export_jobs j JOIN agent_keys k ON j.agent=k.hash WHERE j.status='queued' AND k.revoked=0 ORDER BY j.rowid LIMIT 1"
        ).fetchone()
        if row is None:
            await asyncio.sleep(1)
            continue
        jid = row["id"]
        path = bucket / (jid + ".tmp")

        def stage(s, jid=jid, row=row):
            db.execute("UPDATE export_jobs SET status=? WHERE id=?", (s, jid))
            audit(s, row["agent"], jid)

        stage("loading")
        try:
            if sum(p.stat().st_size for p in bucket.glob("*.pdf")) > 1024**3:
                raise ValueError("Storage full")
            spec = json.loads(row["spec"])
            data = snapshot(spec["project"])
            if "productType" in data and spec["palette"]:
                data["colors"].update(
                    paletteId=spec["palette"],
                    arrangement=spec["arrangement"] - 1,
                    overrides={},
                )
            result = await asyncio.wait_for(render(data, spec, path, stage), 240)
            if path.stat().st_size > 100 * 1024**2:
                raise ValueError("File too large")
            with path.open("rb") as source:
                result["sha256"] = hashlib.file_digest(source, "sha256").hexdigest()
            if db.execute(
                "SELECT revoked FROM agent_keys WHERE hash=?", (row["agent"],)
            ).fetchone()[0]:
                stage("cancelled")
                continue
            path.replace(bucket / (jid + ".pdf"))
            db.execute(
                "UPDATE export_jobs SET result=?,expires=?,token=? WHERE id=?",
                (json.dumps(result), now() + 3600, secrets.token_urlsafe(32), jid),
            )
            stage("ready")
        except Exception as exc:  # noqa: BLE001 - isolate browser and validation failures per job
            phase = db.execute(
                "SELECT status FROM export_jobs WHERE id=?", (jid,)
            ).fetchone()[0]
            db.execute(
                "UPDATE export_jobs SET result=? WHERE id=?",
                (json.dumps({"error": type(exc).__name__, "phase": phase}), jid),
            )
            stage("failed")
        finally:
            path.unlink(missing_ok=True)


@asynccontextmanager
async def lifespan(app):
    task = asyncio.create_task(worker())
    try:
        yield
    finally:
        task.cancel()
        await asyncio.gather(task, return_exceptions=True)


app = FastAPI(
    title="Dove Studio private export preview",
    version="0.1",
    lifespan=lifespan,
    docs_url=None,
    redoc_url=None,
)
rates = {}


bearer = Depends(HTTPBearer())


async def auth(credentials=bearer):
    key = digest(credentials.credentials)
    row = db.execute(
        "SELECT * FROM agent_keys WHERE hash=? AND revoked=0", (key,)
    ).fetchone()
    if not row:
        raise HTTPException(401, "Invalid or revoked key")
    window = now() // 60
    n = rates.get(key, (0, 0))
    rates[key] = (window, n[1] + 1 if n[0] == window else 1)
    if rates[key][1] > 120:
        raise HTTPException(429, "Limit 120 requests per minute")
    return row


authorized = Depends(auth)


@app.get("/projects")
async def projects(key=authorized):
    return [
        {
            "id": p,
            "name": snapshot(p)["name"],
            "studio": "product" if "productType" in snapshot(p) else "color",
        }
        for p in json.loads(key["projects"])
    ]


def quota(key, n):
    used = db.execute(
        "SELECT coalesce(sum(attempt),0) FROM export_jobs WHERE created>?",
        (now() - 86400,),
    ).fetchone()[0]
    if used + n > 100:
        raise HTTPException(429, "Preview limit of 100 renders per day")


@app.post("/exports", status_code=202)
async def submit(batch: Batch, key=authorized):
    quota(key, len(batch.items))
    allowed = await projects(key)
    rows = []
    for item in batch.items:
        match = [p for p in allowed if item.project == p["id"]] or [
            p for p in allowed if item.project == p["name"]
        ]
        if len(match) != 1:
            raise HTTPException(404, "Unknown or ambiguous project")
        p = match[0]
        item.project = p["id"]
        if item.arrangement != 1 and not item.palette:
            raise HTTPException(422, "Specify a palette")
        if p["studio"] == "product":
            if item.journal or item.part != "whole":
                raise HTTPException(422, "Product exports use the saved print plan")
            if item.palette:
                catalog = json.loads(
                    Path(__file__).with_name("catalog.json").read_text()
                )
                pal = next(
                    (v for v in catalog if item.palette in (v["id"], v["name"])), None
                )
                mode = (
                    "white"
                    if snapshot(item.project)["colors"].get("paper") == "white"
                    else "count"
                )
                if not pal or item.arrangement > pal[mode]:
                    raise HTTPException(422, "Invalid Product palette or arrangement")
                item.palette = pal["id"]
        elif not item.journal:
            raise HTTPException(422, "Select a Color Studio journal")
        rows.append(
            (
                secrets.token_hex(16),
                key["hash"],
                now(),
                item.model_dump_json(),
                "queued",
            )
        )
    db.execute("BEGIN")
    try:
        db.executemany(
            "INSERT INTO export_jobs(id,agent,created,spec,status) VALUES(?,?,?,?,?)",
            rows,
        )
        db.commit()
    except Exception:
        db.rollback()
        raise
    for row in rows:
        audit("queued", key["hash"], row[0])
    return {"jobs": [r[0] for r in rows]}


def owned(jid, key):
    row = db.execute(
        "SELECT * FROM export_jobs WHERE id=? AND agent=?", (jid, key["hash"])
    ).fetchone()
    if not row:
        raise HTTPException(404)
    return row


@app.get("/exports/{jid}")
async def status(jid: str, key=authorized):
    row = owned(jid, key)
    spec = json.loads(row["spec"])
    result = dict(
        status=row["status"],
        attempt=row["attempt"],
        spec=spec,
        **json.loads(row["result"] or "{}"),
    )
    if row["status"] == "ready":
        if row["expires"] <= now():
            return {"status": "expired"}
        result.update(
            download="/files/" + jid + "/" + row["token"],
            expires=row["expires"],
            filename=filename(spec, jid),
        )
    return result


@app.post("/exports/{jid}/retry", status_code=202)
async def retry(jid: str, key=authorized):
    row = owned(jid, key)
    if (
        row["status"] != "failed"
        or row["attempt"] >= 2
        or row["created"] <= now() - 86400
    ):
        raise HTTPException(409)
    quota(key, 1)
    db.execute(
        "UPDATE export_jobs SET status='queued',result=NULL,attempt=attempt+1 WHERE id=?",
        (jid,),
    )
    audit("retry", key["hash"], jid)
    return {"job": jid}


def filename(s, jid):
    label = "-".join(
        str(s[k] or "")
        for k in ("project", "journal", "palette", "arrangement", "part")
    )
    return re.sub("[^A-Za-z0-9]+", "-", label)[:145] + "-" + jid[:8] + ".pdf"


@app.get("/files/{jid}/{token}", response_class=FileResponse)
async def download(jid: str, token: str):
    row = db.execute(
        "SELECT j.* FROM export_jobs j JOIN agent_keys k ON k.hash=j.agent WHERE j.id=? AND j.status='ready' AND j.expires>? AND k.revoked=0",
        (jid, now()),
    ).fetchone()
    if not row or not secrets.compare_digest(row["token"].encode(), token.encode()):
        raise HTTPException(404)
    audit("download", row["agent"], jid)
    return FileResponse(
        bucket / (jid + ".pdf"),
        filename=filename(json.loads(row["spec"]), jid),
        media_type="application/pdf",
        headers={
            "Cache-Control": "private, no-store",
            "Referrer-Policy": "no-referrer",
        },
    )


if __name__ == "__main__":
    cmd, *args = sys.argv[1:]
    if cmd == "import":
        pid, file = args
        if not re.fullmatch("[A-Za-z0-9_-]{1,80}", pid):
            raise ValueError("Bad ID")
        data = json.loads(Path(file).read_text())
        if not data.get("name"):
            raise ValueError("Missing name")
        with (home / (pid + ".json")).open("x") as f:
            json.dump(data, f)
    elif cmd == "grant":
        label, *ids = args
        if not ids or any(
            not re.fullmatch("[A-Za-z0-9_-]{1,80}", p) or not snapshot(p) for p in ids
        ):
            raise ValueError("Invalid grant")
        secret = secrets.token_urlsafe(32)
        db.execute(
            "INSERT INTO agent_keys(hash,label,projects) VALUES(?,?,?)",
            (digest(secret), label, json.dumps(ids)),
        )
        audit("grant", digest(secret))
        print(secret)
    elif cmd == "revoke":
        db.execute("UPDATE agent_keys SET revoked=1 WHERE label=?", (args[0],))
        db.execute(
            "UPDATE export_jobs SET status='cancelled' WHERE status='queued' AND agent IN (SELECT hash FROM agent_keys WHERE revoked=1)"
        )
        audit("revoke", digest(args[0]))
    elif cmd == "schema":
        print(json.dumps(app.openapi(), indent=2))
