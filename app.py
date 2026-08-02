import io
import json
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from threading import Lock

import requests
from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request, send_file

load_dotenv()

app = Flask(__name__)

DATA_DIR = Path(os.environ.get("DATA_DIR", Path(__file__).parent / "data"))
_lock = Lock()

TMDB_API_KEY_ENV = os.environ.get("TMDB_API_KEY", "").strip()
TMDB_REGION       = os.environ.get("TMDB_REGION", "US").strip() or "US"
TMDB_BASE         = "https://api.themoviedb.org/3"

DEFAULT_SETTINGS = {
    "weightingEnabled": False,
    "reductionPercent": 50,
    "withinDays": 7,
    "tmdbApiKey": "",
    "plexUrl": "",
    "plexToken": "",
    "jellyfinUrl": "",
    "jellyfinApiKey": "",
}

SECRET_SETTINGS_KEYS = ("tmdbApiKey", "plexToken", "jellyfinApiKey")


def get_tmdb_api_key():
    """A key saved via the Settings panel takes priority over TMDB_API_KEY env var."""
    stored = (load_settings().get("tmdbApiKey") or "").strip()
    return stored or TMDB_API_KEY_ENV


def redact_settings(s):
    """Strip raw secrets (TMDB/Plex/Jellyfin) before settings are ever sent to the browser."""
    return {k: v for k, v in s.items() if k not in SECRET_SETTINGS_KEYS}


def settings_for_client(s=None):
    s = s if s is not None else load_settings()
    public = redact_settings(s)
    stored_key = (s.get("tmdbApiKey") or "").strip()
    if stored_key:
        public["tmdbApiKeySource"] = "settings"
    elif TMDB_API_KEY_ENV:
        public["tmdbApiKeySource"] = "env"
    else:
        public["tmdbApiKeySource"] = "none"
    public["plexConfigured"]     = bool((s.get("plexUrl") or "").strip() and (s.get("plexToken") or "").strip())
    public["jellyfinConfigured"] = bool((s.get("jellyfinUrl") or "").strip() and (s.get("jellyfinApiKey") or "").strip())
    return public


def _read(filename, default):
    path = DATA_DIR / filename
    if not path.exists():
        return default
    with path.open() as f:
        return json.load(f)


def _write(filename, data):
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    with (DATA_DIR / filename).open("w") as f:
        json.dump(data, f, indent=2)


def load_entries():    return _read("entries.json", [])
def save_entries(d):   _write("entries.json", d)
def load_history():    return _read("history.json", [])
def save_history(d):   _write("history.json", d)
def load_settings():   return {**DEFAULT_SETTINGS, **_read("settings.json", {})}
def save_settings(d):  _write("settings.json", d)
def load_lists():      return _read("lists.json", [])
def save_lists(d):     _write("lists.json", d)


DEFAULT_LIST_NAME = "My Titles"


def _backfill_list_ids(entries, list_name=DEFAULT_LIST_NAME):
    """Assigns entries entirely missing `listIds` (pre-lists-feature data) to a
    freshly created list. Entries that already have listIds (even []) are left
    alone. Mutates `entries` in place; returns True if anything changed.
    Caller must hold _lock and persist entries (and any new list) afterward.
    """
    legacy = [e for e in entries if "listIds" not in e]
    if not legacy:
        return False
    lists = load_lists()
    new_list = {"id": uuid.uuid4().hex, "name": list_name}
    lists.append(new_list)
    save_lists(lists)
    for e in legacy:
        e["listIds"] = [new_list["id"]]
    return True


def _run_startup_list_migration():
    # Runs at import time so it applies whether the app is started via
    # `python app.py`, `flask run`, or a gunicorn worker importing app:app —
    # the `if __name__ == "__main__"` block below never runs under gunicorn.
    with _lock:
        entries = load_entries()
        if _backfill_list_ids(entries):
            save_entries(entries)


_run_startup_list_migration()


@app.route("/")
def index():
    return render_template("index.html")


# ── Entries ──────────────────────────────────────────────────────────────────

def _clean_where_to_watch(raw):
    if not isinstance(raw, list):
        return []
    cleaned = []
    seen = set()
    for item in raw:
        if not isinstance(item, dict):
            continue
        name = (item.get("name") or "").strip()
        if not name or name in seen:
            continue
        source = item.get("source") if item.get("source") in ("tmdb", "custom") else "custom"
        cleaned.append({"name": name, "source": source})
        seen.add(name)
    return cleaned


def _clean_genres(raw):
    if not isinstance(raw, list):
        return []
    return [g.strip() for g in raw if isinstance(g, str) and g.strip()]


def _clean_list_ids(raw, valid_ids):
    if not isinstance(raw, list):
        return []
    cleaned = []
    seen = set()
    for item in raw:
        if not isinstance(item, str):
            continue
        item = item.strip()
        if not item or item in seen or item not in valid_ids:
            continue
        cleaned.append(item)
        seen.add(item)
    return cleaned


@app.route("/api/entries", methods=["GET"])
def get_entries():
    return jsonify(load_entries())


@app.route("/api/entries", methods=["POST"])
def add_entry():
    body = request.get_json(silent=True) or {}
    title = (body.get("title") or "").strip()
    if not title:
        return jsonify({"error": "Title is required"}), 400

    entry_type = body.get("type", "movie")
    if entry_type not in ("movie", "tv"):
        entry_type = "movie"

    entry = {
        "id":             uuid.uuid4().hex,
        "type":           entry_type,
        "tmdbId":         body.get("tmdbId"),
        "title":          title,
        "posterPath":     body.get("posterPath") or "",
        "overview":       body.get("overview") or "",
        "releaseYear":    body.get("releaseYear"),
        "runtimeMinutes": body.get("runtimeMinutes"),
        "genres":         _clean_genres(body.get("genres")),
        "category":       (body.get("category") or "").strip(),
        "weight":         max(1, min(999, int(body.get("weight", 100)))),
        "whereToWatch":   _clean_where_to_watch(body.get("whereToWatch")),
        "voteAverage":    body.get("voteAverage"),
        "tmdbFetchedAt":  body.get("tmdbFetchedAt") if body.get("tmdbId") else None,
        "listIds":        _clean_list_ids(body.get("listIds"), {l["id"] for l in load_lists()}),
    }

    with _lock:
        entries = load_entries()
        entries.append(entry)
        save_entries(entries)
    return jsonify(load_entries()), 201


@app.route("/api/entries/<entry_id>", methods=["PUT"])
def edit_entry(entry_id):
    body = request.get_json(silent=True) or {}
    with _lock:
        entries = load_entries()
        for entry in entries:
            if entry["id"] == entry_id:
                if "title" in body:
                    title = body["title"].strip()
                    if not title:
                        return jsonify({"error": "Title cannot be empty"}), 400
                    entry["title"] = title
                if "type" in body and body["type"] in ("movie", "tv"):
                    entry["type"] = body["type"]
                if "category" in body:
                    entry["category"] = body["category"].strip()
                if "weight" in body:
                    entry["weight"] = max(1, min(999, int(body["weight"])))
                if "genres" in body:
                    entry["genres"] = _clean_genres(body["genres"])
                if "releaseYear" in body:
                    entry["releaseYear"] = body["releaseYear"]
                if "runtimeMinutes" in body:
                    entry["runtimeMinutes"] = body["runtimeMinutes"]
                if "overview" in body:
                    entry["overview"] = body["overview"]
                if "posterPath" in body:
                    entry["posterPath"] = body["posterPath"]
                if "whereToWatch" in body:
                    entry["whereToWatch"] = _clean_where_to_watch(body["whereToWatch"])
                if "listIds" in body:
                    entry["listIds"] = _clean_list_ids(body["listIds"], {l["id"] for l in load_lists()})
                if "tmdbId" in body:
                    entry["tmdbId"] = body["tmdbId"]
                if "voteAverage" in body:
                    entry["voteAverage"] = body["voteAverage"]
                if "tmdbFetchedAt" in body:
                    entry["tmdbFetchedAt"] = body["tmdbFetchedAt"]

                save_entries(entries)
                return jsonify(entry)
    return jsonify({"error": "Entry not found"}), 404


@app.route("/api/entries/<entry_id>", methods=["DELETE"])
def delete_entry(entry_id):
    with _lock:
        entries = load_entries()
        remaining = [e for e in entries if e["id"] != entry_id]
        if len(remaining) == len(entries):
            return jsonify({"error": "Entry not found"}), 404
        save_entries(remaining)
    return jsonify(remaining)


# ── Lists ────────────────────────────────────────────────────────────────────
# A list is just a name; membership is many-to-many via each entry's listIds,
# so deleting a list never deletes entries — it only strips the id from them.

LIST_NAME_MAX = 40


def _clean_list_name(raw):
    return (raw or "").strip()[:LIST_NAME_MAX]


@app.route("/api/lists", methods=["GET"])
def get_lists():
    return jsonify(load_lists())


@app.route("/api/lists", methods=["POST"])
def add_list():
    body = request.get_json(silent=True) or {}
    name = _clean_list_name(body.get("name"))
    if not name:
        return jsonify({"error": "List name is required"}), 400
    with _lock:
        lists = load_lists()
        lists.append({"id": uuid.uuid4().hex, "name": name})
        save_lists(lists)
    return jsonify(load_lists()), 201


@app.route("/api/lists/<list_id>", methods=["PUT"])
def edit_list(list_id):
    body = request.get_json(silent=True) or {}
    with _lock:
        lists = load_lists()
        for l in lists:
            if l["id"] == list_id:
                if "name" in body:
                    name = _clean_list_name(body["name"])
                    if not name:
                        return jsonify({"error": "List name cannot be empty"}), 400
                    l["name"] = name
                save_lists(lists)
                return jsonify(l)
    return jsonify({"error": "List not found"}), 404


@app.route("/api/lists/<list_id>", methods=["DELETE"])
def delete_list(list_id):
    with _lock:
        lists = load_lists()
        remaining = [l for l in lists if l["id"] != list_id]
        if len(remaining) == len(lists):
            return jsonify({"error": "List not found"}), 404
        save_lists(remaining)

        entries = load_entries()
        for e in entries:
            if list_id in (e.get("listIds") or []):
                e["listIds"] = [lid for lid in e["listIds"] if lid != list_id]
        save_entries(entries)

    return jsonify({"lists": remaining, "entries": entries})


# ── History ───────────────────────────────────────────────────────────────────

@app.route("/api/history", methods=["GET"])
def get_history():
    return jsonify(load_history())


@app.route("/api/history", methods=["POST"])
def add_history():
    body = request.get_json(silent=True) or {}
    title = (body.get("title") or "").strip()
    if not title:
        return jsonify({"error": "title is required"}), 400
    entry_type = body.get("type", "movie")
    if entry_type not in ("movie", "tv"):
        entry_type = "movie"

    watched_at = datetime.now(timezone.utc).isoformat()
    if "watchedAt" in body:
        try:
            dt = datetime.fromisoformat(body["watchedAt"])
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            watched_at = dt.astimezone(timezone.utc).isoformat()
        except (ValueError, TypeError):
            return jsonify({"error": "Invalid watchedAt"}), 400

    entry = {
        "id":        uuid.uuid4().hex,
        "type":      entry_type,
        "entryId":   body.get("entryId", ""),
        "title":     title,
        "watchedAt": watched_at,
        "confirmed": bool(body.get("confirmed", False)),
        "source":    body.get("source", "wheel"),
    }
    with _lock:
        history = load_history()
        history.append(entry)
        history.sort(key=lambda e: e.get("watchedAt", ""), reverse=True)
        save_history(history)
    return jsonify(entry), 201


@app.route("/api/history/<entry_id>", methods=["PATCH"])
def patch_history(entry_id):
    body = request.get_json(silent=True) or {}
    with _lock:
        history = load_history()
        for entry in history:
            if entry["id"] == entry_id:
                if "confirmed" in body:
                    entry["confirmed"] = bool(body["confirmed"])
                save_history(history)
                return jsonify(entry)
    return jsonify({"error": "Entry not found"}), 404


@app.route("/api/history/<entry_id>", methods=["DELETE"])
def delete_history_entry(entry_id):
    with _lock:
        history = load_history()
        remaining = [e for e in history if e["id"] != entry_id]
        if len(remaining) == len(history):
            return jsonify({"error": "Not found"}), 404
        save_history(remaining)
    return jsonify(remaining)


# ── Settings ──────────────────────────────────────────────────────────────────

@app.route("/api/settings", methods=["GET"])
def get_settings():
    return jsonify(settings_for_client())


@app.route("/api/settings", methods=["PUT"])
def update_settings():
    body = request.get_json(silent=True) or {}
    with _lock:
        s = load_settings()
        if "weightingEnabled" in body:
            s["weightingEnabled"] = bool(body["weightingEnabled"])
        if "reductionPercent" in body:
            s["reductionPercent"] = max(1, min(99, int(body["reductionPercent"])))
        if "withinDays" in body:
            s["withinDays"] = max(1, min(365, int(body["withinDays"])))
        if "tmdbApiKey" in body:
            s["tmdbApiKey"] = (body["tmdbApiKey"] or "").strip()
        if "plexUrl" in body:
            s["plexUrl"] = (body["plexUrl"] or "").strip().rstrip("/")
        if "plexToken" in body:
            s["plexToken"] = (body["plexToken"] or "").strip()
        if "jellyfinUrl" in body:
            s["jellyfinUrl"] = (body["jellyfinUrl"] or "").strip().rstrip("/")
        if "jellyfinApiKey" in body:
            s["jellyfinApiKey"] = (body["jellyfinApiKey"] or "").strip()
        save_settings(s)
    return jsonify(settings_for_client(s))


# ── TMDB proxy ───────────────────────────────────────────────────────────────
# The TMDB API key lives server-side only — the browser never talks to TMDB
# directly, it calls these two routes instead.

def _tmdb_get(path, params=None):
    params = {**(params or {}), "api_key": get_tmdb_api_key()}
    resp = requests.get(f"{TMDB_BASE}{path}", params=params, timeout=8)
    resp.raise_for_status()
    return resp.json()


def _tmdb_error_message(prefix, e):
    # str(e) on a requests exception can embed the full request URL, api_key
    # included — never let that reach the client, even though it's their own key.
    if isinstance(e, requests.HTTPError) and e.response is not None:
        return f"{prefix}: TMDB returned HTTP {e.response.status_code}"
    return f"{prefix}: could not reach TMDB"


def _tmdb_search_normalized(query, media_type):
    data = _tmdb_get(f"/search/{media_type}", {"query": query, "include_adult": "false"})
    results = []
    for r in (data.get("results") or [])[:12]:
        title = r.get("title") or r.get("name") or ""
        date  = r.get("release_date") or r.get("first_air_date") or ""
        results.append({
            "tmdbId":      r.get("id"),
            "type":        media_type,
            "title":       title,
            "releaseYear": int(date[:4]) if date[:4].isdigit() else None,
            "posterPath":  r.get("poster_path") or "",
            "overview":    r.get("overview") or "",
        })
    return results


def _tmdb_fetch_details(media_type, tmdb_id):
    data = _tmdb_get(f"/{media_type}/{tmdb_id}", {"append_to_response": "watch/providers"})

    date = data.get("release_date") or data.get("first_air_date") or ""
    genres = [g["name"] for g in (data.get("genres") or [])]

    providers_by_region = ((data.get("watch/providers") or {}).get("results") or {})
    region_data = providers_by_region.get(TMDB_REGION, {})
    where_to_watch = []
    seen = set()
    for bucket in ("flatrate", "free", "ads"):
        for p in region_data.get(bucket, []):
            name = p.get("provider_name")
            if name and name not in seen:
                where_to_watch.append({"name": name, "source": "tmdb"})
                seen.add(name)

    result = {
        "tmdbId":       tmdb_id,
        "type":         media_type,
        "title":        data.get("title") or data.get("name") or "",
        "posterPath":   data.get("poster_path") or "",
        "overview":     data.get("overview") or "",
        "releaseYear":  int(date[:4]) if date[:4].isdigit() else None,
        "genres":       genres,
        "voteAverage":  data.get("vote_average"),
        "whereToWatch": where_to_watch,
    }
    if media_type == "movie":
        result["runtimeMinutes"] = data.get("runtime")
    else:
        result["numberOfSeasons"]  = data.get("number_of_seasons")
        result["numberOfEpisodes"] = data.get("number_of_episodes")

    return result


@app.route("/api/tmdb/search")
def tmdb_search():
    if not get_tmdb_api_key():
        return jsonify({"error": "A TMDB API key is not configured"}), 503

    query = (request.args.get("query") or "").strip()
    media_type = request.args.get("type", "movie")
    if media_type not in ("movie", "tv"):
        media_type = "movie"
    if not query:
        return jsonify([])

    try:
        results = _tmdb_search_normalized(query, media_type)
    except requests.RequestException as e:
        return jsonify({"error": _tmdb_error_message("TMDB search failed", e)}), 502
    return jsonify(results)


@app.route("/api/tmdb/details/<media_type>/<int:tmdb_id>")
def tmdb_details(media_type, tmdb_id):
    if not get_tmdb_api_key():
        return jsonify({"error": "A TMDB API key is not configured"}), 503
    if media_type not in ("movie", "tv"):
        return jsonify({"error": "type must be 'movie' or 'tv'"}), 400

    try:
        result = _tmdb_fetch_details(media_type, tmdb_id)
    except requests.RequestException as e:
        return jsonify({"error": _tmdb_error_message("TMDB lookup failed", e)}), 502
    return jsonify(result)


# ── Plex / Jellyfin import ────────────────────────────────────────────────────
# Auth is always header-based (never a token in the URL) so a raised exception's
# str(e) can never leak a credential the way a query-param token could.

def _plex_get(url, path, token, params=None):
    resp = requests.get(
        f"{url.rstrip('/')}{path}",
        headers={"Accept": "application/json", "X-Plex-Token": token},
        params=params, timeout=10,
    )
    resp.raise_for_status()
    return resp.json()


def _plex_extract_tmdb_id(item):
    for g in (item.get("Guid") or []):
        gid = g.get("id", "")
        if gid.startswith("tmdb://"):
            return gid.split("tmdb://", 1)[1]
    # Legacy Plex agents put it directly in the primary guid field instead.
    guid = item.get("guid", "")
    if "themoviedb://" in guid:
        return guid.split("themoviedb://", 1)[1].split("?", 1)[0]
    return None


def _plex_list_libraries(url, token):
    sections = _plex_get(url, "/library/sections", token).get("MediaContainer", {}).get("Directory", [])
    return [
        {"id": s["key"], "name": s.get("title", ""), "type": "movie" if s["type"] == "movie" else "tv"}
        for s in sections if s.get("type") in ("movie", "show")
    ]


def _plex_fetch_all_items(url, token, section_keys=None):
    sections = _plex_get(url, "/library/sections", token).get("MediaContainer", {}).get("Directory", [])
    items = []
    for s in sections:
        if s.get("type") not in ("movie", "show"):
            continue
        if section_keys is not None and s["key"] not in section_keys:
            continue
        data = _plex_get(url, f"/library/sections/{s['key']}/all", token, params={"includeGuids": 1})
        for m in data.get("MediaContainer", {}).get("Metadata", []):
            tmdb_id = _plex_extract_tmdb_id(m)
            items.append({
                "sourceTitle": m.get("title", ""),
                "sourceYear": m.get("year"),
                "type": "movie" if s["type"] == "movie" else "tv",
                "tmdbId": int(tmdb_id) if tmdb_id and tmdb_id.isdigit() else None,
            })
    return items


def _jellyfin_get(url, path, api_key, params=None):
    resp = requests.get(
        f"{url.rstrip('/')}{path}",
        headers={"X-Emby-Token": api_key},
        params=params, timeout=10,
    )
    resp.raise_for_status()
    return resp.json()


def _jellyfin_admin_user_id(url, api_key):
    users = _jellyfin_get(url, "/Users", api_key)
    if not users:
        raise ValueError("No Jellyfin users found")
    admin = next((u for u in users if (u.get("Policy") or {}).get("IsAdministrator")), users[0])
    return admin["Id"]


# Collection types that aren't watchable movie/TV content -- never offered as
# an importable "library" even though Jellyfin's /Views endpoint lists them.
JELLYFIN_SKIP_COLLECTION_TYPES = {"playlists", "music", "musicvideos", "boxsets", "books"}


def _jellyfin_list_libraries(url, api_key):
    user_id = _jellyfin_admin_user_id(url, api_key)
    views = _jellyfin_get(url, f"/Users/{user_id}/Views", api_key).get("Items", [])
    libraries = []
    for v in views:
        collection_type = (v.get("CollectionType") or "").lower()
        if collection_type in JELLYFIN_SKIP_COLLECTION_TYPES:
            continue
        item_type = "movie" if collection_type == "movies" else "tv" if collection_type == "tvshows" else "mixed"
        libraries.append({"id": v["Id"], "name": v.get("Name", ""), "type": item_type})
    return libraries


def _jellyfin_fetch_all_items(url, api_key, library_ids=None):
    user_id = _jellyfin_admin_user_id(url, api_key)
    base_params = {
        "IncludeItemTypes": "Movie,Series",
        "Recursive": "true",
        "Fields": "ProviderIds,ProductionYear",
    }

    raw_items = []
    if library_ids:
        for lib_id in library_ids:
            data = _jellyfin_get(url, f"/Users/{user_id}/Items", api_key, params={**base_params, "ParentId": lib_id})
            raw_items.extend(data.get("Items", []))
    else:
        raw_items = _jellyfin_get(url, f"/Users/{user_id}/Items", api_key, params=base_params).get("Items", [])

    items = []
    for it in raw_items:
        tmdb_id = (it.get("ProviderIds") or {}).get("Tmdb")
        items.append({
            "sourceTitle": it.get("Name", ""),
            "sourceYear": it.get("ProductionYear"),
            "type": "movie" if it.get("Type") == "Movie" else "tv",
            "tmdbId": int(tmdb_id) if tmdb_id and str(tmdb_id).isdigit() else None,
        })
    return items


@app.route("/api/media-servers/test", methods=["POST"])
def test_media_server():
    body = request.get_json(silent=True) or {}
    source = body.get("source")
    url = (body.get("url") or "").strip().rstrip("/")
    token = (body.get("token") or "").strip()
    if source not in ("plex", "jellyfin") or not url or not token:
        return jsonify({"error": "source, url, and token are required"}), 400
    try:
        if source == "plex":
            data = _plex_get(url, "/library/sections", token)
            libraries = [
                d["title"] for d in data.get("MediaContainer", {}).get("Directory", [])
                if d.get("type") in ("movie", "show")
            ]
            return jsonify({"ok": True, "libraries": libraries})
        info = _jellyfin_get(url, "/System/Info", token)
        return jsonify({"ok": True, "serverName": info.get("ServerName", "")})
    except requests.RequestException:
        return jsonify({"error": f"Could not connect to {source} at that URL — check the address and token"}), 502


@app.route("/api/media-servers/libraries", methods=["POST"])
def media_server_libraries():
    body = request.get_json(silent=True) or {}
    source = body.get("source")
    if source not in ("plex", "jellyfin"):
        return jsonify({"error": "source must be 'plex' or 'jellyfin'"}), 400

    s = load_settings()
    try:
        if source == "plex":
            if not s.get("plexUrl") or not s.get("plexToken"):
                return jsonify({"error": "Plex is not configured"}), 503
            libraries = _plex_list_libraries(s["plexUrl"], s["plexToken"])
        else:
            if not s.get("jellyfinUrl") or not s.get("jellyfinApiKey"):
                return jsonify({"error": "Jellyfin is not configured"}), 503
            libraries = _jellyfin_list_libraries(s["jellyfinUrl"], s["jellyfinApiKey"])
    except (requests.RequestException, ValueError):
        return jsonify({"error": f"Could not fetch your {source} libraries"}), 502
    return jsonify(libraries)


@app.route("/api/import/preview", methods=["POST"])
def import_preview():
    body = request.get_json(silent=True) or {}
    source = body.get("source")
    if source not in ("plex", "jellyfin"):
        return jsonify({"error": "source must be 'plex' or 'jellyfin'"}), 400
    if not get_tmdb_api_key():
        return jsonify({"error": "A TMDB API key is required to match imported titles"}), 503

    library_ids = body.get("libraries")
    if not isinstance(library_ids, list) or not library_ids:
        library_ids = None

    s = load_settings()
    try:
        if source == "plex":
            if not s.get("plexUrl") or not s.get("plexToken"):
                return jsonify({"error": "Plex is not configured"}), 503
            section_keys = set(library_ids) if library_ids else None
            items = _plex_fetch_all_items(s["plexUrl"], s["plexToken"], section_keys=section_keys)
        else:
            if not s.get("jellyfinUrl") or not s.get("jellyfinApiKey"):
                return jsonify({"error": "Jellyfin is not configured"}), 503
            items = _jellyfin_fetch_all_items(s["jellyfinUrl"], s["jellyfinApiKey"], library_ids=library_ids)
    except (requests.RequestException, ValueError):
        return jsonify({"error": f"Could not fetch your {source} library"}), 502

    existing_ids = {(e.get("type"), e.get("tmdbId")) for e in load_entries() if e.get("tmdbId")}
    candidates = []
    for item in items:
        candidate = {"sourceTitle": item["sourceTitle"], "sourceYear": item["sourceYear"], "type": item["type"]}
        details, confidence = None, "none"
        if item.get("tmdbId"):
            try:
                details, confidence = _tmdb_fetch_details(item["type"], item["tmdbId"]), "exact"
            except requests.RequestException:
                pass
        if details is None:
            try:
                hits = _tmdb_search_normalized(item["sourceTitle"], item["type"])
                if hits:
                    details, confidence = _tmdb_fetch_details(item["type"], hits[0]["tmdbId"]), "search"
            except requests.RequestException:
                pass
        candidate["matchConfidence"] = confidence
        if details:
            candidate.update(details)
            candidate["alreadyExists"] = (item["type"], details["tmdbId"]) in existing_ids
        else:
            candidate["tmdbId"] = None
            candidate["alreadyExists"] = False
        candidates.append(candidate)
    return jsonify(candidates)


@app.route("/api/import/commit", methods=["POST"])
def import_commit():
    body = request.get_json(silent=True) or {}
    items = body.get("items") or []
    if not isinstance(items, list) or not items:
        return jsonify({"error": "No items selected"}), 400
    with _lock:
        valid_list_ids = {l["id"] for l in load_lists()}
        list_ids = _clean_list_ids(body.get("listIds"), valid_list_ids)
        entries = load_entries()
        for item in items:
            entries.append({
                "id":             uuid.uuid4().hex,
                "type":           item.get("type", "movie"),
                "tmdbId":         item.get("tmdbId"),
                "title":          (item.get("title") or item.get("sourceTitle") or "").strip(),
                "posterPath":     item.get("posterPath") or "",
                "overview":       item.get("overview") or "",
                "releaseYear":    item.get("releaseYear"),
                "runtimeMinutes": item.get("runtimeMinutes"),
                "genres":         _clean_genres(item.get("genres")),
                "category":       "",
                "weight":         100,
                "whereToWatch":   _clean_where_to_watch(item.get("whereToWatch")),
                "voteAverage":    item.get("voteAverage"),
                "tmdbFetchedAt":  datetime.now(timezone.utc).isoformat() if item.get("tmdbId") else None,
                "listIds":        list_ids,
            })
        save_entries(entries)
    return jsonify(load_entries())


# ── Config export / import ────────────────────────────────────────────────────

@app.route("/api/config/default")
def get_default_config():
    path = Path(__file__).parent / "default_config.json"
    with path.open() as f:
        return jsonify(json.load(f))


@app.route("/api/config/export")
def export_config():
    config = {
        "version": 1,
        "entries": load_entries(),
        "lists": load_lists(),
        "settings": redact_settings(load_settings()),
    }
    data = json.dumps(config, indent=2).encode()
    return send_file(
        io.BytesIO(data),
        mimetype="application/json",
        as_attachment=True,
        download_name="watch-wheel-config.json",
    )


@app.route("/api/history/export")
def export_history():
    data = json.dumps({"version": 1, "history": load_history()}, indent=2).encode()
    return send_file(
        io.BytesIO(data),
        mimetype="application/json",
        as_attachment=True,
        download_name="watch-wheel-history.json",
    )


@app.route("/api/history/import", methods=["POST"])
def import_history():
    try:
        if "file" in request.files:
            payload = json.load(request.files["file"])
        else:
            payload = request.get_json(silent=True)

        entries = payload.get("history") if isinstance(payload, dict) else payload
        if not isinstance(entries, list):
            return jsonify({"error": "Invalid history file: expected a list of entries"}), 400

        normalized = []
        for e in entries:
            if not isinstance(e, dict):
                return jsonify({"error": "Invalid history file: entries must be objects"}), 400
            entry_type = e.get("type", "movie")
            if entry_type not in ("movie", "tv"):
                entry_type = "movie"
            normalized.append({
                "id":        e.get("id") or uuid.uuid4().hex,
                "type":      entry_type,
                "entryId":   e.get("entryId", ""),
                "title":     (e.get("title") or "").strip(),
                "watchedAt": e.get("watchedAt") or datetime.now(timezone.utc).isoformat(),
                "confirmed": bool(e.get("confirmed", False)),
                "source":    e.get("source", "wheel"),
            })

        normalized.sort(key=lambda e: e.get("watchedAt", ""), reverse=True)
        with _lock:
            save_history(normalized)
        return jsonify(load_history())
    except (json.JSONDecodeError, ValueError) as e:
        return jsonify({"error": f"Could not parse file: {e}"}), 400


@app.route("/api/history/clear", methods=["POST"])
def clear_history():
    with _lock:
        save_history([])
    return jsonify([])


@app.route("/api/config/clear", methods=["POST"])
def clear_config():
    with _lock:
        save_entries([])
        save_lists([])
        # Clearing your title list/weighting shouldn't also wipe saved service credentials.
        old_settings = load_settings()
        new_settings = DEFAULT_SETTINGS.copy()
        for key in ("tmdbApiKey", "plexUrl", "plexToken", "jellyfinUrl", "jellyfinApiKey"):
            new_settings[key] = old_settings.get(key, "")
        save_settings(new_settings)
    return jsonify({"entries": [], "lists": [], "settings": settings_for_client()})


@app.route("/api/config/import", methods=["POST"])
def import_config():
    try:
        if "file" in request.files:
            config = json.load(request.files["file"])
        else:
            config = request.get_json(silent=True) or {}

        if "entries" not in config:
            return jsonify({"error": "Invalid config: missing 'entries' key"}), 400

        with _lock:
            imported_entries = config["entries"]
            if isinstance(config.get("lists"), list):
                save_lists(config["lists"])
            # Older exports predate the lists feature entirely; give any entry
            # missing listIds a home instead of leaving it invisible everywhere.
            _backfill_list_ids(imported_entries, list_name="Imported")
            valid_ids = {l["id"] for l in load_lists()}
            for e in imported_entries:
                if "listIds" in e:
                    e["listIds"] = _clean_list_ids(e["listIds"], valid_ids)
            save_entries(imported_entries)

            if "settings" in config:
                # Imported files never carry a real key (export redacts it), so
                # preserve whatever key is already configured on this install.
                preserved_key = load_settings().get("tmdbApiKey", "")
                merged = {**DEFAULT_SETTINGS, **config["settings"]}
                merged["tmdbApiKey"] = config["settings"].get("tmdbApiKey") or preserved_key
                save_settings(merged)

        return jsonify({"entries": load_entries(), "lists": load_lists(), "settings": settings_for_client()})
    except (json.JSONDecodeError, ValueError) as e:
        return jsonify({"error": f"Could not parse file: {e}"}), 400


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)), debug=True)
