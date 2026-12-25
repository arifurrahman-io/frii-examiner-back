#!/usr/bin/env python3
from pathlib import Path

p = Path("/var/www/frii-examiner-api/.env")
lines = p.read_text().splitlines()
out = []
for line in lines:
    if line.startswith("CLIENT_URL="):
        line = "CLIENT_URL=https://exam.smarteducationbd.com"
    if line.startswith("CORS_ORIGIN="):
        parts = [x.strip() for x in line.split("=", 1)[1].split(",") if x.strip()]
        for n in [
            "https://exam.smarteducationbd.com",
            "https://frii-examiner.vercel.app",
        ]:
            if n not in parts:
                parts.append(n)
        line = "CORS_ORIGIN=" + ",".join(parts)
    out.append(line)
p.write_text("\n".join(out) + "\n")
print("env updated")
