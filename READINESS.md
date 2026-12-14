## 1. Live URL and how to verify it

- Live URL: https://webdev-121326026.onrender.com
- The supplied capture shows the login page, a successful login redirect, and the events page. Signup and cancellation requests also return to the events page.
- How I checked: inspected `webdev-121326026.onrender.com.har`; it records `GET /login` (304), `POST /login` (302), and `GET /events` (200), followed by signup/cancel POSTs and event-page GETs.

## 2. Environment variables

- The app reads `PORT`, `DATABASE_URL`, `SESSION_SECRET`, `PUBLIC_BASE_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GEMINI_API_KEY`, and `MODEL_NAME`. The separate MCP process reads `MCP_TOKEN` and `MCP_USER_EMAIL` and resolves the configured account in the database.
- `PORT` defaults to 3000. If `DATABASE_URL` is unset, the database client tries a local PostgreSQL Unix socket at `/var/run/postgresql`; it does not connect to Neon automatically. `SESSION_SECRET` is set privately in Render, so production does not use the code's `dev-secret-key` fallback.
- The test suite does not require a project `.env` file. `npm test` runs Node's test runner directly: route and repository tests replace database/service calls with fakes, model tests use a fake HTTP client, and OAuth tests set test credentials. These tests do not prove that the deployed database or external providers are reachable.
- `npm start` also does not load `.env` automatically: the project does not use `dotenv` or Node's `--env-file` option in that script. Render supplies production variables through its service environment; the local Compose setup supplies its own isolated database and app variables.
- How I checked: inspected `package.json`, `src/server.js`, `src/db/db.js`, the test files, and `.env.example`.

## 3. What happens when things fail

- Route-level failures in the login and events handlers are logged on the server and generally return an `Internal Server Error` response. The global error handler returns `Something went wrong on our side` for uncaught server errors.
- When Gemini is not configured or a request fails, `generateEventSummary` returns the event description, or title if the description is empty, with fallback tags. `POST /api/events/generate-summary` calls this helper, and both event forms call that route.
- How I checked: read `src/routes/auth.js`, `src/routes/events.js`, `src/server.js`, `src/services/eventService.js`, `src/views/create-event.html`, and `src/views/edit-event.html`.

## 4. Four states of one screen

- The Edit Event page has a loading message, a populated form, and an error message in its browser-side code. It also contains empty-state markup, but that state is not reached for a missing event: the API returns 404 and the page handles every non-2xx response as an error.
- Supplied captures now show Edit Event loading while its request is pending on throttled 3G and a readable 404 error. Separate events-page captures show success after signup/cancellation. Older member and organizer empty-state screenshots exist for the events list. The four states are documented across screens, and the edit page handles a missing event as an error.
- How I checked: read `src/views/edit-event.html` and `src/routes/events.js`; reviewed `docs/ui/edit-loading-3g.png`, `docs/ui/edit-error-404.png`, and the events success captures.

## 5. Request waterfall

- The supplied capture records `GET /login` at about 608 ms, `POST /login` at about 644 ms, then `GET /events` at about 605 ms. Event signup/cancellation requests are followed by a new `GET /events` because these forms use normal navigation/redirects, not an in-place update.
- One signup entry has status `0` at about 1,844 ms; a subsequent signup entry returns `302` at about 1,784 ms. The capture then shows the events page returning `200`. The capture does not show the Edit Event page's asynchronous API request.
- How I checked: read the request method, URL, status, and timing entries in `webdev-121326026.onrender.com.har`.

## 6. Security basics checked

- Event update and deletion require a signed-in session in the route and check event ownership in `eventService`. Signup and cancellation use the signed-in user's ID. The UI displays member signup controls, while the signup service still has no member-only role check.
- Public registration does not let the visitor choose a role. The route extracts only `email` and `password`, and `authService.registerUser` creates the account with role `member`; submitting an extra `role` field does not promote the account.
- Render has a private `SESSION_SECRET` configured with a value different from the repository fallback. As a result, production sessions use the configured secret. If `SESSION_SECRET` were absent, the server would use the repository-visible `dev-secret-key` fallback.
- State-changing HTTP requests use a session-bound CSRF token. The token is stored in the session, emitted in forms and the `X-CSRF-Token` header, and checked with a timing-safe comparison. Logout is now `POST /logout`; `GET /logout` is no longer a state-changing route.
- Password login and registration call `req.session.regenerate()` before storing the authenticated user and generate a new session-bound CSRF token. Google OAuth callback uses the same regeneration and token-refresh pattern.
- Event create and update validate required title/date/capacity fields, reject invalid or past dates, and require positive integer capacity. The route no longer uses `parseInt`, so values such as `5places` cannot be silently truncated.
- How I checked: confirmed the deployed Render environment configuration from the deployment settings and checked the session setup in `src/server.js`; traced `POST /register`, event mutation routes, and their service calls in `src/routes/auth.js`, `src/routes/events.js`, `src/services/authService.js`, and `src/services/eventService.js`.

## 7. Known gaps, ranked by risk

1. **MCP identity should be rechecked after deployment.** The server now requires `MCP_TOKEN` and `MCP_USER_EMAIL`, validates the token, resolves the email to the database account, and uses that account's id and role for event tools. The stdio process acts with one configured identity. The current signup service applies the same capacity and duplicate-registration rules for HTTP and MCP.
   - How I checked: read `mcp-server/server.js`, `.vscode/mcp.json`, `.gemini/settings.json`, and `.env.example`; ran the MCP auth unit tests and the 12-check MCP conformance script.
2. **The requested four states are not yet demonstrated on one screen.** The Edit Event page's empty state is effectively unreachable for a missing event, and the events list waits for database reads on the server without an in-page loading indicator.
   - How I checked: inspected `src/views/edit-event.html`, `src/routes/events.js`, and the supplied HAR; the capture has no edit-page API request.
3. **The UI checklist and screenshot evidence are not complete.** Captures cover 380/768/1280 px events views, loading and 404 error on Edit Event, success on the events page, keyboard focus, and light/dark mode. The four states are documented across screens. Event-action and form button colors now meet 4.5:1 contrast against white based on WCAG 2 calculations; the shared stylesheet gives buttons and button-like links a 44 px minimum height. The older Chrome DevTools capture predates the button fixes. Exercise 5 rechecked the create-form error in the local browser after the contrast fix. The model UI exists, but its thinking/failure/suggestion states still need current browser evidence. Dark mode is implemented and documented.
   - Next step: open the live site in a browser, test each checklist item at the stated viewport sizes and interaction states, capture the required screenshots in `docs/ui/`, and update the checklist only for behaviors you can demonstrate.
   - How I checked: ran `node checks/ex4.mjs`, fetched the live `/login` HTML with `curl`, inspected `src/views/*.html` and `src/public/theme.css`, calculated button color contrast ratios, reviewed the supplied screenshots, and added them under `docs/ui/`. The live `/health` endpoint responds, but HTTP/HAR evidence alone does not show all rendered UI states.

## 8. Model feature

- The service helper uses `gemini-3.5-flash-lite` by default, sends the event title and description to Google's Generative Language API when a key is configured, and times out after 5 seconds. On provider failure or an empty result it returns the description or title as a deterministic fallback. The app supplies the tags. Per-request cost has not been measured.
- The create and edit event forms call the manager-only `POST /api/events/generate-summary` route. The route returns a successful summary or service fallback with HTTP 200. Unexpected errors return HTTP 500 with a JSON error. The form labels the result as a suggestion and saves only when the organizer submits the event.
- Tests do not call Google's provider: `eventService.test.js` injects a fake HTTP client and sets or clears model environment variables per test.
- How I checked: read `src/services/eventService.js`, `src/routes/events.js`, `src/views/create-event.html`, `src/views/edit-event.html`, and the model service tests.

## 9. MCP

- The server defines `list_events`, `create_event`, and `signup_event`, and these tools call functions in `src/services/eventService.js`. It also retains the Exercise 1 lecture tools.
- MCP identity uses `MCP_TOKEN` plus `MCP_USER_EMAIL`; the server validates the token and resolves public id/email/role through `authService.getUserByEmail` before club-event tools run. It no longer uses a hard-coded MCP user.
- How I checked: read `mcp-server/server.js`, `.vscode/mcp.json`, `.gemini/settings.json`, `.env.example`, and the auth/event services; ran `node --test src/services/mcpAuthentication.test.js` and the MCP conformance check.
