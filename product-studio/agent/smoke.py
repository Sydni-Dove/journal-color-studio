"""Exercise the complete HTTP interface with isolated credentials and fictional artwork."""

import hashlib
import json
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from fastapi.testclient import TestClient

with tempfile.TemporaryDirectory() as tmp:
    os.environ["DOVE_PREVIEW_DIR"] = tmp
    import sqlite3

    from api import app, home

    db = sqlite3.connect(home / "preview.db", isolation_level=None)

    def cli(*args):
        return subprocess.check_output(
            [sys.executable, "api.py", *args], text=True
        ).strip()

    color = Path(tmp) / "fixture"
    color.write_text(
        json.dumps(
            {
                "name": "Preview Color",
                "_agentFiles": [
                    {
                        "id": "example",
                        "name": "Sample",
                        "data": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
                    }
                ],
            }
        )
    )
    cli("import", "planner", sys.argv[1])
    cli("import", "colors", color)

    def grant(label, *ids):
        return {"Authorization": "Bearer " + cli("grant", label, *ids)}

    a = grant("test", "planner", "colors")
    b = grant("other", "colors")
    with TestClient(app) as c:
        assert c.get("/projects").status_code == 401
        assert (
            c.post(
                "/exports", headers=b, json={"items": [{"project": "planner"}]}
            ).status_code
            == 404
        )
        batch = {
            "items": [
                {"project": "Artwork QA Planner"},
                {
                    "project": "colors",
                    "journal": "prayer",
                    "part": "cover",
                    "palette": "Berry Pink",
                },
            ]
        }
        jobs = c.post("/exports", headers=a, json=batch).json()["jobs"]
        for i, j in enumerate(jobs):
            path = "/exports/" + j
            assert c.get(path, headers=b).status_code == 404
            for _ in range(300):
                v = c.get(path, headers=a).json()
                if v["status"] in ["ready", "failed"]:
                    break
                time.sleep(2)
            print(
                v["status"], v.get("phase"), v.get("error"), v.get("pages"), flush=True
            )
            assert v["status"] == "ready" and v["pages"] == [92, 2][i]
            assert v["widthPt"] == 630 and v["heightPt"] == 810
            r = c.get(v["download"])
            assert (
                r.status_code == 200
                and hashlib.sha256(r.content).hexdigest() == v["sha256"]
            )
            Path(sys.argv[2], f"example-{i}.pdf").write_bytes(r.content)
            if i == 0:
                db.execute("UPDATE export_jobs SET expires=0 WHERE id=?", (j,))
                assert c.get(v["download"]).status_code == 404
        cli("revoke", "test")
        assert (
            c.get("/projects", headers=a).status_code == 401
            and c.get(v["download"]).status_code == 404
        )
        print("PASS")
