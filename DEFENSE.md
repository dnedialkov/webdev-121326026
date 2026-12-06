# Defence notes

<!-- Exercise 5 writes this, before the defence, while the project is fresh.
     These are your own answers, in your own words. The question bank is on the course
     site under Resources → The defence. The committee will not ask whether an agent
     wrote the code; everyone in the room knows it did, and the course required it.
     It will ask whether the system is yours. -->

## What it does
Club Events is a web application for a student club: members sign in, browse upcoming events,
register or cancel, while organizers create and edit events and admins manage events and user roles.
For the demo, I will sign in as a member, show the event list and registration capacity, cancel and
re-register, then sign in as an organizer or admin and demonstrate create/edit/delete authorization.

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
  This keeps routes as transport and validation code rather than as a second place for authorization.
  I rejected putting rules directly in routes or repositories. I would revise this boundary if a rule
  naturally belonged to database invariants and could be enforced more reliably there.
- Authentication and authorization: I use express-session, bcrypt password hashes, Google OAuth, and
  role checks in services. Public registration always creates a member. I rejected letting the browser
  submit a role. Login, registration, and Google callback regenerate the session and issue a fresh CSRF token.
  I would change the auth design if sessions or secrets were exposed, or if a more
  scalable stateless system were required.
- The model, and why that one: I use Gemini `gemini-3.5-flash-lite` for an event summary and tags
  because it is the model specified for the project. Calls have a 5-second timeout and a deterministic
  fallback. I rejected saving model output automatically. I would replace the provider or model if
  latency, availability, cost, or output quality became unacceptable.
- What the MCP server exposes, and what it deliberately does not: it exposes `list_events`,
  `create_event`, and `signup_event`, plus the course lecture tools. Every club-events tool calls
  `eventService`, not the database directly. It deliberately does not expose edit, delete, admin,
  registration cancellation, or direct SQL operations. MCP calls require `MCP_TOKEN` and map
  `MCP_USER_EMAIL` to the database account, so service authorization receives the real account id and role.
- The database shape: users, events, and registrations are separate tables. Registrations enforce one
  registration per user/event with a unique constraint and cascade on event or user deletion; event
  ownership uses `ON DELETE SET NULL`. I rejected storing free-place counts, because the count should
  be derived from capacity minus registrations. I would denormalize only if repeated aggregate queries
  became a proven performance problem.

## How I know it works

The full test suite passes: 64 tests, 64 passed, 0 failed. The targeted evidence includes
`AC-16` for ignoring submitted roles, `AC-18` for admin role management, `AC-19` and `AC-20` for
safe user deletion rules, `AC-15` for Google sign-in, and `AC-12`/`AC-13`/`AC-14`/`AC-17` for event
updates and authorization. Service coverage is 100% for lines, branches, and functions; the overall
coverage gate is at least 80% overall in the configured command. Coverage proves execution paths,
not that the database, provider, or deployment is always available.

I checked the deployed health endpoint and live login/events behavior, plus signup/cancel redirects
and a 404 edit-state capture. The Exercise 5 self-check currently fails because `REVIEW.md` is missing,
traceability entries for AC-5, AC-8, AC-9, AC-10, and AC-11 are missing, and the commit-history checks
for test-first fixes are not satisfied.

## What is wrong with it

1. MCP authentication needs to be exercised in the deployed environment: the local implementation
   requires `MCP_TOKEN` and `MCP_USER_EMAIL`, but production configuration and account mapping should be verified.
2. The UI evidence is incomplete: loading/error/edit behavior is captured, but the four-state checklist
   is not demonstrated on one screen and some model/UI states need fresh screenshots.
3. Traceability and review evidence are incomplete: missing `REVIEW.md`, some SPEC test-name entries,
   and the Exercise 5 commit-history requirements remain.
4. The model feature depends on an external API; I use a timeout and fallback, but provider costs and
   real production output quality are not measured.

## The thing in this repository I did not write and cannot explain

I did not write and cannot yet explain every detail of the Express and Node test setup, particularly
the timing behavior in route tests and the Node test runner's coverage implementation. I can explain
the application code and database behavior, but I will not claim that every framework-internal detail
is my own. I need to study these test and request-processing mechanisms before the defence.
