# LinguaWelle

**Learn languages, beautifully.** A German study space for A1, A2, B1 and B2.

This is the existing React/TypeScript application, upgraded with a shared pastel design system, clear desktop/mobile navigation, learning journal homepage, and real progress dashboard. Existing learning content, vocabulary imports, exercises, speaking tools, and local storage keys are retained.

## Run locally

```bash
npm ci
npm run dev
```

The Express/Vite development server runs on port 3000. Use `PORT` to choose another port.

```bash
npm run lint
npm test
npm run build
npm start
```

For the built Node server, set `NODE_ENV=production` when running `npm start`.

## Vercel

The existing deployment uses `api/index.ts` for Express and `dist` for the Vite build. `vercel.json` installs from the npm lockfile and runs TypeScript checks before building. Keep the server-side `.js` import extensions used by Vercel's ESM function loader.

- `GEMINI_API_KEY`: required for personalized AI conversations, image/document vocabulary extraction, and writing/sentence feedback. Configure it as a **server-only** variable for the relevant Vercel environments and redeploy. Never put it in source code or use a `VITE_` prefix.
- `GEMINI_MODEL`: optional tested model override; defaults to `gemini-flash-latest`.
- Without an AI key, Daily Adaptive Practice uses the authored A1–B2 exercise collection. Grammar, translations, vocabulary review and history remain usable. Writing drafts are saved and marked pending evaluation; no simulated grades are awarded.
- `/api/health` reports the release identifier and whether AI feedback is configured. It never exposes the key.

## Learning behavior

Daily practice contains 20–30 mixed grammar questions (at least two per selected topic), five translations, available due vocabulary cards (up to 20), a writing task, and fresh revision questions when weaknesses exist. Focused topic sessions are shorter.

Difficulty is tracked per topic across multiple completed sessions. One answer or one good session does not advance a topic. Stronger topics receive fewer hints and more complex constructions; weak topics keep targeted practice. Vocabulary is shared with the existing manual and image/document import features. Recently mastered cards are not used simply to fill a daily quota.

The built-in question collection has finite authored templates and contextual variations. AI generation can provide additional contextual variety when configured. The platform provides practice feedback, not official Goethe certification.

## Persistence

Existing keys such as `deutsch_flashcards_v2`, `deutsch_tracked_mistakes_v2`, `antigravity_exercise_progress_records_v1`, and `linguawelle_daily_v1_LEVEL` are preserved. New preferences, writing drafts, level-test history, and per-level study-plan keys are additive. Progress is stored in the current browser; account-based cross-device synchronization is not implemented.

Old example mistakes are retained as study material and excluded from personal performance until they reflect a real learner attempt. Opening the application does not create a learning streak or fabricate mistakes.

## Design and accessibility

Cormorant Garamond headings, DM Sans interface text, and occasional Caveat notes are served locally. Blush/lavender branding is supported by mint, blue and peach category accents. Keyboard focus, dialog trapping, labelled controls, native mobile level selection, reduced-motion preferences, responsive layouts and browser back/forward navigation are supported.

A responsive iframe review page is emitted at `/__qa_responsive.html` **only in Vercel preview builds**. It is not emitted in production builds or linked from the learning interface.
