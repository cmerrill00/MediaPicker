# Watch Wheel

A self-hosted web app that helps you decide what to watch. Add movies and TV shows — searched from TMDB or entered manually — spin the wheel, and let chance make the call. Built with Flask and deployable via Docker.

---

## Features

- **Spinning wheel** — weighted random selection with proportional slice sizes
- **TMDB search-as-you-type** — search for a title when adding it; poster, genres, release year, runtime, and known streaming providers are pulled in automatically
- **Manual entry** — add anything TMDB doesn't have (or a personal file from your own media server) with the same form
- **Import from Plex/Jellyfin** — connect a Plex and/or Jellyfin server and bulk-import your library, matched against TMDB, with a review screen before anything is added
- **Movies & TV in one list** — type is just a filter, not a separate mode
- **Multiple lists** — organize titles into named, many-to-many lists (e.g. "Kids", "My Library"); a title can belong to any number of lists, and the wheel and title list can be scoped to just one or show everything
- **Genre & streaming filters** — filter chips for type (Movie/TV), genre (OR logic), and where-to-watch (OR logic)
- **Where to watch** — streaming services pulled from TMDB's watch-provider data, plus freely-editable custom tags for personal media servers (Plex, Jellyfin, Emby, or anything else)
- **Watch history** — every spin is logged with date and time; mark entries as watched
- **Manually add history entries** — log something you watched that the wheel didn't pick, with any title and any date/time, so it counts toward weighting
- **Recency weighting** — reduce the odds of recently watched titles appearing on the wheel
- **Per-entry spin weight** — assign a custom weight percentage (1–999%) to make any title more or less likely
- **Inline editing** — edit any field directly in the title list without a separate screen
- **Refresh TMDB data in bulk** — one settings-panel button re-fetches poster/genres/overview/rating/streaming providers for every TMDB-linked title
- **Backup & restore** — export and import your full configuration, or your watch history, as JSON files
- **Built-in defaults** — load a curated starter list of 24 movies and 16 TV shows across a range of genres
- **Dark theme UI** — settings panel, help modal, and filter chips, with 10 selectable themes

---

## Getting Started

### TMDB API Key (optional, but recommended)

Search-as-you-type and auto-filled metadata (poster, genres, year, runtime, streaming providers) require a free [TMDB](https://www.themoviedb.org/) API key:

1. Create a TMDB account, then request an API key from your [account settings](https://www.themoviedb.org/settings/api).
2. Add it one of two ways:
   - **In the app** — open the ⚙ settings panel, paste it into **TMDB API Key**, and click **Save Key**. Takes effect immediately, no restart needed. Stored in `data/settings.json`, and never included in exported config files. This is the easiest option and works the same whether you're running locally or in Docker.
   - **As an environment variable** — set `TMDB_API_KEY` (see [Configuration](#configuration) below). Useful if you'd rather not have the key stored in the app's data directory.

If both are set, the key entered in the app takes priority. Without either, search is disabled but manual entry still works fully — nothing else is affected.

### Docker — prebuilt image (easiest)

A prebuilt image is published to GitHub Container Registry on every push to `main`. Create a `docker-compose.yml`:

```yaml
services:
  watch-wheel:
    image: ghcr.io/cmerrill00/mediapicker:latest
    container_name: watch-wheel
    ports:
      - "5050:5000"
    volumes:
      - watch-wheel-data:/data
    environment:
      - TMDB_API_KEY=your_key_here   # optional, can also be set later in the app's settings panel
      - TMDB_REGION=US
    restart: unless-stopped

volumes:
  watch-wheel-data:
```

Then:

```bash
docker compose up -d
```

Images are built automatically by GitHub Actions on every push to `main` and tagged `latest` plus the commit SHA.

### Docker — build from source

```bash
git clone https://github.com/cmerrill00/MediaPicker.git
cd MediaPicker
TMDB_API_KEY=your_key_here docker compose up -d
```

Or set `TMDB_API_KEY` (and optionally `TMDB_REGION`, default `US`) in a `.env` file next to `docker-compose.yml`:

```
TMDB_API_KEY=your_key_here
TMDB_REGION=US
```

Open [http://localhost:5050](http://localhost:5050) in your browser.

Data is persisted in a named Docker volume (`watch-wheel-data`) and survives container restarts and rebuilds.

To rebuild after pulling updates:

```bash
docker compose up -d --build
```

### Local Development

**Requirements:** Python 3.12+

```bash
cd MediaPicker
python -m venv .venv
source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
export TMDB_API_KEY=your_key_here   # optional
python app.py
```

Open [http://localhost:5000](http://localhost:5000) in your browser. Data files are stored in a `data/` directory created automatically on first run.

---

## Configuration

| Environment Variable | Default | Description |
|---|---|---|
| `DATA_DIR` | `./data` | Directory where JSON data files are stored |
| `PORT` | `5000` | Port the app listens on |
| `TMDB_API_KEY` | *(none)* | TMDB API key; without it, search/auto-fill is disabled but manual entry still works |
| `TMDB_REGION` | `US` | Region code used to look up streaming-provider availability |

To change the host port when using Docker, edit the `ports` mapping in `docker-compose.yml`.

---

## Usage

### The Wheel

Click **Spin the Wheel** to randomly select from your title list. The yellow triangle at the top is the pointer. The button is disabled until you have at least two titles matching the active filters.

### Adding Titles

Click **+ Add Title**, choose Movie or TV Show, and start typing — matching results (with posters) appear as you type. Click a result to pre-fill its poster, genres, release year, runtime, and known streaming providers. Review and adjust anything before saving.

If a title isn't in TMDB — or you want to add a personal file from your own media server — click **Add manually** to fill in the same fields by hand.

| Field | Description |
|---|---|
| Title | Movie or show name (required) |
| Type | Movie or TV Show |
| Category | Optional freeform grouping, e.g. "Date Night" or "Kids" |
| Genres | Comma-separated; used for the genre filter chips |
| Release year / Runtime | Informational, shown in the title list |
| Where to watch | Streaming services (from TMDB, or add your own — including Plex, Jellyfin, Emby, or any custom tag) |
| Weight % | Relative spin probability (default 100) |

### Importing from Plex/Jellyfin

Open the **⚙** settings panel and, under **Media Servers**, enter your Plex server URL and [X-Plex-Token](https://support.plex.tv/articles/204059436-finding-an-authentication-token-x-plex-token/) and/or your Jellyfin server URL and an [API key](https://jellyfin.org/docs/general/server/api-keys/). Click **Test Connection** to verify, then **Save**.

Once at least one is configured, click **⬇ Import Media** to:

1. Pick the source (Plex or Jellyfin) — its collections (Plex library sections / Jellyfin libraries) load automatically, all checked by default. Uncheck any you don't want (e.g. skip "Kids" or only import "TV Shows"), then click **Fetch & Match**. This matches each item against TMDB — Plex and Jellyfin usually already know an item's TMDB id from their own metadata scan, so most titles match directly; anything without one falls back to a TMDB title search.
2. Review the results — each title shows a poster, year, and a match badge (**✓ TMDB match**, checked by default; **≈ best guess**, unchecked by default since a title search can occasionally match the wrong thing entirely; or **✕ no match**). Titles already in your list are shown but unchecked so you don't get duplicates.
3. Choose a destination list (or create a new one inline) and click **Import Selected**.

Requires a TMDB API key to be configured (see above) — that's what powers the matching.

### Managing Your List

Each entry shows two icons on the right:

- **clapperboard icon** — Opens an inline editor for all fields, including where-to-watch tags and list membership.
- **X icon** — Permanently removes the entry.

To refresh poster/genres/overview/rating/streaming providers from TMDB for every TMDB-linked title at once, use **🔄 Refresh All TMDB Data** in the **⚙** settings panel (see [Refreshing TMDB Data](#refreshing-tmdb-data) below).

### Refreshing TMDB Data

TMDB's terms don't allow caching their data indefinitely, so titles added via TMDB search or Plex/Jellyfin import should be refreshed occasionally. In the **⚙** settings panel, under **TMDB API Key**, click **🔄 Refresh All TMDB Data** to re-fetch poster/genres/overview/rating/streaming providers for every TMDB-linked title in one action. A status line above the button shows how many titles are TMDB-linked and how many may be out of date (cached more than ~5 months ago).

### Lists

Organize titles into named lists using the dropdown above the wheel. A title can belong to any number of lists at once (or none) — lists work like tags, not folders. Selecting a list narrows both the wheel and the title-management list to that list's members; choose **All Titles** to see everything again.

- Click the **ticket icon** next to the dropdown to open **Manage Lists**, where you can create, rename, or delete lists.
- Deleting a list never deletes its titles — they're just no longer tagged with it (and remain visible under **All Titles**).
- Assign a title to any number of lists via the **Lists** chips in the Add Title panel or the clapperboard-icon inline editor.
- Watch history and recency weighting are global — they apply the same regardless of which list is active.

### Filtering the Wheel

Filter chips appear above the wheel once you have titles added:

- **Type:** All / Movies / TV Shows.
- **Genres:** select one or more (OR logic) — a title matches if it has any selected genre.
- **Where to watch:** select one or more (OR logic) — a title matches if it's available on any selected service.

### Watch History

Every spin is logged with date and time. From the list you can:

- Check the **checkbox** to mark an entry as watched. Confirmed entries are struck through and count toward the weighting system.
- Use **Mark as Watched** below the spin result to confirm without scrolling.
- Click the **clapperboard icon** next to the Watch History heading to log something you watched that wasn't picked by the wheel.
- Click the **X icon** on any entry to remove it individually.
- Use **Clear History** in the ⚙ settings panel to wipe all history.

### Per-Entry Spin Weight

Every entry has a **Weight %** field (1–999, default 100) that scales its slice on the wheel proportionally. A 200% entry gets twice the slice of a 100% entry; a 50% entry gets half.

### Reducing Recent Repeats (Weighting)

Open the **⚙** panel and enable *Reduce chance of recently watched titles*:

- **Reduce by X%** — how much to lower the probability for a recently confirmed entry.
- **Within the last X days** — how far back to look. Only confirmed (checked) entries within this window are counted.

### Backup & Restore

All options are in the **⚙** settings panel under *Backup & Restore*:

| Option | Description |
|---|---|
| **Export Config** | Downloads `watch-wheel-config.json` with your title list, lists, and settings. History is not included, and your TMDB/Plex/Jellyfin credentials (if saved via the app) are redacted rather than exported. |
| **Import Config** | Loads a previously exported config file, replacing your current list, lists, and settings. |
| **Export History** | Downloads `watch-wheel-history.json` with your full watch history. |
| **Import History** | Loads a previously exported history file, replacing your current watch history. |
| **Load Defaults** | Replaces your list with a curated starter set: 24 movies and 16 TV shows, under a single "Starter Titles" list. |
| **Clear Config** | Wipes all titles, lists, and resets settings. Offers a backup download before clearing. |
| **Clear History** | Removes all watch history. Titles and settings are not affected. |

---

## Data Storage

All data is stored as plain JSON files:

| File | Contents |
|---|---|
| `data/entries.json` | All movie/TV entries |
| `data/lists.json` | Your named lists (`{id, name}`) used to organize entries |
| `data/history.json` | Watch history log |
| `data/settings.json` | Weighting preferences, and your TMDB/Plex/Jellyfin credentials if you saved them via the app |

When running via Docker, these files live inside the `watch-wheel-data` named volume.

---

## Default Content

**24 movies** and **16 TV shows**, spanning drama, comedy, sci-fi, horror, animation, and more, all under a single "Starter Titles" list. Each entry includes real TMDB data — poster, overview, genres, runtime, rating, and a snapshot of streaming providers — fetched via the TMDB API and baked into `default_config.json`. Streaming providers are a point-in-time snapshot for the `US` region and may drift out of date (see `TODO.md`).

---

## TMDB Attribution

This product uses the TMDB API but is not endorsed or certified by [TMDB](https://www.themoviedb.org/), and displays the official TMDB logo (via `static/tmdb-logo.svg`, from TMDB's [logos & attribution page](https://www.themoviedb.org/about/logos-attribution)) in the page footer. Streaming availability data is sourced from JustWatch via TMDB's watch-provider API; a "Streaming availability powered by JustWatch" credit appears next to any streaming-provider chips pulled from TMDB, in both the add-title and edit forms.

---

## License

MIT.
