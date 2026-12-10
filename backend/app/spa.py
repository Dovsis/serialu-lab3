"""
Sukompiliuoto React (frontend/dist) servavimas per FastAPI.

Naudojama talpinant (Render): vienas serveris, vienas adresas ->
  /api/..., /docs  -> FastAPI endpoint'ai (registruoti ANKSCIAU, todel turi pirmenybe)
  /assets/...      -> JS/CSS failai (StaticFiles)
  /posters/x.webp  -> kiti statiniai failai is dist
  bet kas kita     -> index.html (React Router pats parodo reikiama puslapi)
"""
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles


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
        # root in file.parents - apsauga nuo "../" (path traversal)
        if path and file.is_file() and root in file.parents:
            return FileResponse(file)
        return FileResponse(index)
