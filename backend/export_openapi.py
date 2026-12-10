"""Eksportuoja OpenAPI specifikacija i docs/openapi.json (paleisti po API pakeitimu)."""
import json
from pathlib import Path

from app.main import app

out = Path("docs/openapi.json")
out.parent.mkdir(exist_ok=True)
out.write_text(json.dumps(app.openapi(), ensure_ascii=False, indent=2), encoding="utf-8")
print(f"OpenAPI specifikacija issaugota: {out}")
