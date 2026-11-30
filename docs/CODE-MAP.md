# Code map: where everything lives and how it fits together

This is a guide to both repos for people (and AI agents) who need to find something fast. It is a map, not the README: the README is written by hand and tells the project's story. Every source file also starts with a short comment that says what it is for and how it connects to its neighbors.

> Written 2026-11-30 against `main` of both repos. Things that exist only in open pull requests are marked **(open PR)**. If the code and this page disagree, trust the code and fix this page.

## The big picture

```
Browser (React app, this repo)                      Backend repo: onjamm/centroid-finder
┌──────────────────────────────┐   /api/*  /thumbnail/*  /process/*  /results/*   ┌──────────────────────────┐
│ pages  -> components -> hooks │ ─────────────────── (Vite dev proxy) ──────────▶ │ Express server (server/) │
│ src/api/* is the only code    │                                                   │  routes -> job store     │
│ that talks to the server      │ ◀──────────────────────────────────────────────── │  spawns the Java processor│
│                               │                                                   └────────────┬─────────────┘
│ src/lib/centroid/ re-does the │                                                                │ java -jar videoprocessor.jar
│ processor's math in JS so the │      optional sign-in                                          ▼
│ preview updates live          │ ─────────── Supabase (Auth + `jobs` table) ◀── server verifies ┌──────────────────────────┐
└──────────────────────────────┘          token on every request                                │ Java processor            │
                                                                                                 │ (processor/) video -> CSV │
                                                                                                 └──────────────────────────┘
```

Two ideas to keep in mind:

1. **The preview and the real job use the same algorithm twice.** While you drag the color or the threshold, the browser re-runs a JavaScript copy of the algorithm on the first frame (`src/lib/centroid/`). Only "Process" sends work to the server, where the Java processor runs it on every sampled frame and writes a CSV (`timestamp,x,y`).
2. **Signing in is optional.** Without it everything works. When someone is signed in, one extra header (`Authorization: Bearer <token>`) lets the server save their jobs under their account.

## Frontend (`sabinMas/centroid-finder-frontend`)

React 19, Vite, MUI, React Router. Plain JavaScript with JSDoc. Open `src/main.jsx` first, then `src/App.jsx`.

### Start-up and routing

| File | What it is |
|---|---|
| `src/main.jsx` | Builds the app: StrictMode, the MUI theme, the router. **(open PR #23)** also wraps it in `AuthProvider`. |
| `src/App.jsx` | The route table, plus the error boundary around the routes. The nav bar sits outside it. |
| `src/theme.js` | The MUI theme (colors, fonts, shapes). The only global styling. |
| `src/components/ErrorBoundary.jsx` | Shows "Something went wrong" with a Back button when a page crashes while rendering. |
| `src/components/nav/AppNav.jsx` | The top bar: three tool tabs on the left, Help / Settings / Sign in on the right. |

| URL | Page file | What it shows |
|---|---|---|
| `/` | (redirect) | Goes to `/videos`. |
| `/videos` | `src/pages/VideoChooser.jsx` | Lists videos, the upload area, and Recent Jobs. |
| `/preview/:filename` | `src/pages/VideoPreview.jsx` | The live preview, color and threshold controls, the Process button and the job result. |
| `/metadata`, `/metadata/:filename` | `src/pages/MetadataPage.jsx` | List of videos, and one video's details (size, codec, location). |
| `/jobs` | `src/pages/JobsPage.jsx` | Placeholder until the jobs table is built. |
| `/help` | `src/pages/HelpPage.jsx` | Placeholder. **(open PR #24)** a real guide. |
| `/settings` | `src/pages/SettingsPage.jsx` | Placeholder. **(open PR #24)** default color, threshold and theme mode. |
| `/sign-in` | `src/pages/SignInPage.jsx` | Placeholder. **(open PR #23)** the sign-in / sign-up / sign-out screen. |

### Talking to the server (`src/api/`)

This folder is the **only** place that makes network calls. Every path is relative, so the Vite proxy (`vite.config.js`) forwards it to the Express server.

| File | Functions | Server route |
|---|---|---|
| `client.js` | `fetchJson(path, options)`: fetch + JSON + clear errors; adds the sign-in header when signed in | (used by all the others) |
| `videos.js` | `getVideos()`, `uploadVideo(file)`, `getVideoMetadata(filename)` | `GET/POST /api/videos`, `GET /api/videos/:f/metadata` |
| `process.js` | `startProcessingJob(...)`, `getJobStatus(jobId)` | `POST /process/:f`, `GET /process/:id/status` |
| `jobs.js` | `getJobs()` | `GET /api/jobs` (signed-in users only) |
| `thumbnail.js` | `getThumbnailUrl(filename)`: a URL, not a fetch | `GET /thumbnail/:f` |

### The live preview (`src/lib/centroid/`, `src/hooks/`, canvas components)

`src/lib/centroid/` is a JavaScript port of the Java pipeline. Keep it behaving like the Java version (`tests/unit/centroidEquivalence.test.js` guards this).

| File | What it does |
|---|---|
| `colorDistance.js` | Distance between two colors (Euclidean in RGB). |
| `binarize.js` | A pixel within the threshold of the target color becomes 1, others 0. |
| `groupFinder.js` | Finds connected groups of 1s and each group's centroid. |
| `index.js` | `analyzeFrame` (binary image + centroid in one pass) and `findLargestCentroid`. |

The preview page is built from small hooks so each piece does one thing:

| File | What it does |
|---|---|
| `src/hooks/useThumbnailImage.js` | Loads the first frame onto a canvas and returns its pixels. |
| `src/hooks/useBinarizedPreview.js` | Draws the black-and-white copy plus the red centroid dot; one redraw per animation frame. |
| `src/hooks/makeBinaryImageData.js` | Pure helper: 0/1 array to RGBA bytes. |
| `src/hooks/colorSampling.js` | Pure helpers for picking a color by clicking the frame (`pixelToHex`, `averageHex`). |
| `src/hooks/useJobPolling.js` | Polls a job's status every 2 s with retries, a timeout and a "Try again" path. |
| `src/components/ThumbnailCanvas.jsx` | The two canvases (original and black-and-white); click the original to pick a color. |
| `src/components/ColorPicker.jsx` | The hex field and swatch for the target color. |
| `src/components/ThresholdSlider.jsx` | The threshold slider. |
| `src/components/JobStatusPanel.jsx` | "Processing...", the error, or "Processing complete" with the CSV link. **(open PR #25)** also the Export menu. |
| `src/components/hoc/withLoading.jsx` | The higher-order component the assignment requires; do not remove it. |

### Other components and helpers

| File | What it does |
|---|---|
| `src/components/VideoUpload.jsx` | Drop area, Upload button and phone Record button. |
| `src/components/VideoListItem.jsx` | One row of the video list: click to preview, or open its metadata. |
| `src/components/MetadataPanel.jsx` | The fields of one video's metadata, and the OpenStreetMap link. |
| `src/lib/recentJobs.js` | The "Recent Jobs" list, kept in localStorage (key `centroidFinder.recentJobs`, 10 entries). |
| `src/lib/resultLink.js` | Checks a result link is exactly `/results/<uuid>.csv` before it goes into a link. |

### Sign-in (optional)

How the pieces connect: **supabase.js** makes the client, **auth.js** finds the token, **client.js** puts it on requests, and the server checks it.

| File | What it does |
|---|---|
| `src/lib/supabase.js` | Creates the Supabase client from `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, or `null` when they are missing (guest mode). Never put the service-role key here. |
| `src/lib/auth.js` | `getAccessToken()`: the current token, or `null`. Never throws. |
| `src/api/client.js` | Adds `Authorization: Bearer <token>` when a token exists. |
| `src/context/AuthContext.jsx` **(open PR #23)** | `useAuth()` returns `{ user, loading, isConfigured, signIn, signUp, signOut }`. |

### Open pull requests that add files

- **#23 sign-in screens:** `src/context/AuthContext.jsx`, the real `SignInPage`, the nav's email and Sign out button, `tests/e2e/auth.spec.js`.
- **#24 settings and help:** `src/lib/settings.js` (`loadSettings()` always returns a valid object), `src/components/settings/SettingsForm.jsx`, the real `SettingsPage` and `HelpPage`.
- **#25 export formats:** `src/lib/export/` (parse the CSV; make JSON, TSV and the path plan; file names), `src/components/export/` (the menu, the PNG drawing, the download helper).

### Tests

| Folder | What | How to run |
|---|---|---|
| `tests/unit/` | Mocha + Chai in plain Node, no browser. Fakes for `fetch` and `localStorage` are in `testDoubles.js`. | `npm test` |
| `tests/e2e/` | Playwright with a mocked backend (`page.route`), so no server is needed. | `npm run test:e2e` |

Before opening a PR run `npm run lint`, `npm test`, `npm run build` and `npm run test:e2e`. The same four run in CI (`.github/workflows/ci.yml`).

## Backend (`onjamm/centroid-finder`)

### The server (`server/`, Node + Express 5)

| File | What it does |
|---|---|
| `index.js` | Starts the server. Picks the job store (Supabase when its settings exist, otherwise files), marks jobs stuck from a restart as errors, then listens. |
| `app.js` | Builds the app: static folders, optional sign-in, then every route. Tests import this. |
| `config.js` | Reads `.env` from the **repo root** and resolves all paths from there. |
| `routes/videos.js` | `GET /api/videos`: the list of video files. |
| `routes/upload.js` | `POST /api/videos`: save an uploaded video (never overwrites, size limit). |
| `routes/thumbnail.js` | `GET /thumbnail/:filename`: the first frame as a JPEG, using `ffmpeg`. |
| `routes/metadata.js` | `GET /api/videos/:filename/metadata`: details from `ffprobe`, including the location tag. |
| `routes/process.js` | `POST /process/:filename` starts a job (202); `GET /process/:id/status` reports on it. Enforces the limit on concurrent jobs (429). |
| `routes/jobs.js` | `GET /api/jobs`: the signed-in user's jobs (401 for guests). |
| `lib/jobRunner.js` | Starts the Java processor as a detached child process and records `done` or `error`. Deliberately not `async`. |
| `lib/jobStore.js` | The job store that keeps jobs as JSON files (`createFileJobStore`). |
| `lib/supabaseJobStore.js` | The same store interface on the Supabase `jobs` table. Table definition: `docs/supabase-schema.sql`. |
| `lib/auth.js` | The optional sign-in middleware: no header is a guest, a bad token is a 401. |
| `lib/probe.js` | Runs `ffprobe` and parses the ISO 6709 location tag. |
| `lib/validate.js` | The input checks: safe video file names, color, threshold (0 to 441), uuid. |
| `test/` | `node --test` plus supertest. No Java, ffmpeg or Supabase account needed (fakes are injected). |

Every error from the server is `{ "error": "<message>" }`. The routes, query parameters and JSON shapes are a contract with the frontend: change both repos together.

### The processor (`processor/src/main/java/`, Java 21, default package)

Started as `java -jar videoprocessor.jar <input_video> <output_csv> <hex_color> <threshold>`. It samples one frame every 0.5 s and writes one `timestamp,x,y` row per sample (`-1,-1` when nothing matched). Exit codes: 0 ok, 1 wrong argument count, 2 bad threshold, 3 bad color, 4 video won't open, 5 decoding failed, 6 CSV write failed.

| Class | What it does |
|---|---|
| `VideoSummaryApp` | The entry point. `main` calls `run`, which returns the exit code (so tests do not call `System.exit`). |
| `EuclideanColorDistance` (`ColorDistanceFinder`) | Distance between two colors. |
| `DistanceImageBinarizer` (`ImageBinarizer`) | A pixel within the threshold becomes 1. |
| `DfsBinaryGroupFinder` (`BinaryGroupFinder`) | Finds connected groups and centroids (it actually uses a queue, so it is a BFS). |
| `BinarizingImageGroupFinder` (`ImageGroupFinder`) | Binarize, then find groups, largest first. |
| `FfmpegVideoFrameGrabber` (`VideoFrameGrabber`) | Reads frames with JavaCV/FFmpeg. |
| `SamplingVideoGroupFinder` (`VideoGroupFinder`) | Picks the sampled frames and finds the largest centroid in each. |
| `VideoResultWriter`, `VideoResult`, `FrameData`, `Group`, `Coordinate` | The data and the CSV writer. |
| `ImageSummaryApp` | The older single-image tool; not used by the server. |

## A request, start to finish

**Processing a video as a guest**
1. `/preview/salamander1.mp4`: `ThumbnailCanvas` loads `GET /thumbnail/salamander1.mp4`, and the hooks draw the black-and-white preview in the browser.
2. You press Process: `startProcessingJob` calls `POST /process/salamander1.mp4?targetColor=4F080B&threshold=60`.
3. `routes/process.js` checks the inputs, saves a job with status `processing`, and `lib/jobRunner.js` starts the Java processor. The server answers 202 with a `jobId`.
4. `useJobPolling` asks `GET /process/<jobId>/status` every 2 seconds.
5. The processor writes `results/<jobId>.csv` and exits 0. The job becomes `done` only if the exit code is 0 **and** the CSV exists.
6. `JobStatusPanel` shows "Processing complete" with a link to `/results/<jobId>.csv`.

**Signed in:** the same, but every request carries `Authorization: Bearer <token>` (`client.js`), the server's `lib/auth.js` turns it into `req.user`, and the job is saved with the user's id so `GET /api/jobs` can list it.

## Where do I change...?

| I want to... | Change this |
|---|---|
| Add or change an API call | `src/api/*.js` here **and** the route in `server/routes/` (and `vite.config.js` proxy for a new prefix). |
| Change how the preview looks or behaves | `src/hooks/useBinarizedPreview.js`, `ThumbnailCanvas.jsx`, `src/lib/centroid/`. Keep it equal to the Java algorithm. |
| Change the colors or fonts | `src/theme.js`. |
| Add a page | A file in `src/pages/`, a route in `src/App.jsx`, a tab or link in `AppNav.jsx`. |
| Change what a job records or where it is saved | `server/lib/jobStore.js` **and** `server/lib/supabaseJobStore.js` (they share one interface), plus `docs/supabase-schema.sql`. |
| Change the video analysis itself | `processor/src/main/java/`, then the JS port in `src/lib/centroid/`. |
| Change an exit code or the processor's arguments | The processor **and** `server/lib/jobRunner.js`: it is a contract. |
| Use sign-in state in a component | `const { user } = useAuth()` from `src/context/AuthContext.jsx` **(open PR #23)**. |
