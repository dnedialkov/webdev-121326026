## 1. Live URL and how to verify it

- Live URL: https://webdev-121326026.onrender.com
- The supplied capture shows the login page, a successful login redirect, and the events page. Signup and cancellation requests also return to the events page.
- How I checked: inspected `webdev-121326026.onrender.com.har`; it records `GET /login` (304), `POST /login` (302), and `GET /events` (200), followed by signup/cancel POSTs and event-page GETs.

## 2. Environment variables

- The app reads `PORT`, `DATABASE_URL`, `SESSION_SECRET`, `PUBLIC_BASE_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GEMINI_API_KEY`, and `MODEL_NAME`. `.env.example` also lists `MCP_TOKEN`, but the MCP server does not read it.
- `PORT` and `DATABASE_URL` have code defaults. `SESSION_SECRET` is set to a private value in Render and is therefore not using the local `dev-secret-key` fallback. The fallback is retained only for local or misconfigured deployments.
- How I checked: ran `rg -n 'process\.env\.' src mcp-server` and compared the results with `.env.example`.

## 3. What happens when things fail

- Route-level failures in the login and events handlers are logged on the server and generally return an `Internal Server Error` response. The global error handler returns `Something went wrong on our side` for uncaught server errors.
- When Gemini is not configured or a request fails, `generateEventSummary` returns the event description, or title if the description is empty, with fallback tags. The helper is not currently called by an application route, so this fallback is not part of the user-facing event flow.
- How I checked: read `src/routes/auth.js`, `src/routes/events.js`, `src/server.js`, and `src/services/eventService.js`; searched for `generateEventSummary` call sites.

## 4. Four states of one screen

- The Edit Event page has a loading message, a populated form, and an error message in its browser-side code. It also contains empty-state markup, but that state is not reached for a missing event: the API returns 404 and the page handles every non-2xx response as an error.
- Supplied captures now show Edit Event loading while its request is pending on throttled 3G and a readable 404 error. Separate events-page captures show success after signup/cancellation. There is still no empty-state screenshot, and the four states are not demonstrated on one screen; the edit page handles a missing event as an error rather than showing its empty markup.
- How I checked: read `src/views/edit-event.html` and `src/routes/events.js`; reviewed `docs/ui/edit-loading-3g.png`, `docs/ui/edit-error-404.png`, and the events success captures.

## 5. Request waterfall

- The supplied capture records `GET /login` at about 608 ms, `POST /login` at about 644 ms, then `GET /events` at about 605 ms. Event signup/cancellation requests are followed by a new `GET /events` because these forms use normal navigation/redirects, not an in-place update.
- One signup entry has status `0` at about 1,844 ms; a subsequent signup entry returns `302` at about 1,784 ms. The capture then shows the events page returning `200`. The capture does not show the Edit Event page's asynchronous API request.
- How I checked: read the request method, URL, status, and timing entries in `webdev-121326026.onrender.com.har`.

## 6. Security basics checked

- Event update and deletion require a signed-in session in the route and check event ownership in `eventService`. Signup and cancellation use the signed-in user's ID.
- Public registration accepts `role` from the request and passes it to user creation; the registration page offers `organizer`. An unauthenticated visitor can therefore create an organizer account.
- Render has a private `SESSION_SECRET` configured with a value different from the repository fallback. As a result, production sessions use the configured secret. If `SESSION_SECRET` were absent, the server would use the repository-visible `dev-secret-key` fallback.
- How I checked: confirmed the deployed Render environment configuration from the deployment settings and checked the session setup in `src/server.js`; traced `POST /register`, event mutation routes, and their service calls in `src/routes/auth.js`, `src/routes/events.js`, `src/services/authService.js`, and `src/services/eventService.js`.

## 7. Known gaps, ranked by risk

1. **Public organizer self-registration.** `POST /register` trusts a client-supplied role, allowing an unauthenticated person to create an organizer account.
   - How I checked: inspected `src/views/register.html`, `src/routes/auth.js`, and `src/services/authService.js`.
2. **MCP user identity is hard-coded.** The server uses a fixed member identity and does not read `MCP_TOKEN`; the MCP tools therefore do not authenticate the caller or carry the caller's actual role.
   - How I checked: searched for `MCP_TOKEN` and read `mcp-server/server.js`; its `currentUser` is initialized in code.
3. **The requested four states are not yet demonstrated on one screen.** The Edit Event page's empty state is effectively unreachable for a missing event, and the events list waits for database reads on the server without an in-page loading indicator.
   - How I checked: inspected `src/views/edit-event.html`, `src/routes/events.js`, and the supplied HAR; the capture has no edit-page API request.
4. **The model helper is not wired into the event flow.** The helper exists and has tests, but no application route calls it, so users do not receive its generated summary or fallback.
   - How I checked: ran `rg -n 'generateEventSummary' src`; references are in the service and its tests, not in a route.
5. **The UI checklist and screenshot evidence are not complete.** Captures cover 380/768/1280 px events views, loading and 404 error on Edit Event, success on the events page, keyboard focus, and light/dark mode. The four states are not shown on one screen and there is no empty-state capture. Event-action and form button colors now meet 4.5:1 contrast against white based on WCAG 2 calculations; the shared stylesheet gives buttons and button-like links a 44 px minimum height. The existing Chrome DevTools capture predates these fixes and needs a fresh measurement after deployment. The model thinking/failure/suggestion states remain unavailable because the model helper is not wired into the UI. Dark mode is implemented and documented.
   - Next step: open the live site in a browser, test each checklist item at the stated viewport sizes and interaction states, capture the required screenshots in `docs/ui/`, and update the checklist only for behaviors you can demonstrate.
   - How I checked: ran `node checks/ex4.mjs`, fetched the live `/login` HTML with `curl`, inspected `src/views/*.html` and `src/public/theme.css`, calculated button color contrast ratios, reviewed the supplied screenshots, and added them under `docs/ui/`. The live `/health` endpoint responds, but HTTP/HAR evidence alone does not show all rendered UI states.

## 8. Model feature

- The service helper uses `gemini-2.5-flash` by default, sends the event title and description to Google's Generative Language API when a key is configured, and times out after 5 seconds. On failure it returns the description or title as a deterministic fallback. No per-request cost was measured.
- The helper is not currently called by a route, so the app does not show this model result to users.
- How I checked: read `src/services/eventService.js` and `.env.example`; searched all `src` files for `generateEventSummary`.

## 9. MCP

- The server defines `list_events`, `create_event`, and `signup_event`, and these tools call functions in `src/services/eventService.js`. It also retains the Exercise 1 lecture tools.
- MCP identity is currently a hard-coded member account; `MCP_TOKEN` is listed in `.env.example` but is not consumed by `mcp-server/server.js`. The tools do not enforce the caller's actual identity or organizer role.
- How I checked: read `mcp-server/server.js`, `.env.example`, and the service functions it calls; searched the repository for `MCP_TOKEN`.