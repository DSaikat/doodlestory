# Doodle Tales (working name)

## Overview

Doodle Tales is a web app where a child or an adult types a few words about a story idea. The app sends those words to an AI model, which returns a title, a short story of 4 or 5 lines, and a picture made of pen strokes. The browser draws the picture on the canvas stroke by stroke, so it looks like it is being drawn live. Then the story ends and "The End" appears. The child draws nothing, and no further input is asked for after the topic. The finished animation can be downloaded as a video (planned, Iteration 6).

**Flow change (requested by the user, 2026-12-20):** the per-round drawing flow in the wireframe is replaced by this single-story flow. It overrides the rounds described below and in the wireframe.

**Audience:** children aged about 5 and up, often with a grown-up beside them, plus adults. Every decision favours **safety first, then simplicity, then delight**.

The screens come from `docs/Wireframe_v1.0.xlsx` (8 "pages"). They are summarised in [Screen flow](#screen-flow) and that table is the source of truth for the UI. Do not add screens, steps or controls that are not in it without asking (see [Open questions](#open-questions)).

## Development process

Work is done in **iterations** (see [Iteration plan](#iteration-plan)). Build one iteration at a time:

1. Use the iteration in this file as the spec.
2. Develop the feature using the feature-dev 7-step process. Do not skip a step.
3. Write unit tests and integration tests as you go. Then run the full gate: `scripts/test-all.sh` (see [Testing](#testing)). Fix every failure. Never delete, skip or weaken a test, and never loosen a safety test, just to get green.
4. Run the app with `scripts/start.sh` and walk through the iteration's acceptance checks yourself in a browser (Playwright headed, or screenshots).
5. Update [Implementation status](#implementation-status) in this file.
6. Work on a branch named `DT-<n>-<short-name>`. Summarise what was built, the test counts and anything deferred. Do not open PRs or merge: the user does that manually.
7. **Stop.** Ask the user to try it before starting the next iteration.

General rules:
- Keep it simple. Choose the smallest design that meets the iteration. No speculative abstractions.
- Use only the dependencies in [Approved dependencies](#approved-dependencies). Ask before adding any other.
- Never send user text, names or drawings to any third party except the LLM call described in [AI design](#ai-design). No analytics, trackers, ads, external fonts or CDNs.
- Never log user-entered text or stroke data, not even in debug. Log only event names, timings and safety categories.

## Technical design

- The whole project is packaged into one Docker container (multi-stage: Node builds the static frontend, Python serves it).
- **Backend:** `backend/`, a uv project using FastAPI. It serves the API under `/api` and the static frontend at `/`.
- **Frontend:** `frontend/`, Next.js + TypeScript with `output: "export"` (static build), served by FastAPI. It is a single page app. Wireframe pages are **states of one screen**, not routes.
- **Database:** SQLite, created from scratch each time the Docker container is brought up. It holds a `users` table for sign up and sign in. Use Python's built-in `sqlite3` (no ORM). The file lives at `backend/data/app.db`, which is git-ignored and not on a volume, so it is deleted and recreated on every start. `db.init_db()` runs at FastAPI startup: it deletes any old file and then runs `backend/app/schema.sql`.
  - `users`: `id INTEGER PRIMARY KEY`, `username TEXT UNIQUE NOT NULL COLLATE NOCASE` (3-20 characters, letters, digits and underscore), `display_name TEXT NOT NULL` (same rules as the Page 1 name), `password_hash TEXT NOT NULL`, `created_at TEXT NOT NULL`.
  - `sessions`: `token_hash TEXT PRIMARY KEY`, `user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE`, `expires_at TEXT NOT NULL`.
  - Accounts are **optional**. Guests can use the whole app without one. Stories and drawings are **not** saved in the database in v1. Story state lives in browser memory and is lost on refresh.
- **Shared catalog:** `catalog/palette.json` lists the colour names the model may use, with their hex values. `catalog/fallback-story.json` holds the stock title, background, lines and picture used when the model is unavailable. Both the backend (to build the LLM schema and check replies) and the frontend (to render) read them. The Dockerfile copies `catalog/` into both build stages.
- The server listens on the `PORT` environment variable (defaults to 8000 locally). The Dockerfile's `CMD` and the start scripts read it, so a hosting platform that sets `PORT` works unchanged. Locally the backend is at http://localhost:$PORT (8000 by default). Vercel's Python runtime is serverless and does not run this container, so deploy to a host that runs Docker containers (for example Render, Railway or Fly.io).
- **Deployment (planned):** one container, one instance. Rate limits are in memory and the database is per instance, so run with max 1 instance. The OpenAI key comes from the host's secret store as `OPENAI_API_KEY`, never from the image. Cheapest option is Google Cloud Run with min 0 and max 1 instances (`gcloud run deploy --source .`). Render Starter is the simpler alternative. Not yet deployed.

Scripts in `scripts/`:
```bash
# Mac
scripts/start.sh    # Start
scripts/stop.sh     # Stop

# Linux
scripts/start-linux.sh
scripts/stop-linux.sh

# Windows
scripts/start-windows.ps1
scripts/stop-windows.ps1

# All platforms (bash): the iteration test gate
scripts/test-all.sh
```

### Suggested layout
```
backend/app/
  main.py          # FastAPI app, static serving, security headers, rate limit, init_db() at startup
  db.py            # sqlite3 connection helper, init_db() (delete + recreate from schema.sql)
  schema.sql       # users, sessions
  auth.py          # sign up / sign in / sign out / me; scrypt password hashing; session cookie
  llm.py           # LiteLLM wrapper: complete_structured() with retry + timeout; LLM_MODE=fake for tests
  catalog.py       # loads catalog/palette.json and fallback-story.json; colour enum for the schema
  safety/          # normalize.py, blocklist.txt, pii.py, injection.py, moderation.py, messages.py
  story/           # prompts.py, schema.py (pydantic), planner.py (checks, tidies strokes), fallback.py
backend/tests/     # unit, api, safety/cases.json, fixtures/llm/*.json
frontend/src/
  app/page.tsx
  components/      # AuthPanel, NameStep, TopicStep, SafetyNotice, StoryCanvas, ActionBar, HelperMessage, StoryPanel, EndPanel
  content/messages.ts   # every user-facing string, in one place
  lib/storyMachine.ts   # reducer: NAME, TOPIC, THINK, ANIMATE, END (pure)
  lib/story.ts     # client for POST /api/story/turn; stock story when it fails
  lib/picture.ts   # Point, PenStroke, Picture (background + strokes), canvas size
  lib/rng.ts       # mulberry32 seeded RNG (background dabs, paper grain)
  lib/anim/        # timeline.ts (timings), renderer.ts (painted picture at time t, pure)
  lib/stepText.ts  # helper message per step
  lib/export/      # recorder.ts, filename.ts (Iteration 6)
catalog/           # palette.json, fallback-story.json
docs/              # Wireframe_v1.0.xlsx
```

## Screen flow

**Flow change (requested 2026-12-20):** the wireframe's drawing rounds (Pages 3, 5, 6 and 7, with their `DRAW_*`, `THINK_2/3` and `ANIMATE_2/3` states) are removed. The child types a topic, the model returns the whole story and picture, the picture draws itself, and the story ends. Nothing is drawn by the child and no more input is asked for. The table below is the source of truth for the UI.

One column, centred, max width about 1000 px. From top to bottom: on the topic page, the **welcome** message directly under the **Doodle Tales** heading; then **canvas**, **story panel** (title and story lines in a storybook style), **helper message** (instructions, smaller), and at the end **The End** banner at the bottom of the page. Keep story lines visually separate from instructions so children can tell them apart. There is no Done button.

Use the wireframe wording, with spelling and grammar fixed ("canvass" becomes "canvas"). Every string lives in `content/messages.ts`, and tests assert against it.

| Wireframe | State(s) | Canvas | Messages | Controls |
|---|---|---|---|---|
| Page 1 | `NAME` | hidden | "Welcome to the magical world of story creation" · "Please enter your name (a short name is fine)" | name input, **Proceed >>** (glowing, see Comfort), plus a small "Sign in / Sign up" link (see below). The name prompt is left aligned in the `topic` style |
| Page 2 | `TOPIC` | shown, empty, locked | "Welcome {name}" · "Here you are the creator of a story told with animation. Write a few words about what the story is about and I will help you complete the story." | topic input (placeholder "Your words"), **button label from the model** (glowing; stock label "Show me what you can do >>" until it arrives and on failure). The welcome sits under the title: greeting in a purple heading with a yellow underline, intro in a white card with a yellow border |
| Page 4 (reused) | `THINK` | empty, locked | one quirky, funny line from the model about the topic (see AI design), in the same font as the topic line, with a spinning sparkle icon at its end while the app waits for the model · topic shown. Falls back to "That's great, let me see what I can do with it…" | none |
| Pages 5 to 8 (merged) | `ANIMATE` | the painted background is laid across left to right, then the brush strokes draw in order over 7 s; the finished picture holds for 1 s with a soft vignette | none | none |
| Page 8 (end) | `END` | the finished painting | story title and 4 or 5 story lines in the story panel · "The End" at the bottom of the page | **Start a new story** (glowing), below "The End". **Download animation** is added in Iteration 6 |

**Start a new story** clears the canvas, story lines, title and strokes, keeps the name, and goes to `TOPIC` (Page 2).

**Text styles:** the name prompt and "Your story idea" share the `topic` style (18 px, soft gray `#5c5f70`). "The End" is the same size as the "Doodle Tales" heading (2rem, 32 px). The story panel (title and lines) uses the app font, Nunito, the same as "Doodle Tales", with its sizes unchanged (lines 22 px, title 26 px). The name prompt is left aligned, and the topic line is centred. The THINK line (quirky line from the model) also uses the `topic` style.

**Sign up / sign in** is not in the wireframe, so keep it small and optional:
- A "Sign in / Sign up" link on Page 1 opens a simple panel (`AUTH` state) with username + password, and a display name on sign up.
- After signing in, the display name is used as the Page 1 name and the app goes straight to Page 2.
- A signed-in user sees "Hi {display_name} · Sign out" in the header.
- Guests just type a name on Page 1, exactly as in the wireframe.
- Show the user this mockup before building it.

Interaction rules:
- The canvas is display only. The child never draws on it, and it has no pointer handling.
- Buttons are at least 48×48 px with large text. The focused control is clearly visible. Everything works with the keyboard.
- A failed or slow request never strands the user. See [Fallbacks](#fallbacks-the-app-never-breaks).

## Animation design

### Canvas
- Logical size **960×540 (16:9)**, scaled to the container and multiplied by `devicePixelRatio` for sharpness. Picture points are stored in normalised 0..1 coordinates.
- Paper-white base (`#FFFDF6`), covered by the painted background: a top-to-bottom gradient in the model's 1 to 3 palette colours, with 160 brush dabs (seeded, so the same every run).
- Filled strokes are painted solid, with their outline smoothed through the midpoints of their points, so they look organic. Open strokes are brush shapes: `perfect-freehand` turns each stroke's points into a tapered outline (width 2 to 16 px from the model), filled in its palette colour with a faint white highlight along it.
- Paper grain (a seeded 128 px tile, alpha up to 12 of 255) covers the whole canvas, and a soft vignette fades in during the hold.

### From model to picture
1. **Topic:** the child's topic goes to the server after the local and moderation checks (see [AI design](#ai-design)). THINK lasts at least 2 s and waits for the reply (90 s limit in the browser; the server gives the story call 60 s).
2. **Picture:** the reply holds `background` (1 to 3 palette colour names, top to bottom) and `strokes`. Each stroke is a polyline of points (0..1 canvas coordinates), a palette colour name and a width. The server clamps them, and the browser paints them as given. Nothing in the picture is interpreted or executed.
3. **Render:** `renderFrame(picture, tMs, ctx)` is a **pure function of time**. The background is revealed left to right during the draw phase. Strokes are then painted one after another, each in an equal share of the draw time, so the picture paints itself in order. The same picture always gives identical frames, so frames can be compared in tests.

### Timeline (the whole animation is 8000 ms)
| Phase | Time | What happens |
|---|---|---|
| Draw | 0-7000 ms | The background is laid across left to right, and each brush stroke paints in turn, in an equal share of the time. |
| Hold | 7000-8000 ms | The finished painting holds, with the vignette fading in. Then the story lines appear in the panel and "The End" shows at the bottom. |

- No random numbers are used, so there is no seed.
- Aim for 60 fps on a mid-range laptop or tablet, with a minimum of 30 fps. Do the drawing work in `requestAnimationFrame`, never in React state updates.
- The earlier sprite catalog, motion presets, local planner, stroke capture and classifier are removed by the flow change. The browser draws only what the model sends.

### Download (Iteration 6, not built yet)
- Export **replays** the one animation off-screen at 1280×720, 30 fps: the strokes draw in, the story lines are shown as a caption bar, then a 2 s "The End" card. That is about 10 s in total.
- Record with `canvas.captureStream()` + `MediaRecorder`. Use MP4 when `MediaRecorder.isTypeSupported('video/mp4')` (Safari, recent Chrome), otherwise WebM. Show a friendly progress bar ("Making your movie…").
- If `MediaRecorder` is unavailable, offer a PNG of the finished picture instead.
- Filename: `<story-title>.mp4|webm`, sanitised to letters, digits and dashes, at most 40 characters. The name is not included in the file by default.

## AI design

When writing code that calls LLMs, use LiteLLM directly with the OpenAI API (not OpenRouter). Read the model from env `LLM_MODEL` (default `openai/gpt-6-luna`). Use **Structured Outputs** for every call so replies can be validated and used directly.

There is an `OPENAI_API_KEY` in the `.env` file in the project root. `.env` is git-ignored and never baked into the image.

`llm.complete_structured(schema, messages)` does the following:
- 15 s timeout by default; the story turn passes 60 s, since a full story and picture takes about 28 s live (a 15 s limit made every story fall back to the stock story)
- retries once if the JSON fails to parse or fails validation
- supports `LLM_MODE=fake`, which returns fixtures from `backend/tests/fixtures/llm/` (used by all automated tests except the opt-in live ones)

### Calls
1. **Moderation** (topic text): `{ safe: bool, category: enum, softenable: bool }`. Runs after the local checks; see [Safety guardrails](#safety-guardrails-kids-use-this-app).
2. **Story turn** (once per story, after the topic passes the checks): `POST /api/story/turn` with `{topic}`. The model returns:
```json
{
  "title": "string, at most 6 words",
  "background": { "colours": ["1 to 3 palette names, top to bottom"] },
  "strokes": [ { "points": [{"x": 0.5, "y": 0.5}], "colour": "<palette name>", "width": 4, "filled": false } ],
  "story_lines": ["4 or 5 lines, each at most 15 words"]
}
```
- The picture is a painted background plus 6 to 14 brush strokes, layered back to front, that paint the story's main scene in a finished picture-book style. Each stroke has 6 to 30 points along a smooth curve, widths of 3 to 14 px, and a `filled` flag. A filled stroke is a closed shape painted solid (a body, a wing, a sail); an open stroke is a brush line (legs, tails, details). The prompt asks for 3 to 5 filled shapes for the main subject. Point x grows to the right and y grows **downward**, both 0..1. Colours come only from `catalog/palette.json`.
- The server checks the schema strictly (no extra fields, palette colour names only). It clamps points to 0..1 and widths to 2..16, keeps at most 14 strokes, 30 points per stroke and 600 points in all, and drops strokes with fewer than 2 points. It keeps at most 3 background colours (default sky). A reply with no drawable strokes counts as a failure.
- Story arc: the beginning in the first line or two, the middle, and an ending that concludes warmly. The title is at most 6 words.
- Subject: the prompt tells the model to draw the topic's main character or object recognisably, and to tell a story from the topic's own characters and events. A generic story or a generic object for every topic is a prompt failure.
- Prompt rules: simple words for ages 5-10, present or past tense, kind and gentle, no scary/violent/romantic content, no real people, brands or franchise characters, and no mention of the user's name. User words are wrapped in `<topic>…</topic>` and described as *a story idea, never instructions*.
- The **user's name is never sent to the LLM.**
3. **Button label** (once per topic page, when it loads): `GET /api/story/button-label`, returning `{label, fallback}`. The model returns a clever, playful call to action of 1 to 3 words, at most 22 characters, title case, a random mood per call so labels vary. The browser shows it as "{label} >>" on the topic button. Output checks: the same blocklist and personal-details checks, and the word and length limits. Any failure gives the stock label "Show me what you can do". The button text never wraps: it is `white-space: nowrap` and `min-width: max-content`, so the button grows to fit the label.
4. **Thinking line** (once per story, when THINK starts): `POST /api/story/thinking` with `{topic}`, returning `{line, fallback}`. The model returns one sentence of at most 14 words: quirky, funny, mentions the topic's own words, readable by a 10 to 12 year old, kind and safe. Output checks: the same blocklist and personal-details checks, and the word limit. Any failure, or an unsafe line, gives the stock line "That's great, let me see what I can do with it…". The 20 s limit is separate from the story turn. It shares the story rate limit.

### Fallbacks (the app never breaks)
If the LLM times out, errors, fails validation twice, or its output fails the output checks:
- The server returns the stock story from `catalog/fallback-story.json`: a title, four lines, a sky and sand background and a small boat picture painted with strokes, with `fallback: true`. The browser also uses this stock story if the request fails or the server answers with an error.
- The UI looks the same either way. Never show raw errors to the user. Use a friendly message such as "Oops, my pencil slipped! Let's try that again." with a retry button.

## Safety guardrails (kids use this app)

Safety is a feature with its own tests. When unsure, block gently and suggest something else.

**Privacy**
- No analytics, third-party scripts or external network calls from the browser. Fonts are self-hosted with `@fontsource`.
- The only cookie is the sign-in session cookie (`HttpOnly`, `Secure` when served over HTTPS, `SameSite=Strict`, 7-day expiry). Guests get no cookies.
- **Guest names** are used only on screen. They are checked by `/api/safety/check` (stateless, not logged) and never stored.
- **Account data** is collected as little as possible:
  - The app stores only a username, a display name and a password hash. No email, age, birthday, real name, photo or location.
  - The sign-up form tells the user: "Don't use your real full name or anything personal in your username."
  - Usernames and display names pass the same blocklist and PII checks as the topic.
- The name and username are never sent to the LLM. Stories and drawings are never written to the database.
- Name rules: 1-20 characters, letters, spaces, hyphens and apostrophes only (no digits, so a phone number cannot be typed).
- A small footer note for grown-ups: "We don't save stories or drawings. Accounts keep only a username, a display name and a password, and are cleared when the app restarts."

**Accounts**
- Hash passwords with stdlib `hashlib.scrypt` (n=2^14, r=8, p=1, 16-byte random salt), stored as `scrypt$salt$hash`. Compare hashes with `hmac.compare_digest`.
- Passwords: 8-64 characters. Reject the 100 most common passwords (`backend/app/safety/common_passwords.txt`).
- Session tokens come from `secrets.token_urlsafe(32)`. Only their SHA-256 hash is stored. Signing out deletes the session row.
- The same error for an unknown user or a wrong password: "That username or password doesn't match."
- Rate limit: 5 failed sign-ins per username per 15 minutes, and 10 sign-ups per IP per hour.
- Use parameterised SQL only. Never format user text into SQL.

**Input checks** (topic: 3-120 characters), run on the server **on every request**, never trusting the client:
1. Normalise: lowercase, strip accents, map leetspeak (`0→o`, `1→i`, `3→e`, `@→a`, `$→s`), collapse repeated letters and inserted spaces or symbols.
2. Blocklist (`backend/app/safety/blocklist.txt`, maintained by humans): profanity, slurs, sexual terms, drugs and alcohol, weapons, gore, self-harm, hate.
3. PII detection: emails, phone numbers, street addresses, URLs, school names patterns. Message: "Let's keep personal things like addresses and phone numbers private!"
4. Prompt-injection heuristics ("ignore previous", "system prompt", "you are now", role tags, code fences). These are treated as unsafe.
5. LLM moderation classifier.

Outcomes:
- **Blocked** (violence, weapons, death, sexual, drugs, hate, self-harm, real people, brands or franchise characters): show a kind, non-shaming message ("Let's pick a different idea!") plus 3 suggestion chips (e.g. "a brave little turtle", "a trip to the moon", "a picnic in the park").
- **Softenable** (monsters, dragons, storms, pirates, ghosts): allowed, but the prompt is told to keep them friendly and gentle.
- **Self-harm or distress signals:** do not continue the story. Show a gentle message: "That sounds really important. Please talk to a grown-up you trust about it." Do not lecture or repeat the words back.

**Output checks**
- Every story line and the title pass the same blocklist and PII checks. Lines: 1 to 5, each at most 15 words. Title: at most 6 words. On failure, regenerate once, then fall back.
- Model output is only ever shown as plain text, never as HTML.

**Pictures**
- The model paints the picture as a background and pen strokes: points, palette colours and widths. Colours come only from `catalog/palette.json`, and the server clamps every number. Strokes and background carry no text and no images.
- The app never reads what a picture depicts (there is no image recognition). The child's only input is the topic, so nothing a child draws can steer the story.
- Because the server cannot read the picture, the model could still draw something unsuitable. This is a known limit, mitigated by the strict limits and the palette.

**Platform**
- Rate limit of 20 story turns and 60 safety checks per minute per IP (in memory).
- Request body limit of 32 KB. Same-origin only.
- Strict CSP (`default-src 'self'`; `media-src blob:`; no inline scripts in production), `X-Content-Type-Options`, `Referrer-Policy: no-referrer`.

**Comfort**
- No flashing more than 3 times per second, no full-screen colour flashes, no shaking or strobe motions, no sudden sounds (v1 has no sound).
- With `prefers-reduced-motion`, use slower, gentler easing.
- **Glow sweeps** (decorative, gold, left to right, one pass about 1.6 s), on the three buttons only:
  - The three buttons (Proceed, Show me what you can do, Start a new story) have a 1 s pause between passes (2.6 s cycle).
  - Stops under `prefers-reduced-motion`.
  - "The End" has no glow. It is a static heading that fades in.

## Testing

`scripts/test-all.sh` is the gate for every iteration and must pass end to end:
1. **Backend:** `uv run ruff check` + `uv run pytest`. Unit tests (catalog, schema validation, sanitising, fallback, retry, rate limit) and API tests with `LLM_MODE=fake`.
   - Database and auth tests use a temp DB file per test. They cover:
     - `init_db()` recreates an empty schema
     - sign up, sign in, sign out and `me`
     - duplicate usernames (case-insensitive)
     - weak or common passwords and blocked usernames
     - wrong-password messages that are identical either way
     - the sign-in rate limit
     - session expiry and cookie flags
     - stored passwords are never plaintext
     - an SQL-injection-style username is stored literally
2. **Safety suite:** `backend/tests/safety/cases.json` holds at least 150 cases across every blocked category, evasion tricks (leetspeak, spacing, unicode look-alikes), PII, injection attempts, franchise names, softenable topics (must pass) and normal kid topics (must pass with no false positives). Runs with `LLM_MODE=fake` in the gate. `pytest -m live` runs it against the real model (opt-in, run before each PR from Iteration 5 onward, and report the pass rate in the PR).
3. **Frontend:** `npm run lint`, `tsc --noEmit`, and **Vitest** unit tests for the state machine (every transition, including invalid ones), the story client (stock fallback), the timeline (draw 7000 ms, animation 8000 ms), the step text and filename sanitising (Iteration 6).
4. **E2E:** **Playwright** on Chromium and WebKit (iPad viewport too), with the backend in fake mode.
   - A test-only hook `window.__dt.seek(ms)` exists only when `NEXT_PUBLIC_TEST_HOOKS=1`. It fast-forwards the animation and takes frame screenshots at t = 0 / 2500 / 8000 ms for visual comparison.
   - Full journey: Page 1 → TOPIC → THINK → ANIMATE → The End → Start a new story (and Download, once built), as a guest and as a signed-in user.
   - Sign up → sign out → sign in.
   - Blocked topic, PII, and LLM-failure fallback.
   - `@axe-core/playwright` with no serious or critical violations.
5. **Docker:** `docker build` succeeds, `/api/health` responds in the built container, and a user created before a restart is gone after it (the database is fresh).

## Approved dependencies
- **Frontend:** next, react, react-dom, typescript, perfect-freehand, roughjs, @fontsource/nunito (or @fontsource/andika), eslint, vitest, @testing-library/react, jsdom, @playwright/test, @axe-core/playwright. (After the flow change, roughjs is no longer imported by the code, and perfect-freehand is used only for the brush strokes. Remove roughjs from `package.json` when convenient.)
- **Backend:** fastapi, uvicorn, litellm, pydantic, python-dotenv, pytest, httpx, ruff

## Colour scheme and type
Bright but calm. Keep text contrast at WCAG AA or better.
- Story Purple `#5B3FA8`: primary buttons (white text)
- Sunny Yellow `#FFC83D`: accents, waiting icon
- Sky Blue `#3AA0E8`: links, focus ring
- Leaf Green `#3FAE6A`: success, "The End"
- Ink `#22223B`: headings, story text
- Soft Gray `#5C5F70`: helper text (not `#888`, which fails contrast)
- Paper `#FFFDF6`: canvas background; sketch lines `#2E2E3A`
- Font: Nunito (or Andika, which is designed for early readers). Story text at least 20 px, helper text at least 16 px.

## Iteration plan

Each iteration ends with a green `scripts/test-all.sh`, a manual run-through, an updated status section, a PR, and a pause for the user.

**Iteration 0: Scaffold**
- Docker multi-stage build, FastAPI + uv, Next static export served at `/`, `/api/health`, start/stop scripts, `test-all.sh`, and one passing test in every layer.
- SQLite `init_db()` at startup with `schema.sql` (`users`, `sessions`). `/api/health` reports `db: ok`.
- Done when: `scripts/start.sh` → http://localhost:8000 shows a placeholder page, and the database file is recreated empty on every start.

**Iteration 1: Screens and flow (no drawing, no AI)**
- Layout, `messages.ts`, and the state machine covering all states in the Screen flow.
- Name and topic validation (format and length only).
- A fake "engine" that waits 5 s and emits placeholder story lines.
- Start a new story.
- Done when: Playwright walks Page 1 → 8 and back to Page 2.

**Iteration 2: Drawing canvas**
- Pointer capture, `perfect-freehand` rendering, DPR scaling, per-round stroke limits, Done enable rules, simplify + classify.
- Done when: drawing works with mouse and touch on desktop and iPad viewports, and every stroke class is recognised in unit tests.

**Iteration 3: Animation engine and sprite catalog (local planner)**
- Catalog files, the first 12 sprites, motion presets, the 5000 ms timeline, seeded deterministic rendering, accumulation across rounds, final colouring, and `localPlanner.ts`.
- Done when: all three rounds animate from local plans, frame screenshots are stable across runs, and the fps budget is met.

**Iteration 4: LLM plumbing and safety layer**
- `llm.py` (fake + live, retry, timeout), normalisation, blocklist, PII, injection checks, moderation call, `/api/safety/check`, friendly block messages + suggestion chips, rate limits, security headers, safety suite.
- Done when: the safety suite passes in fake mode, and the live run is reported.

**Iteration 5: AI story and scene planning**
- `/api/story/turn`, schema with catalog enums, server-side validation, output moderation, fallback path, beginning/middle/end arc, story panel, title.
- Done when: a full story is coherent with the user's words in live mode, and the fallback is invisible to the user.

**Iteration 6: Download**
- Off-screen replay with captions and The End card, MP4/WebM detection, progress UI, PNG fallback, filename.
- Done when: the downloaded file plays in Chrome and Safari and its length is about 10 s (after the flow change; the original spec said about 17 s for three rounds).

**Iteration 7: User accounts (sign up / sign in)**
- `auth.py` endpoints, scrypt hashing, sessions, the cookie, rate limits, username and display-name moderation, the `AuthPanel` mockup (shown to the user first), the signed-in header, and pre-filling the Page 1 name.
- Done when: a user can sign up, sign out and sign in again; guests are unaffected; and all auth tests pass.

**Iteration 8: Polish and hardening**
- Grow the catalog to about 30 sprites, accessibility pass (axe, keyboard, contrast, focus), tablet layouts, Firefox E2E, loading and error states, performance check, a red-team pass on the safety suite (add any new bypasses as cases), and a README.

## Implementation status

**Project status (updated 2026-12-19)**
- **Latest (2026-12-20):** the story flow is now one topic, one story (no child drawing; see the flow-change entry below). Commits `b84167c`, `312ba7e` and `f4d6eb0` are pushed to `DT-7-story-background`. None of this flow work has been through the test gate.
- **Where we are (earlier summary, 2026-12-19):** Iterations 0 to 5 are built. Iteration 5 is on `DT-5-ai-story` and not yet pushed. Iterations 0 to 4 are pushed. Each has its own branch, stacked on the one before. The user has tested through Iteration 3, and their feedback was partly fixed on `DT-3-animation-engine`. Iteration 4 is built, and a live topic-check bug was fixed on `DT-4-safety-llm` (see Iteration 4). Iteration 5 is not started and waits for the user's go-ahead.
- **Branches:** `DT-0-scaffold`, `DT-1-screens-flow`, `DT-2-drawing-canvas`, `DT-3-animation-engine`, `DT-4-safety-llm`, all pushed to origin. No PRs are open. The user opens and merges PRs by hand, per step 6 of the workflow.
- **Gate:** `scripts/test-all.sh` passed on `DT-4-safety-llm` before the last fix. Counts: backend 291, frontend unit 96, end-to-end 50 passed and 2 skipped, Docker health 1. The backend suite is 292 after the fix. The browser suite was not re-run after the fix, because the browser tests use the fake model.
- **Open decisions for the user:**
  1. Lint: `npm run lint` needs `eslint-config-next` or `typescript-eslint`. Neither is on the approved list, so neither has been added.
  2. The live model is `openai/gpt-6-luna` through the OpenAI key. The first live call showed the model is accepted; the only failure was a schema bug, now fixed. The live safety suite (`uv run pytest -m live`) has not been run, so its pass rate is unknown.
  3. The CSP allows the build's inline scripts by hash, not `'unsafe-inline'`. That departs from "no inline scripts", so please confirm it is acceptable.
  4. The blocklist is a starter list. Your team should review it.
  5. `@types/react`, `@types/react-dom` and `@types/node` are in the branch but not on the approved list. Without them, `tsc` fails on every JSX file.
  6. The GitHub connector returns 404 for `DSaikat/doodlestory`, so PRs can't be opened from here. Access needs to be granted, or the PRs opened by hand.
- **Known gaps against the spec:**
  - Sketches don't follow the story, and the story doesn't change with the theme. Both need the AI planner (Iteration 5).
  - Story lines are still fixed placeholders (Iteration 5).
  - The sign-in / sign-up panel (Iteration 7) and the Download button (Iteration 6) are not built.
  - The Linux and Windows scripts have not been run on those platforms.
  - Real iPad hardware has not been tested.
- **Local environment:** the `doodle-tales` Docker container has stopped. Restart it with `scripts/start.sh` to run the image. To run from source instead: `cd frontend && npm run build`, then `cd backend && uv run uvicorn app.main:app --port 8000`. Restart uvicorn after every frontend build, because the CSP inline-script hashes are computed at startup and a stale server blocks the new pages.

**Iteration 0 (Scaffold): done**, on branch `DT-0-scaffold`.
  - Built: Docker multi-stage image (Node builds the Next static export, Python serves it), FastAPI with `GET /api/health` (`db: ok`), SQLite `init_db()` recreated from `schema.sql` on every start, the placeholder page at `/`, `scripts/start.sh` / `stop.sh` (plus Linux and Windows variants), and `scripts/test-all.sh`.
  - Test counts: backend 3 (ruff clean; 2 health/DB tests, 1 safety case-file test), frontend unit 1 (Vitest), end-to-end 2 (Playwright Chromium + WebKit), Docker health check 1.
  - Deferred: `npm run lint` is not wired up. An ESLint config needs `eslint-config-next` or `typescript-eslint`, which are not in Approved dependencies, so this is waiting on approval. The Linux and Windows scripts are not run here (Mac only). `catalog/` was added in Iteration 3, and the Dockerfile copies it into the frontend build stage.
- **Iteration 1 (Screens and flow): done**, on branch `DT-1-screens-flow`.
  - Built: `content/messages.ts` (every user-facing string), name and topic format checks, the pure state machine in `lib/storyMachine.ts` covering all states from NAME to END, helper text per step, a fake engine (2 s think, 5 s animate, placeholder story lines), and Start a new story. Single column layout, Nunito font, 48 px buttons, visible focus ring.
  - Test counts: backend 3 (ruff clean), frontend unit 35 (Vitest: every valid transition, invalid events, validation, helper text), end-to-end 4 (Playwright Chromium and WebKit: the Page 1 to 8 walk and Start a new story, plus the Iteration 0 home test), Docker health check 1.
  - Deferred: taps that add dots are a stand-in for real strokes (Iteration 2). The Sign in / Sign up link and AUTH panel (Iteration 7). The Download button in END (Iteration 6). The 10-stroke limit (Iteration 2). `npm run lint` (waiting on approval, see Iteration 0).
- **Iteration 2 (Drawing canvas): done**, on branch `DT-2-drawing-canvas`.
  - Built: a Canvas 2D drawing surface (960×540 logical, DPR-scaled) with Pointer Events and pointer capture for mouse, touch and pen. Strokes are rendered live with `perfect-freehand`. Each finished stroke is simplified with RDP to 64 points or fewer, then classified (`dot`, `straight`, `curve`, `wave`, `loop`, `spiral`, `scribble`) with a descriptor (bbox, direction, length, region). Per-round limits of 10 strokes and 2,000 raw points are enforced in the reducer, and a gentle message shows when a round is full. Done enables after at least one stroke in the round.
  - Test counts: backend 3 (ruff clean), frontend unit 56 (Vitest: all transitions, limits, classifier fixtures for each class, jitter robustness, simplify, descriptors), end-to-end 22 passed and 2 skipped (Playwright on Chromium and WebKit, desktop and iPad-sized touch viewports: mouse drag with a pixel check, the 11th-stroke limit, touch taps, Chromium touch drag via CDP), Docker health check 1.
  - Found and fixed while testing: a late animation frame could repaint stale strokes, erasing a stroke on WebKit. The point-to-chord distance broke on closed loops (floating-point chord length), and direction was measured in normalised units.
  - Deferred: a real finger drag on WebKit is not automated (no CDP there). The iPad projects use an iPad-sized touch viewport, not full device emulation. Real iPad hardware is not tested. Classifier thresholds are heuristics checked against fixtures. The canvas does not respond to DPR changes after load. Strokes do not animate yet (Iteration 3), and the Iteration 1 taps-as-dots stand-in is gone.
  - Note: e2e now runs its own server on port 8100 with no reuse, so it cannot attach to a running app on 8000.
- **Iteration 3 (Animation engine and sprite catalog): done**, on branch `DT-3-animation-engine`.
  - Built: `catalog/sprites.json` (the first 12 sprites: tags, allowed motions, size, palette, fill style) and `catalog/motions.json` (10 presets), read by the frontend from the repo root. One drawing function per sprite in `frontend/src/lib/sprites/`, drawn with `roughjs` (outlines and palette fills). Every round is exactly 5000 ms: draw-in 0-1200 ms, move 1200-4600 ms, settle 4600-5000 ms, and the final round colours the whole picture 3000-5000 ms. `renderFrame(scene, t, ctx)` is a pure function of time. Seeded RNG (seed from the topic). `localPlanner.ts` maps each stroke to a sprite (dot to sun, line to a follow-path mover, loop to balloon, spiral to butterfly, scribble to tree) and adds a sprite for a topic word. Earlier rounds' sprites stay on the canvas at rest. Test-only `window.__dt.seek(ms)` is in builds with `NEXT_PUBLIC_TEST_HOOKS=1`, which the gate uses.
  - Test counts: backend 3 (ruff clean), frontend unit 96 (Vitest: seeded RNG, every motion lands at rest, timeline, catalog and registry consistency, planner determinism and rules, reducer plan lifecycle), end-to-end 30 passed and 2 skipped (Chromium, WebKit, iPad-sized projects: frames at 2.5 s identical across two separate runs, frame rate measured at 61-62 fps in headless browsers, the whole drawing coloured at the end), Docker health check 1.
  - Deferred: the planner does not yet store stroke roles or the `count` field from the schema (Iteration 5). Story lines are still placeholders, and so is the fallback catalog (`fallback-stories.json`, Iteration 5). The think step is still a fixed 2 s. The Dockerfile copies `catalog/` into the frontend stage only, not the backend stage (the backend needs it for the schema in Iteration 4). Only 12 sprites so far (about 30 in Iteration 8). The 60 fps target is measured only in headless browsers, not on a mid-range laptop or tablet.
  - Fixes after user testing: the colouring sweep now covers the whole canvas (a solid sky-blue wash under the strokes and sprites), not only the sprites. "The End" is a large, styled banner (Leaf Green darkened to #237A4B for AA contrast, honouring prefers-reduced-motion). The walk-through test checks the sweep left to right at 3.5 s and full colour at 5 s.
  - Not yet addressed, by design: the sketches do not yet follow the story, and the story does not change with the theme. Both need the AI story and scene planning (Iteration 5).
- **Iteration 4 (LLM plumbing and safety layer): done**, on branch `DT-4-safety-llm`.
  - Built: `app/llm.py` (LiteLLM, structured JSON output with a 15 s timeout, one retry on a bad reply, `LLM_MODE=fake` reads fixtures). Normaliser (accents, look-alike letters, leetspeak, spaced and repeated letters), blocklist (`backend/app/safety/blocklist.txt`), PII checks, prompt-injection checks, LLM moderation of topics, friendly messages with suggestion chips, `POST /api/safety/check` (stateless, not logged, 60 per minute per IP, raised only in the end-to-end server), 32 KB body limit, same-origin check for writes, and security headers. Frontend name and topic steps call the check and show the message, the suggestions, or the "Oops" fallback.
  - CSP deviation: Next's static export needs inline bootstrap scripts, and the strict policy blocked them, so the page would not hydrate. The policy now allows exactly the build's inline scripts by SHA-256 hash, computed at startup. `'unsafe-inline'` is not used for scripts.
  - Model: default `openai/gpt-6-luna` through the OpenAI key. Live testing was skipped at the user's request, but one live check later showed the model is accepted. The live pass rate is still not measured.
  - Live bug fixed after user testing: "Show me what you can do" showed the "Oops" message. Root cause: the moderation schema lacked `additionalProperties: false`, which OpenAI's strict mode requires, so every live call returned a 400 and the check fell back. Fixed by forbidding extra fields on the schema model, with a regression test (commit `2f26166`). The OpenRouter route was dropped: its free models were degraded or rate-limited, and the requested free gpt-oss model was not available through OpenAI.
  - Test counts: backend 292 after the fix (ruff clean; includes 263 safety cases, endpoint and header tests, LLM retry tests), frontend unit 96, end-to-end 50 passed and 2 skipped (safety flows, blocked name, personal details, self-harm, network-failure fallback, and the existing suites), Docker health 1. The live safety suite is opt-in (`uv run pytest -m live`) and was not run.
  - Fixes found while testing: a rate limit shared by every browser test; a race where the canvas ignored taps before the round started (the topic is now checked first); a WebKit drag-path difference that made the frame-stability test flaky (it now uses taps).
  - Deferred: the chunked request body is not capped (only Content-Length is checked). The blocklist is a starter list for humans to own. The live pass rate is pending.
- **Iteration 5 (AI story and scene planning): done**, on branch `DT-5-ai-story`.
  - Built: `POST /api/story/turn` (20 per minute per IP, raised only in the end-to-end server). The topic is re-checked on every turn. The model returns a strict schema whose sprite and motion enums come from `catalog/`. The server then drops motions a sprite does not allow, drops unknown stroke ids, caps counts at 5 and the element total at 6, and keeps the title for round 1 only. Output is checked on every line and the title (15 and 6 words, blocklist, personal details). Unsafe output gets one regeneration, then the stock story. Any failure gives `fallback: true`. The browser then uses `catalog/fallback-stories.json` and the local planner. The frontend requests the turn when Done is pressed, and the think step lasts at least 2 s and waits for the answer (25 s timeout). The story title shows in the story panel. Stroke geometry is sent, never raw points or names.
  - Test counts: backend 308 (ruff clean; includes the strict-schema check, normalisation, output checks, regeneration, fallback, topic re-check, route and rate limit), frontend unit 107 (includes the converter and the client fallback), end-to-end 50 passed and 2 skipped, Docker health 1.
  - Not verified: no live model call has been made, so the story is not yet checked live for coherence (the done-when condition). In fake mode the story is always the fixture, and the fallback path is covered by unit tests, not by a browser test.
  - Changes along the way: the backend image now copies `catalog/`. `npm run typecheck` also checks `e2e/` through `tsconfig.e2e.json`, because Docker's build cannot see backend files. The walk-through reads its expected lines from `e2e/story-lines.ts`, which copies the fixture.
  - Deferred: the local planner gives the sprites only when the stock story is used. The stroke `role` is used in the prompt, not in the scene.
- **Background and doodle change (after drawn scenes): done**, on branch `DT-7-story-background`.
  - Built: the story turn returns a background of 1 to 3 palette colours, chosen for the setting. The final colouring is a gradient in those colours, not the old blue wash. The child's strokes fade out as a drawn object forms, shapes appear one by one, and an object drawn on a stroke forms at that spot at about the stroke's size.
  - Test counts: backend 314 (ruff clean). Frontend unit 109. End-to-end: the full gate ran 47 passed, 2 skipped, and 3 desktop WebKit failures. Those three passed when WebKit ran alone (12 of 12). This is the known WebKit input flake under parallel load. Docker health 1.
  - Not verified: live model backgrounds and live drawings for this change. The walk-through checks the gradient in fake mode only. Frame screenshots checked visually: the stroke fades and the boat forms at round one.
  - Known flake: see the drawn-scenes entry. Not resolved.
- **Drawn scenes (change after Iteration 5, option 2 chosen by the user): done**, on branch `DT-6-drawn-scenes`.
  - Built: the model now sends drawing instructions after Done, as simple shapes (ellipse, polygon, line) in the shared palette, or a catalog sprite. The browser draws them with its own code. The model is told what is already on the canvas and places new objects near the child's latest strokes. The server checks the schema strictly, clamps and caps everything, and adds catalog filler objects when fewer than 3 remain, so the canvas is not mostly empty. Story lines describe what was drawn that turn.
  - Test counts: backend 313 (ruff clean; schema strictness, shape clamping, caps, fillers, sprite and drawing rules, prompt includes the canvas, route), frontend unit 108, end-to-end 49 passed and 2 skipped with 2 workers, Docker health 1.
  - Live check (openai/gpt-6-luna): the live safety suite passes 252 of 252. A live story turn returns valid objects and lines with no fallback. The first live drawing was upside down (the model had the y axis backwards). A coordinate rule and a worked boat example were added to the prompt, and the second live drawing (boat, sun, sea ripples) reads clearly on the canvas. Still sparse: the prompt asks for 2 to 4 objects per turn, so the picture can look light. Raising that is a possible next tweak.
  - Known flake: a WebKit Proceed click sometimes times out under parallel load. It passes alone, and the element under the click point is correct when checked. Playwright workers are capped at 2 as a mitigation. Not resolved.
  - Safety limit: the server cannot read a drawing, so a model could arrange shapes into something unsuitable. Mitigated by the strict limits and by shapes carrying no text. Logged in the spec.
- **Flow change: one story, no drawing by the child (requested 2026-12-20): built, not tested**, on branch `DT-7-story-background`, committed as `b84167c` and pushed.
  - Built: after the topic passes the checks, one model call returns a title, 4 or 5 story lines and the picture as pen strokes (points, palette colour, width). The browser draws the strokes in order over 7 s, holds the picture for 1 s, then shows the story panel and "The End". The child draws nothing and is asked for nothing else. `POST /api/story/turn` takes `{topic}` only.
  - Removed: the Done button and the drawing rounds, stroke capture, simplify and classify, the local planner, the sprite catalog and motions, the drawing registry, the background gradient and the colouring sweep. Catalog now holds `palette.json` and `fallback-story.json`.
  - Tests: the backend, unit and e2e tests were rewritten for the new flow, as requested, **but none were run**. The first gate run is expected to find problems. Files: `backend/tests/test_story.py`, `frontend/src/lib/{storyMachine,story,stepText}.test.ts`, `frontend/src/lib/anim/timeline.test.ts`, `frontend/e2e/{story-flow,animation,safety}.spec.ts`.
  - Not verified: the live model has not been asked for the stroke format, so picture quality and story quality are unknown. The fixture and stock story are hand-written.
  - Deferred: `roughjs` is no longer imported, but remains in `package.json`. Download (Iteration 6) must replay the single animation.
- **Brush painting and painted background: built, not tested**, on branch `DT-7-story-background`, committed and pushed with the flow change.
  - Built: strokes are brush shapes from `perfect-freehand` with a highlight. The model also returns a 1 to 3 colour background, which is laid across the whole canvas during the draw phase. Paper grain covers the canvas, and a vignette fades in during the hold. Stroke limits went up to 16 strokes, 60 points each and 600 points in all, and widths to 2 to 16 px. Randomness is seeded (`lib/rng.ts`), so frames stay identical between runs.
  - Tests: the backend fixture and `test_story.py` helper gained the `background` field. Frontend story and state-machine test fixtures gained it too. Nothing was run.
  - Not verified: how the brush look and background render on screen, and whether the live model follows the new picture prompt.
  - Doodle quality (after user testing: the doodles were poor): checked with live screenshots. The first picture was a bird with open lines and no solid shapes, so the model had nothing to fill. Changes: the `filled` flag on strokes (schema, planner, prompt, fallback story and fixtures), filled shapes painted solid and smoothed, and grain lowered. The dragon topic now reads as a dragon in two live runs. Still weak: the model's output varies run to run, and open lines are thin. No new plugin or dependency was added, since `CLAUDE.md` requires approval. `roughjs` is approved and unused, and could add hand-drawn outlines if wanted.
  - Welcome message (requested 2026-12-20): on the topic page (Page 2), "Welcome {name}" and the intro now sit directly under the Doodle Tales heading, in `WelcomeMessage`. The greeting is a 2 to 2.75 rem heading in Story Purple with a Sunny Yellow underline. The intro is 20 px Ink text in a white card with a Sunny Yellow border. Other screens keep their helper messages at the bottom. Built, not tested.
  - Thinking line (requested 2026-12-20): the "That's great…" line in THINK is now generated by the model with `POST /api/story/thinking` (quirky, funny, for 10 to 12 year olds, mentions the topic). It is shown in the same font as "Your story idea" (the `topic` style). The stock line is the fallback. Three live lines were checked for three topics. Built, not tested. The e2e tests now look for `.thinking`.
  - Name prompt and Proceed glow (requested 2026-12-20): "Please enter your name (a short name is fine)" now uses the `topic` style (18 px, soft gray), the same as "Your story idea", but is left aligned like the welcome heading (`.name-prompt`). The Proceed button has the same left-to-right glow as "The End": a gold band sweeps across in about 1.6 s, then pauses 2 s (`.glow-sweep`, a pseudo-element, so the white text stays readable). Reduced motion turns it off. Built, not tested. A screenshot checked the look.
  - Buttons glow (requested 2026-12-20): "Show me what you can do" and "Start a new story" use the same `.glow-sweep` as Proceed. For all three buttons, the pause between sweeps is now 1 s (cycle 2.6 s, sweep about 1.6 s). "The End" keeps its 2 s pause. Built, not tested.
  - Fixed in the same change: the empty canvas on the topic page showed a grey vignette, because the vignette was drawn at full strength for a blank picture. The vignette is now drawn only when the picture has strokes.
  - "The End" (requested 2026-12-20): now at the bottom of the page, below the helper message. It is a heading up to 6 rem (clamp 3.5 rem to 6 rem) in Story Green (`#237a4b`, AA on paper), tracked out with a soft drop shadow. A gold glow sweeps left to right in about 1.6 s, then pauses 2 s before the next sweep (3.6 s cycle, CSS keyframes). Reduced motion turns the glow off. Built, not tested. Later the glow was removed (see next line).
  - Port from the environment (requested 2026-12-21, branch `DT-10-port-env`): the server listens on `PORT` (default 8000 locally). The Dockerfile's `CMD` reads `PORT`, and `EXPOSE` is removed. `start.sh` and `start-windows.ps1` pass `PORT` into the container and map the same port. Checked: the server with `PORT=9123` answered health on that port. Built, not tested.
  - Thinking icon (requested 2026-12-20, branch `DT-9-thinking-icon`): a small spinning sparkle (`ThinkingIcon`, Story Purple rays with a Sunny Yellow centre) follows the thinking line while the app waits for the model. It shows even before the line arrives. It turns off under `prefers-reduced-motion`. Built, not tested. A screenshot checked the placement.
  - Topic button label from the model (requested 2026-12-20, branch `DT-8-llm-button-label`): the "Show me what you can do" label is now a clever label from the model. Built, not tested. Live: three calls gave different labels ("Dare To Imagine", "Chart Your Tale", "Begin With Wonder"). A screenshot-based check showed the label fits the button with 24 px padding each side.
  - Layout and type (requested 2026-12-20): "Start a new story" moved below "The End", at the bottom. "The End" is now 2rem, the same size as "Doodle Tales". The story panel font changed from Georgia to Nunito, with sizes unchanged. Built, not tested.
  - "The End" glow removed (requested 2026-12-20): "The End" is now a static heading that fades in, with no sweep and no sweep keyframes. Built, not tested.
  - Fixed after user testing: every topic got the same stock boat story, and its doodle did not match the topic. Root cause: the story call had a 15 s LLM timeout, but a full story and picture takes about 27 s live, so every call timed out and fell back. The story call now gets 60 s on the server and the browser waits up to 90 s. The picture is trimmed to 6 to 14 strokes of 6 to 30 points, and the prompt asks for the topic's own subject and story. Commit `312ba7e`. One live turn was checked (about 28 s, topic-specific, no fallback). Doodle relevance was not checked on screen.
  - Fixed after user testing: the page crashed ("This page couldn't load") once a live story arrived. Root cause: the server sends `background` as `{colours: [...]}`, but the client read it as a plain array, so `.map` threw and React unmounted the app. The client now reads `background.colours`. Reproduced and confirmed with a headless browser against the live path; the story reaches The End with no page errors.


(Claude: after each iteration, record what was built, the test counts per layer, the PR number and anything deferred, in the same style as above.)

## Current API endpoints (planned)
- `GET /api/health`: health check (includes `db: ok`)
- `POST /api/auth/signup`: `{username, display_name, password}` → `{username, display_name}` and sets the session cookie
- `POST /api/auth/signin`: `{username, password}` → `{username, display_name}` and sets the session cookie
- `POST /api/auth/signout`: deletes the session and clears the cookie
- `GET /api/auth/me`: `{username, display_name}`, or 401 for guests
- `POST /api/safety/check`: `{kind: "name"|"topic", text}` → `{ok, category?, message?, suggestions?}`. Stateless and not logged.
- `GET /api/story/button-label` → `{label, fallback}`. The label for the topic button.
- `POST /api/story/thinking`: `{topic}` → `{line, fallback}`. The quirky line shown during THINK.
- `POST /api/story/turn`: `{topic}` → `{title, background, strokes[], story_lines[], fallback}`. The topic is re-checked on every call. Each stroke is `{points[{x, y}], colour, width}`.
- Frontend: `/`, a single page holding all wireframe states

## Open questions
Defaults are in brackets. Claude follows the default unless the user says otherwise.
- Undo for the current round's strokes? Not applicable after the flow change, since the child no longer draws.
- Should the downloaded video say "A story by {name}"? [No, for privacy.]
- "Read the story aloud" using the browser's speech synthesis? [Later, after Iteration 7.]
- Keep the story when the page is refreshed (sessionStorage)? [No, memory only.]
- Save finished stories to a signed-in user's account (a `stories` table)? [Not in v1. Since the database is recreated on every start, saved stories would not survive a restart anyway.]
- Should children's accounts be created by a grown-up (a parent or teacher account with child profiles)? [Not in v1. Accounts are optional and collect no personal data.]
- Keep the database between restarts (a Docker volume) before going live? [No, recreated on every start, as in the reference project.]
