# Agent log

One entry per agent session, newest at the bottom. Be honest: what went wrong is the useful part.

<!-- Copy this block for each session:

## YYYY-MM-DD · <short title>
- Goal:
- Delegated:
- Checkpoints:
- Went wrong:
- Changed by hand:

-->

## 2026-10-21 · Add the MCP npm command and record the session
- Goal: Create the missing package manifest with the `mcp` startup script and complete the session notes.
- Delegated: None.
- Checkpoints: `node mcp-server/check.mjs -- npm run --silent mcp` passed all 12 checks.
- Went wrong: The default Gemini CLI model had exhausted its daily quota; the description experiment was completed with `gemini-3.5-flash-lite`.
- Changed by hand: Added `package.json`, documented the startup command, and recorded this session's token usage.

## 2026-10-21 · Implement Slice 1 and Slice 2 (Database, Auth, Events, Registration, Organizer Management)
- Goal: Build Slice 1 (database, login, events list) and Slice 2 (registration, signup, cancellation, event creation and deletion with ownership checks).
- Delegated: None.
- Checkpoints: Tested login, event listing, signup/cancellation, event creation, and organizer deletion successfully via local server and PostgreSQL.
- Went wrong: PostgreSQL service was not initially running in the codespace and needed to be started and seeded; bcrypt hash format for seed password required update.
- Changed by hand: Created schema.sql, db connection, authentication and event service layers, routes, and HTML views.

## 2026-10-22 · Architecture Documentation & Concurrency Race Condition Fix
- Goal: Document architecture in SPEC.md, answer reviewer questions, and implement atomic database transaction locking (FOR UPDATE) to prevent signup race conditions.
- Delegated: None.
- Checkpoints: All automated tests pass successfully (`npm test`).
- Went wrong: Initial signup check lacked row-level locking for concurrent signups.
- Changed by hand: Updated `SPEC.md` under `## Architecture`, added `signupTransaction` in `src/db/eventRepo.js`, and updated `signupForEvent` in `src/services/eventService.js`.
- **Какво направи агентът без моя поръчка:**
  - **Допълнителни файлове:** Няма създадени нови файлове извън редакция на съществуващи (`SPEC.md`, `src/db/eventRepo.js`, `src/services/eventService.js`, `AGENT_LOG.md`).
  - **Зависимости:** Не са инсталирани или премахвани нови пакети в `package.json`.
  - **Променени тестове:** Тестовете не са променяни или олекотявани; всички съществуващи тестове остават непокътнати и минават успешно.
  - **Какво е запазено/махнато:** Запазено е цялостното разделяне на отговорностите (separation of concerns), като SQL транзакциите и заключването бяха изнесени в репозиторния слой, а бизнес правилата в сервизния слой. Никакъв код или тестове не са изтрити или компромисени.

## 2026-10-28 · Add Google OAuth sign-in
- Goal: Add a Google sign-in button and complete the OAuth callback at `/api/auth/google/callback`.
- Delegated: None.
- Checkpoints: `npm run coverage` passed, including 100% service coverage and the 80% overall line-coverage gate.
- Went wrong: The first focused test run lacked Google client configuration in one test; the test setup was corrected and the full coverage command passed.
- Changed by hand: Added state-checked Google OAuth, verified-email account matching/creation, secure session regeneration, callback setup documentation, and AC-15 tests. No dependencies or secrets were added.

## 2026-12-06 · Record UI verification limits
- Goal: Complete the UI checklist and re-run the Exercise 4 self-check.
- Delegated: None.
- Checkpoints: The deployed `/health` endpoint returned 200 with `{"status":"ok","db":"ok"}`. `node checks/ex4.mjs` passed 32/34 checks; the remaining failures concern unticked UI items and missing screenshot evidence.
- Went wrong: No browser executable was available, so I could not demonstrate UI behavior or capture screenshots. I did not make a deployment claim that turned out to be false, and found no such false claim during this session.
- Changed by hand: Added honest verification notes to `docs/UI.md` and documented the remaining UI and screenshot work in `READINESS.md`. `course.json` already contained the live URL.

## 2026-12-14 · Exercise 5 self-review and test-first fixes
- Goal: Review Club Events locally and verify the corrections on the `tests` branch.
- Delegated: ChatGPT reviewed the code, prepared regression tests for R2–R4, and helped reconcile the hand-in documents with the commit history.
- Checkpoints: R2 records the empty Gemini response in `4fe0fb7` and its fix in `c6c972f`. R3 records the form contrast check in `3f7c8b5` and the fix in `b4b039c`. R4 records the summary route error test in `9933925` and its fix in `10d765c`.
- Went wrong: The browser still showed the old contrast until the application container was rebuilt.
- Changed by hand: Ran the tests and committed each test separately from its fix. Measured the original error contrast with Chrome DevTools and rechecked the local page after rebuilding.

## 2026-12-14 · Copilot review of main
- Goal: Obtain a separate review of the project.
- Checkpoints: The report described the older `main` code. Its findings about the fixed MCP user, session handling, CSRF, and event validation were compared with the relevant code in `tests`.
- Went wrong: The comparison used different baseline commits, so this report cannot provide a second precision measurement on `79091a8`. A repeat Copilot session was unavailable.

## 2026-12-14 · Gemini review attempt
- Goal: Review commit `79091a8` independently, focusing on HTTP and MCP rules, layer boundaries, Gemini, and accessibility.
- Went wrong: Gemini stopped without returning findings. There was no reported usage data for this attempt.

## Date not recorded · Additional incomplete Gemini attempt
- Goal: Attempt Exercise 5 with Gemini CLI.
- Checkpoints: Recovered the session statistics. The CLI reports 48m 36s elapsed, 54 tool calls, 72 model requests, 1,717,930 input tokens including 1,231,715 cache reads, and 3,348 output tokens.
- Went wrong: The session did not deliver a completed review. The CLI reports 31 added lines, but the statistics do not identify their file or show that they were kept.
