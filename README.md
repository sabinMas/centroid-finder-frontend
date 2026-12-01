# centroid-finder-frontend

A web app that tracks a colored object through a video. Pick a video (or upload your own), click the object to choose its color, tune a threshold while watching a live black-and-white preview, then send it off for processing. You get back the object's position over time as a CSV you can export in several formats.

It was built to follow a salamander through lab footage, but it works for anything that stands out by color.

This is the UI half of the project. The video processing happens in the [centroid-finder backend](https://github.com/onjamm/centroid-finder), which this app talks to over HTTP.

## What you can do

- **Choose or upload a video.** Pick from the videos on the server, or upload your own (on a phone you can record one).
- **Pick the target color from the frame.** Click the object in the first frame, or type a hex value. No popup covers the picture.
- **Tune the threshold live.** The preview turns every pixel within the threshold distance of your color white and marks the centroid of the largest white group with a red dot. It updates as you drag the slider.
- **Process the video.** The backend samples a frame every 0.5 seconds and writes one `time,x,y` row per frame (`-1,-1` when nothing matched). The app polls the job until it finishes.
- **Export the result.** CSV, JSON, TSV, or a PNG of the trajectory.
- **See video metadata**, including the location tag if the file has one, with a link to a map.
- **Sign in (optional).** With Supabase configured you can sign in and see your saved jobs on the Jobs page. Without it, everything still works as a guest.
- **Light, dark or system theme**, and a mobile-first layout.

## How it works

```
Browser (React + Vite)                         Backend (Express + Java)
┌──────────────────────────────┐   /api, /thumbnail,   ┌────────────────────────────┐
│ pick color + threshold       │   /process, /results  │ ffmpeg makes the thumbnail │
│ live preview: JS port of the │ ────────────────────► │ Java processor samples the │
│ binarize + largest-group     │                       │ video and writes the CSV   │
│ pipeline, runs in the page   │ ◄──────────────────── │ job status is polled       │
└──────────────────────────────┘                       └────────────────────────────┘
```

The preview is fast because the frontend carries its own JavaScript port of the Java pipeline (`src/lib/centroid/`). Unit tests check that the two agree. The heavy work, decoding every sampled frame of the whole video, stays in the Java processor.

In development, Vite proxies `/api`, `/thumbnail`, `/process` and `/results` to the backend on `localhost:3000`, so there is no CORS setup.

## Run it

You need Node 22 or newer for the frontend. The backend also needs Java 21+, Maven and [ffmpeg](https://ffmpeg.org/) on your `PATH` (on Windows: `winget install Gyan.FFmpeg`).

### 1. Start the backend

```bash
git clone https://github.com/onjamm/centroid-finder.git
cd centroid-finder
cp .env.example .env                 # defaults work as-is

cd processor
mvn -DskipTests package              # builds processor/target/videoprocessor.jar
cd ../server
npm install
node index.js                        # "Server running on port 3000"
```

Videos are read from `processor/sampleInput/`. `ball.mp4` is included. Videos you upload from the app land in the same folder.

### 2. Start the frontend

```bash
git clone https://github.com/sabinMas/centroid-finder-frontend.git
cd centroid-finder-frontend
npm install
npm run dev
```

Open http://localhost:5180.

### 3. Optional: turn on sign-in

Copy `.env.example` to `.env.local` and fill in your Supabase project URL and **anon** key (Supabase dashboard, Settings, API). Leave them empty to run as a guest. Never put the service-role key in a `VITE_` variable, because those are bundled into public JavaScript. The service-role key belongs only in the backend's `.env`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server on port 5180 |
| `npm run build` | Production build into `dist/` |
| `npm run lint` | Lint with oxlint |
| `npm test` | Unit tests (Mocha + Chai): the centroid pipeline, API helpers, export formats, settings, theme contrast and more |
| `npm run test:e2e` | End-to-end tests (Playwright) on desktop and mobile viewports. The tests mock the backend, so it does not need to be running. |

CI runs lint, unit tests and the build on every pull request.

## Project structure

```
src/
  api/          fetch wrappers for the backend (videos, upload, thumbnail, process, jobs, metadata)
  lib/          centroid/ (the JS pipeline port), export/ (CSV, JSON, TSV, PNG), auth, settings, recent jobs
  hooks/        thumbnail loading, live preview, job polling
  components/   reusable pieces: color picker, threshold slider, upload, export menu, jobs table, nav
  pages/        videos, preview, metadata, jobs, settings, help, sign-in
  context/      auth and theme providers
  theme.js      design tokens and the light and dark themes
tests/
  unit/         Mocha + Chai
  e2e/          Playwright
docs/
  CODE-MAP.md   where everything lives across both repos
  screenshots/  images used below
  planning/     older planning notes
```

For a longer tour of both repos see [docs/CODE-MAP.md](docs/CODE-MAP.md). The task plan and ownership rules are in [TASKS.md](TASKS.md).

## Screenshots

**Video Chooser** (`/videos`) lists the videos and keeps a Recent Jobs history in `localStorage`. Recent jobs reopen with their saved color and threshold.

![Video Chooser](docs/screenshots/video-chooser.png)

**Video Preview** (`/preview/:filename`) shows the first frame next to the live black-and-white version, with the centroid dot.

![Video Preview](docs/screenshots/video-preview.png)

**Processing** sends `POST /process/:filename?targetColor=&threshold=` and then polls the job status.

![Video Preview while processing](docs/screenshots/video-preview-processing.png)

**Job complete** shows the result link and the export menu.

![Video Preview with a finished job](docs/screenshots/video-preview-process-result.png)

## Built by

Mason built the frontend foundation, API layer, theme, navigation, sign-in, settings, export formats and the CI. Drew built the pages for upload, the jobs table, metadata and the color-from-frame picker, and the server routes behind them. The Java processor and the Express server live in the [backend repo](https://github.com/onjamm/centroid-finder).

Parts of the code and this README were written with Claude Code and reviewed by the team.
