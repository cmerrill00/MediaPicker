# TODO

## TMDB API compliance gaps — resolved 2026-08-02

Identified 2026-08-02 while reviewing [TMDB's API Terms of Use](https://www.themoviedb.org/api-terms-of-use)
and [Watch Providers docs](https://developer.themoviedb.org/reference/movie-watch-providers)
against the implementation at the time. All three are now addressed:

1. ~~**Missing the required TMDB logo.**~~ Fixed — `static/tmdb-logo.svg` (the official
   "short" mark from TMDB's [Logos & Attribution](https://www.themoviedb.org/about/logos-attribution)
   page) is now shown in the footer next to the text notice, sized small enough to
   stay less prominent than the app's own branding, per the terms.

2. ~~**JustWatch attribution is sitewide, not per-title.**~~ Fixed — `createWtwEditor()`
   in `static/app.js` now shows a "Streaming availability powered by JustWatch" line
   directly under the where-to-watch chips (add-title and inline-edit forms) whenever
   any chip is TMDB-sourced, in addition to the sitewide footer mention.

3. ~~**TMDB-sourced data is cached indefinitely.**~~ Fixed — entries now track
   `tmdbFetchedAt`. A **🔄 Refresh All TMDB Data** button in the settings panel (originally
   a per-entry icon in the title list, moved to Settings as a bulk action) re-fetches
   poster/genres/overview/rating/streaming providers for every TMDB-linked title in one
   click, with a status line showing how many titles are more than `TMDB_STALE_DAYS`
   (150 days, ~5 months) old as a nudge to refresh before the 6-month terms limit. This
   is manual, not automatic — there's no background job/scheduler in this app's
   architecture — so data can still go stale if never refreshed, but there's now a
   clear, visible prompt to do so well before the limit is reached.

## Other notes

- The TMDB API key can now be set two ways: the `TMDB_API_KEY` environment variable, or
  pasted into the ⚙ settings panel (stored in `data/settings.json`, redacted from
  `/api/config/export` and from every settings response sent to the browser). If both
  are set, the settings-panel key wins.
