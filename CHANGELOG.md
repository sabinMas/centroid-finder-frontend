# Changelog

All notable changes to Centroid Finder. The backend (`onjamm/centroid-finder`) and frontend (`sabinMas/centroid-finder-frontend`) share one version number and keep the same release headings; each repo lists its own changes.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/). How releases work: [`docs/BRANCHING.md`](docs/BRANCHING.md).

## [Unreleased]

### Added
- `CHANGELOG.md`, `docs/BRANCHING.md` and the shared `CLAUDE.md`: branching, release and versioning policy for both partners and their agents.
- `src/lib/resultLink.js`: `isTrackResult(result)` validates the `{ tracks, summary }` result object that mode jobs produce; `TRACKS_LINK_PATTERN` matches `/results/<uuid>.tracks.csv`.
- `src/lib/export/parseTracksCsv.js`: `parseTracksCsv(text)` parses the tracks CSV format (header row, 11 columns); `trackToCsv(detections, trackId)` filters to one track and re-serializes.
- `src/components/TrackResultsPanel.jsx`: fetches the summary JSON and renders label counts (chips), a track table (id, label, timestamps, frames, confidence), and per-track CSV export.
- `src/components/JobStatusPanel.jsx`: when the job result is a track result (`isTrackResult`), renders `TrackResultsPanel` instead of the legacy download/export buttons.

### Changed
- CI now also runs on pull requests into and pushes to the `next` integration branch.

## Before v0.6.0

Waves 1 to 5 of the class project (refactoring, tests, error handling, documentation) and most of Wave 6 (polish and new features) were merged before this changelog existed. The full list is the merged pull requests on GitHub, each titled with its category. `v0.6.0` will be the first tagged release: the finished Wave 6 app.
