# LinguaWelle redesign and release checks

Release date: 13 December 2026.

## Scope

Upgraded the existing React application and existing Vercel deployment. The LinguaWelle name, A1–B2 learning levels, original learning materials, API integration, and browser storage keys are retained. New state is additive. This is not a replacement static mockup.

The shared design system uses blush, lavender, mint, blue and peach accents, locally served Cormorant Garamond and DM Sans fonts, occasional Caveat notes, a wave wordmark, and restrained study-journal illustrations. Navigation covers all thirteen existing learning areas, with a desktop sidebar and a mobile drawer plus quick navigation.

## Verified learning flows

- Homepage, current level, continue-learning destination, all primary navigation routes and browser route links.
- Daily practice: a complete B1 session, wrong-answer retry and English explanation, vocabulary recall in both directions, translations, saved writing, save-and-resume after reload, section submission, final results and history.
- Focused topic practice: selectable sentence blocks, saved progress and keyboard/scroll focus moving to answer feedback.
- Grammar: topic switching, incorrect-answer explanations, relevant new questions when AI is unavailable.
- Vocabulary: manual word entry, article/plural/example fields, card flipping, recall review and shared progress.
- Level tests: incorrect and correct answers, score calculation, retrying missed questions, saved results and a new authored test.
- Writing: task-specific draft persistence, phrase insertion, curriculum task routing and protection against a late response appearing on a different draft.
- Reading and listening: content and transcripts, comprehension submission, feedback, and learning-path progress.
- Speaking: curriculum scenario routing, mobile topic selection, study-tool controls and an honest unavailable-service state.
- Search: one canonical grammar result, relevant lesson content and a working link into the lesson.
- Progress: actual activity, seven skill areas, pending writing feedback, recent topics, test history and daily/weekly/monthly views.
- Mistake revision: source-topic diagnosis, fresh targeted drills, explanation and completion controls.

## Layout and accessibility

The live deployment was inspected on desktop and in same-origin responsive frames at 320 and 375 CSS pixels. Reviewed pages fit the viewport without horizontal scrolling. Mobile navigation, comfortable tap targets, native level/topic selectors, keyboard focus, drawer Escape behavior and focus restoration were checked. Reduced-motion styles are implemented.

The responsive review fixture is emitted only for Vercel preview deployments; it is excluded from production output.

## Engineering checks

TypeScript validation, all 66 automated regression checks and the production build pass. Regression coverage includes adaptive progression, question generation, scoring and history, data preservation, learning-path progress, writing task routing, search, topic-targeted revision and saved-mistake provenance.

## Deployment configuration and limits

The production deployment does not currently have a configured server-side `GEMINI_API_KEY`. Authored lessons, question banks, daily practice, vocabulary recall and saved progress remain usable. Personalized AI conversations, writing assessment and image/document vocabulary extraction require that variable and a new deployment. The application saves pending writing instead of inventing a score.

AI success paths and real microphone/audio hardware behavior were not certified by these checks. Existing voice and import integrations are retained. Progress remains local to the current browser; cross-device account synchronization is not implemented. Built-in exercises use a finite authored bank and contextual variations. Practice results are not an official Goethe qualification.
