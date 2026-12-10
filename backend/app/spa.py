import mimetypes
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

# python:3.12-slim nezino .webp tipo
mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("image/svg+xml", ".svg")


def mount_frontend(app: FastAPI, dist: str) -> None:
    root = Path(dist).resolve()
    index = root / "index.html"
    if not index.is_file():
        return  # nera build'o - servuojam tik API

    app.mount("/assets", StaticFiles(directory=root / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str):
        if path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not Found")  # nezinomas API kelias - JSON 404
        file = (root / path).resolve()
        # apsauga nuo ../
        if path and file.is_file() and root in file.parents:
            return FileResponse(file)
        return FileResponse(index)
