"""Submit a batch and save each verified file without logging keys or capability URLs."""

import argparse
import getpass
import hashlib
import json
import os
import time
from pathlib import Path

import httpx


def collect(client, headers, batch, output):
    response = client.post("/exports", headers=headers, json=batch)
    response.raise_for_status()
    pending = set(response.json()["jobs"])
    failed = []
    deadline = time.monotonic() + 3600 * 10
    while pending:
        if time.monotonic() > deadline:
            raise TimeoutError("Pending jobs: " + ",".join(pending))
        for jid in list(pending):
            response = client.get("/exports/" + jid, headers=headers)
            if response.status_code == 429:
                time.sleep(60)
                break
            response.raise_for_status()
            result = response.json()
            if result["status"] == "ready":
                data = client.get(result["download"])
                if (
                    data.status_code != 200
                    or hashlib.sha256(data.content).hexdigest() != result["sha256"]
                ):
                    raise ValueError("Failed download verification for " + jid)
                path = output / Path(result["filename"]).name
                with path.open("xb") as f:
                    f.write(data.content)
                print(path, result["pages"], "pages", flush=True)
                pending.remove(jid)
            elif result["status"] in ("failed", "cancelled", "expired"):
                print(
                    jid,
                    result["status"],
                    result.get("phase"),
                    result.get("error"),
                    flush=True,
                )
                failed.append(jid)
                pending.remove(jid)
            time.sleep(0.6)
        if pending:
            time.sleep(2)
    return failed


if __name__ == "__main__":
    os.umask(0o077)
    parser = argparse.ArgumentParser()
    parser.add_argument("batch", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    token = os.getenv("DOVE_AGENT_KEY") or getpass.getpass("Agent key: ")
    with httpx.Client(
        base_url="http://127.0.0.1:8765", trust_env=False, timeout=120
    ) as client:
        failures = collect(
            client,
            {"Authorization": "Bearer " + token},
            json.loads(args.batch.read_text()),
            args.output,
        )
        raise SystemExit(int(bool(failures)))
