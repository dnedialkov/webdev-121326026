# Defence notes

<!-- Exercise 5 writes this, before the defence, while the project is fresh.
     These are your own answers, in your own words. The question bank is on the course
     site under Resources → The defence. The committee will not ask whether an agent
     wrote the code; everyone in the room knows it did, and the course required it.
     It will ask whether the system is yours. -->

## What it does
Club Events is a web application for a student club: members sign in, browse upcoming events,
register or cancel, while organizers create and edit events and admins manage events and user roles.
For the demo on Render, I will sign in as a member, show the free places, cancel and re-register,
then use an organizer or admin account to show event management and the AI summary preview.

## The three files I will open

1. `src/services/eventService.js`, because it is where ownership, past-date, and capacity rules are enforced.
2. `src/routes/events.js`, because it shows how HTTP requests enter the app and delegate to services while
   converting service results into redirects or HTTP status codes.
3. `src/db/eventRepo.js`, because it shows the PostgreSQL queries and the row-locking transaction used for
   signup capacity enforcement.

## Decisions I can defend

<!-- One paragraph each: what I chose, what I rejected, and what would change my mind.
     "The agent chose it" is not an answer. -->

- Stack: I chose Node.js, Express, PostgreSQL, and plain HTML/JavaScript because the course required it
  and they keep the request path understandable. I rejected a client framework because it would add
  dependencies and state machinery without a needed feature. I would reconsider a framework if the UI
  became highly interactive.
- Where the rules live: I put business decisions in service modules and SQL in repository modules.
  Routes handle HTTP and session checks. The service checks event ownership and manager roles,
  and the repository enforces signup capacity inside its PostgreSQL transaction. R4 illustrates
  the boundary: the service supplies the fallback, while the route decides the HTTP response.
- Authentication and authorization: I use express-session, bcrypt password hashes, Google OAuth, and
  role checks in services. Public registration always creates a member. I rejected letting the browser
  submit a role. Login, registration, and Google callback regenerate the session and issue a fresh CSRF token.
  I would change the auth design if sessions or secrets were exposed, or if a more
  scalable stateless system were required.
- The model, and why that one: I use Gemini `gemini-3.5-flash-lite` by default to suggest an event
  summary. The service sends the title and description and limits the request to five seconds.
  The application supplies the tags. A missing, empty, or failed result uses the description or
  title as a fallback. The form previews the suggestion and the organizer still controls what
  gets saved. I would revisit the model if latency or output quality became a problem.
- What the MCP server exposes, and what it deliberately does not: it exposes `list_events`,
  `create_event`, and `signup_event`, plus the course lecture tools. Every club-events tool calls
  `eventService`, not the database directly. It deliberately does not expose edit, delete, admin,
  registration cancellation, or direct SQL operations. The local MCP process uses `MCP_TOKEN`
  and `MCP_USER_EMAIL` from its environment and resolves the configured account in the database.
  There is one configured identity per stdio process.
- The database shape: users, events, and registrations are separate tables. Registrations enforce one
  registration per user/event with a unique constraint and cascade on event or user deletion; event
  ownership uses `ON DELETE SET NULL`. I rejected storing free-place counts, because the count should
  be derived from capacity minus registrations. I would denormalize only if repeated aggregate queries
  became a proven performance problem.

## How I know it works

- R2: a fake Gemini response with no usable text caused the regression test to fail in
  `4fe0fb7`. The same test passed in `c6c972f` and the full local run at that point passed 75 tests.
- R3: Chrome DevTools showed a 3.39:1 contrast ratio on the create form's date error. The two
  form tests cover the same colors. The change in `b4b039c` raises the ratio to 8.25:1, and I
  rechecked the local page in the browser after rebuilding the application container.
- R4: the test in `9933925` showed that an unexpected service error returned a fallback-shaped
  HTTP 500 response. In `10d765c`, normal service fallback still returns 200, and an unexpected
  failure returns 500 with a JSON error.
- `npm run coverage` configures 100% line, branch, and function coverage for services and
  80% overall line coverage. The definitive result for the final commit is the coverage job
  in GitHub Actions. `node checks/ex5.mjs` checks the review structure and commit markers.

## What is wrong with it

1. The signup controls are shown to members in the UI. The current signup handlers require an
   account, and the shared signup service lacks a member-only role check.
2. The Edit Event page has loading, populated and error states. Its empty state is not reached for
   a missing event, which the API reports as a 404. The evidence covers several screens.
3. The second AI review on the same baseline was not completed. Gemini stopped without findings,
   and the available Copilot report covers an earlier version of `main`.
4. Production model behavior and per-request cost still need verification on the final Render
   version. Tests use a fake model client.

## The thing in this repository I did not write and cannot explain

I did not write and cannot yet explain every detail of the Express and Node test setup, particularly
the timing behavior in route tests and the Node test runner's coverage implementation. I can explain
the application code and database behavior, but I will not claim that every framework-internal detail
is my own. I need to study these test and request-processing mechanisms before the defence.
