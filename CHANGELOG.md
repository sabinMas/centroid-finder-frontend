# Changelog

All notable changes to Centroid Finder. The backend (`onjamm/centroid-finder`) and frontend (`sabinMas/centroid-finder-frontend`) share one version number and keep the same release headings; each repo lists its own changes.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/). How releases work: [`docs/BRANCHING.md`](docs/BRANCHING.md).

## [Unreleased]

### Changed
- `src/pages/HelpPage.jsx`: rewritten for the app as it is now. It covers all seven modes, the mode cards, results (tracks table, summary, annotated video), troubleshooting and the temporary storage on the demo site, adds an "On this page" list of jump links, and no longer talks about signing in (accounts were removed). `src/pages/SettingsPage.jsx` and `src/components/settings/SettingsForm.jsx`: settings are grouped into Appearance, Color tracking defaults and Your data cards, the threshold has a slider next to its number field, an "Unsaved changes" tag shows while the form differs from what is saved, and "Clear recent jobs" empties the Recent Jobs list.
- `src/pages/LandingPage.jsx` (new) is now the page at `/`: a hero, the tracking modes this build offers (all seven with the `modes` flag, Color without it), three steps and a closing call to action, using theme colors in light and dark mode. The nav's first tab is renamed from "Track color" to "Videos", and the "Centroid Finder" name links to the landing page. The top bar is now fully opaque and sticky, so scrolled content no longer shows through it (`src/theme.js`).

## [0.7.0] - 2026-12-07

Multi-mode tracking, phase 1: mode gallery, settings per mode (Color, Motion, Click to track, Faces, Objects, Animals, Cars), in-browser face preview, and a results player with boxes and track ids. The new modes need the backend `modes` flag (and `webgpu` for the face preview); with all flags off the app is the v0.6.0 app.

### Added
- `src/components/settings/CarsModePanel.jsx`: settings panel for the Cars mode — a confidence slider and an optional counting-line draw canvas (`LineDrawCanvas`).
- `src/components/LineDrawCanvas.jsx`: click-drag canvas that draws a counting line on the first frame and reports it as `"x1,y1,x2,y2"` in image pixels; arrowhead shows crossing direction.
- `src/components/TrackResultsPanel.jsx`: shows `summary.crossings` (total left-to-right, right-to-left, and per-label breakdown) when the Cars processor returns crossing counts.
- `src/api/process.js`: `startProcessingJob` now forwards `line` for cars mode.
- `src/components/settings/AnimalsModePanel.jsx`: settings panel for the Animals mode — a confidence slider only (class list is fixed to ten COCO animals in the processor).
- `src/components/settings/ObjectsModePanel.jsx`: settings panel for the Objects mode — a multi-select Autocomplete for filtering by COCO class and a confidence slider (0.01–1.0, default 0.4).
- `src/components/TrackResultsPanel.jsx`: plays `result.annotated` (the pre-annotated MP4 written by the processor) when the server returns a non-null annotated path.
- `src/lib/resultLink.js`: exports `ANNOTATED_LINK_PATTERN` and `isTrackResult` now accepts the optional `annotated` field (`"/results/<uuid>.annotated.mp4"` or `null`).
- `src/api/process.js`: `startProcessingJob` accepts `classes` (string[]) and `confidence` (number) in opts for the objects mode.
- `src/components/ResultsPlayer.jsx`: video player with a canvas overlay that draws bounding boxes and track ids synced to the timestamps in the tracks CSV; each track id gets a stable colour.
- `vite.config.js`: added a `^/videos/.+` proxy entry so the dev server forwards `<video src="/videos/…">` to the Express backend (a plain `/videos` entry would also catch the app's own Video Chooser route).
- `CHANGELOG.md`, `docs/BRANCHING.md` and the shared `CLAUDE.md`: branching, release and versioning policy for both partners and their agents.
- `src/lib/resultLink.js`: `isTrackResult(result)` validates the `{ tracks, summary }` result object that mode jobs produce; `TRACKS_LINK_PATTERN` matches `/results/<uuid>.tracks.csv`.
- `src/lib/export/parseTracksCsv.js`: `parseTracksCsv(text)` parses the tracks CSV format (header row, 11 columns); `trackToCsv(detections, trackId)` filters to one track and re-serializes.
- `src/components/TrackResultsPanel.jsx`: fetches the summary JSON and renders label counts (chips), a track table (id, label, timestamps, frames, confidence), and per-track CSV export.
- `src/components/JobStatusPanel.jsx`: when the job result is a track result (`isTrackResult`), renders `TrackResultsPanel` instead of the legacy download/export buttons.
- `src/api/modes.js`: `getModes()` calls `GET /api/modes` and returns the catalog array; hidden behind the `modes` flag on the backend.
- `src/components/ModeGallery.jsx`: fetches the mode catalog and renders one card per mode (name, description, speed badge, experimental chip); the selected card is outlined.
- Mode gallery appears above the color controls on the preview page when the `modes` flag is on; Color mode keeps the existing picker and slider unchanged.
- `startProcessingJob` in `src/api/process.js` now accepts an optional `opts` object (`mode`, `box`) and passes the right query params to the backend for color and click modes.
- `src/components/BoxDrawCanvas.jsx`: drag-to-draw bounding box on a thumbnail canvas; reports the box in image pixels as "x,y,w,h" via `onBoxChange`.
- `src/components/settings/ClickModePanel.jsx`: wraps `BoxDrawCanvas`; shown on the preview page when Click to track mode is selected.
- `src/components/settings/MotionModePanel.jsx`: info panel for Motion mode (no user params in Phase 1).
- `src/components/settings/FacesModePanel.jsx`: "Blur faces in output" toggle placeholder (wired in M3-B6).
- VideoPreview shows the appropriate settings panel per mode: Click → `ClickModePanel`; Motion/Faces → inline panel; Color → unchanged picker + slider.
- In-browser face detection preview (behind the `webgpu` flag, with the `modes` flag on): in Faces mode the first frame is shown with a box around each face, found by the YuNet model running in the visitor's browser through `onnxruntime-web` (WebGPU when available, WebAssembly on the CPU otherwise). The frame is not uploaded. New dependency `onnxruntime-web` (MIT). `npm run setup:ml` copies the ONNX Runtime WebAssembly file and downloads the model into `public/` (gitignored).

### Changed
- `TASKS-next.md` and `docs/planning/nextBacklog.md`: the LiDAR Phase 0 tasks (D-M1, D-B1, D-B2, D-B3, D-B4) moved from `v0.7.0` to `v0.8.0`. They wait on Mason's iPhone sample clips and on the depth bundle reader, so `v0.7.0` ships without LiDAR.
- CI now also runs on pull requests into and pushes to the `next` integration branch.

### Fixed
- `src/pages/VideoPreview.jsx`: Motion mode (and Faces without the `webgpu` flag) showed the Color mode's "click to pick color" and binarized views; they now show the plain first frame (`src/components/PlainFramePreview.jsx`).
- `src/pages/VideoPreview.jsx`: Click to Track left Process Video enabled before a box was drawn, so the request was rejected with a 400; the button is now disabled until a box exists.
- `src/components/TrackResultsPanel.jsx`: the results player was blank after a mode job. It read the video name from the summary's `video` field, which is an object (frame size and length), so it asked for `/videos/[object Object]` and got the app's HTML page. The page now passes the real file name down (`VideoPreview` to `JobStatusPanel` to `TrackResultsPanel`).
- `tests/e2e/modePreview.spec.js`: covers all three fixes, in the modes-flag Playwright project.
- `src/components/ModeGallery.jsx`: the chips under each mode card passed `flexWrap` to MUI's `Stack` as a prop, which MUI 9 no longer treats as a style, so React logged "does not recognize the `flexWrap` prop on a DOM element" every time the gallery rendered. It is now in `sx`; the chips wrap as before. A Playwright test fails on any such React warning from the gallery.

## Before v0.6.0

Waves 1 to 5 of the class project (refactoring, tests, error handling, documentation) and most of Wave 6 (polish and new features) were merged before this changelog existed. The full list is the merged pull requests on GitHub, each titled with its category. `v0.6.0` will be the first tagged release: the finished Wave 6 app.
