import os, time, hashlib
from pathlib import Path
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
import requests

load_dotenv()

PUBLIC_KEY  = os.getenv("MARVEL_PUBLIC_KEY")
PRIVATE_KEY = os.getenv("MARVEL_PRIVATE_KEY")

if not PUBLIC_KEY or not PRIVATE_KEY:
    raise RuntimeError("Defina MARVEL_PUBLIC_KEY e MARVEL_PRIVATE_KEY no .env")

ALLOWED = set(filter(None, (os.getenv("ALLOWED_ORIGINS") or "").split(",")))

app = FastAPI(title="MarvelApp Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(ALLOWED) or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

MARVEL_BASE = "https://gateway.marvel.com/v1/public"

WHITELIST = {"/characters", "/comics", "/series", "/creators", "/events"}
CREATORS_FILTER_SUPPORTED = {"/comics", "/series", "/events"}


def marvel_request(path: str, params: dict):
    ts = str(int(time.time()*1000))
    to_hash = f"{ts}{PRIVATE_KEY}{PUBLIC_KEY}".encode()
    md5 = hashlib.md5(to_hash).hexdigest()
    auth = {"ts": ts, "apikey": PUBLIC_KEY, "hash": md5}
    q = {**params, **auth}
    url = f"{MARVEL_BASE}{path}"
    try:
        r = requests.get(url, params=q, timeout=15)
        if r.status_code == 200:
            return r.json()
        return JSONResponse(status_code=r.status_code, content=r.json())
    except requests.RequestException as e:
        raise HTTPException(status_code=502, detail=str(e))


def map_search_params(resource: str, q: str):
    if not q:
        return {}
    if resource in ("characters",):
        return {"nameStartsWith": q}
    if resource in ("comics", "series", "events"):
        return {"titleStartsWith": q}
    if resource in ("creators",):
        return {"nameStartsWith": q}
    return {}


@app.get("/api/{resource}")
def list_resource(
    resource: str,
    q: str | None = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    orderBy: str | None = Query(default=None),
    comics: int | None = Query(default=None),
    series: int | None = Query(default=None),
    events: int | None = Query(default=None),
    creators: int | None = Query(default=None),
):
    path = f"/{resource}"
    if path not in WHITELIST:
        raise HTTPException(404, "Recurso não permitido")

    base_params = {"limit": limit, "offset": offset}
    if orderBy:
        base_params["orderBy"] = orderBy
    base_params.update(map_search_params(resource, q or ""))

    if comics is not None:
        base_params["comics"] = comics
    if series is not None:
        base_params["series"] = series
    if events is not None:
        base_params["events"] = events
    if creators is not None and path in CREATORS_FILTER_SUPPORTED:
        base_params["creators"] = creators

    return marvel_request(path, base_params)


@app.get("/api/{resource}/{item_id}")
def get_detail(resource: str, item_id: int):
    path = f"/{resource}/{item_id}"
    if f"/{resource}" not in WHITELIST:
        raise HTTPException(404, "Recurso não permitido")
    return marvel_request(path, {})


@app.get("/api/search/comics")
def search_comics(q: str = "", limit: int = 10):
    params = {"limit": limit}
    if q:
        params["titleStartsWith"] = q
    return marvel_request("/comics", params)

@app.get("/api/search/series")
def search_series(q: str = "", limit: int = 10):
    params = {"limit": limit}
    if q:
        params["titleStartsWith"] = q
    return marvel_request("/series", params)

@app.get("/api/search/events")
def search_events(q: str = "", limit: int = 10):
    params = {"limit": limit}
    if q:
        params["nameStartsWith"] = q
    return marvel_request("/events", params)

@app.get("/api/search/creators")
def search_creators(q: str = "", limit: int = 10):
    params = {"limit": limit}
    if q:
        params["nameStartsWith"] = q
    return marvel_request("/creators", params)

# --- SPA build ---
FRONTEND_DIR = Path(__file__).parent / "frontend"
INDEX_FILE = FRONTEND_DIR / "index.html"

if FRONTEND_DIR.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="spa")

    @app.exception_handler(404)
    async def spa_fallback(request, exc):
        if request.url.path.startswith("/api"):
            return JSONResponse({"detail": "Not Found"}, status_code=404)
        if INDEX_FILE.exists():
            return HTMLResponse(INDEX_FILE.read_text(encoding="utf-8"))
        return JSONResponse({"detail": "Front-end build não encontrado"}, status_code=404)
