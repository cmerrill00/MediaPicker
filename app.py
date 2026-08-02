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
}


def get_tmdb_api_key():
    """A key saved via the Settings panel takes priority over TMDB_API_KEY env var."""
    stored = (load_settings().get("tmdbApiKey") or "").strip()
    return stored or TMDB_API_KEY_ENV


def redact_settings(s):
    """Strip the raw TMDB key before settings are ever sent to the browser."""
    return {k: v for k, v in s.items() if k != "tmdbApiKey"}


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
        "disabled":       bool(body.get("disabled", False)),
        "notes":          body.get("notes", ""),
        "whereToWatch":   _clean_where_to_watch(body.get("whereToWatch")),
        "voteAverage":    body.get("voteAverage"),
        "tmdbFetchedAt":  body.get("tmdbFetchedAt") if body.get("tmdbId") else None,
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
                if "disabled" in body:
                    entry["disabled"] = bool(body["disabled"])
                if "notes" in body:
                    entry["notes"] = body["notes"]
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
        data = _tmdb_get(f"/search/{media_type}", {"query": query, "include_adult": "false"})
    except requests.RequestException as e:
        return jsonify({"error": _tmdb_error_message("TMDB search failed", e)}), 502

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
    return jsonify(results)


@app.route("/api/tmdb/details/<media_type>/<int:tmdb_id>")
def tmdb_details(media_type, tmdb_id):
    if not get_tmdb_api_key():
        return jsonify({"error": "A TMDB API key is not configured"}), 503
    if media_type not in ("movie", "tv"):
        return jsonify({"error": "type must be 'movie' or 'tv'"}), 400

    try:
        data = _tmdb_get(f"/{media_type}/{tmdb_id}", {"append_to_response": "watch/providers"})
    except requests.RequestException as e:
        return jsonify({"error": _tmdb_error_message("TMDB lookup failed", e)}), 502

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

    return jsonify(result)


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
        # Clearing your title list/weighting shouldn't also wipe a saved TMDB key.
        preserved_key = load_settings().get("tmdbApiKey", "")
        new_settings = DEFAULT_SETTINGS.copy()
        new_settings["tmdbApiKey"] = preserved_key
        save_settings(new_settings)
    return jsonify({"entries": [], "settings": settings_for_client()})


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
            save_entries(config["entries"])
            if "settings" in config:
                # Imported files never carry a real key (export redacts it), so
                # preserve whatever key is already configured on this install.
                preserved_key = load_settings().get("tmdbApiKey", "")
                merged = {**DEFAULT_SETTINGS, **config["settings"]}
                merged["tmdbApiKey"] = config["settings"].get("tmdbApiKey") or preserved_key
                save_settings(merged)

        return jsonify({"entries": load_entries(), "settings": settings_for_client()})
    except (json.JSONDecodeError, ValueError) as e:
        return jsonify({"error": f"Could not parse file: {e}"}), 400


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)), debug=True)
