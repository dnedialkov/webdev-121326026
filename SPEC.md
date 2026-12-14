# Club events

<!-- Exercise 2. Write the non-goals first. Every acceptance criterion must be checkable in under a minute.
     Keep these headings exactly as they are: the self-checks look for them by name.
     The full target is on the course site under Resources → The course project. -->

## Project option
Club events

## Goals
- A member signs in, sees upcoming events and signs up for one that has free places.
- An organizer creates an event with a limit on places and sees who signed up for it.

## Non-goals
- No payments: every event is free.
- No outbound notifications for events (email/push); members check the site directly.
- No mobile app: one web UI that also works on a phone screen.

## Constraints
- Node with Express, PostgreSQL, plain HTML and JavaScript in the UI.
- Passwords are stored only as a hash, never as readable text.

## The model feature
- Model: gemini-3.5-flash-lite
- Input: Event title and raw description provided by organizer
- Output: An AI-generated summary with application-defined tags
- When it fails: Displays an "AI service temporarily unavailable" message and loads a deterministic text fallback.

## Auth
- Local: Email and bcrypt-hashed password
- Public registration always creates a `member`; roles cannot be selected during registration.
- Roles: `member`, `organizer`, and `admin`. The first admin is promoted manually in the database.
- Admins can create, edit, and delete any event, and can manage user roles and delete users.
- Deleting a user removes their registrations but preserves their events and other users' registrations; preserved events have no organizer.
- Admins cannot delete their own account, demote themselves, or remove the last admin.
- Provider: Google OAuth (`google`)
- Linking: Google OAuth requires a verified email. If that email matches an existing account, the user signs into that account; otherwise, a member account is created. No separate OTP step is used.

## MCP tools
| Tool | What it does | Who may call it |
| --- | --- | --- |
| `list_events` | Use this tool when the user asks to see upcoming club events and their free places. | Member, Organizer, or Admin |
| `create_event` | Use this tool when an organizer requests to publish a new club event with a capacity limit. | Organizer or Admin |
| `signup_event` | Use this tool when a member wants to register for an available club event. | Member |

Signup authorization gap: the UI shows signup controls to members, but the HTTP and MCP handlers currently rely on account identity and the shared signup service lacks the member-only role check listed above. Capacity and duplicate registrations are checked in the repository transaction.

## UI
- Stack: Node.js, Express, PostgreSQL, Vanilla CSS, and server-rendered HTML/JavaScript.
- Screens:
  1. Login / Register screen
  2. Upcoming Events list screen
  3. Event details and member registration actions, shown in the events list
  4. Organizer event management actions, shown in the events list and event forms
  5. Admin user management, available to admins from the events list

## Architecture
A request for signing up for an event (`POST /events/:id/signup`) flows through the layers as follows:

| Screen | Where it renders | Why | While data travels |
| --- | --- | --- | --- |
| Login (`/login`) | Server | The route returns a small HTML form and can include a server-generated error message. | There is no app loading state; on navigation or form submission, the browser waits for the server response. |
| Register (`/register`) | Server | The route returns the registration form; account creation and the resulting redirect happen on the server. | There is no app loading state; after submit, the browser waits for the response and redirect. |
| Upcoming events, event details and member registration (`/events`) | Server | The route waits for both the event list and the signed-in user's registrations, then renders the event cards and the correct actions from current database state. | No page content or loading indicator is rendered by this route until those reads finish; the browser waits for the HTML response. An empty list displays role-specific guidance. |
| Organizer event management (`/events`, `/events/new`) | Server | Owner-specific actions are included in the server-rendered event list, and the create form is returned as HTML without a client data request. | The list waits for its database reads before rendering. The create form has no initial data request or loading state; submitting it navigates and waits for the server response. |
| Edit event (`/events/:id/edit`) | Server-delivered shell, then browser | The browser fetches the event after the page arrives, so it can keep a real loading state visible while fetching and switch to the populated form without first waiting for the event data. | “Loading event details...” is shown while `GET /api/events/:id` is pending; success shows the form and a failed request shows an error. The empty-state markup exists, but a missing event currently returns 404 and is handled as an error instead. |

Event details and organizer management are not separate pages in this implementation: event details and member actions are part of `/events`, and organizer actions appear there or on the create/edit forms. The edit screen fetches the event after its HTML arrives. Both event forms request a summary when the organizer selects Generate AI summary. The observed Network HAR covers login, the events page, and signup/cancel form submissions; it does not demonstrate all four UI states or the edit screen's loading request.

**Forward Request Path:**
1. **Route Handler:** `src/routes/events.js` (receives the HTTP POST request, validates session authentication, and invokes `eventService.signupForEvent`).
2. **Service Layer:** `src/services/eventService.js` (executes business rules, capacity checks, and eligibility checks).
3. **Data Access (Repository):** `src/db/eventRepo.js` (executes SQL queries against the database).
4. **Database:** PostgreSQL database (`events` and `registrations` tables).

**Backward Response / Client Rendering Path:**
1. **Server Rendered HTML View:** `src/views/events.html` (receives updated event data and renders success/error message banners and action buttons).
2. **Browser State & DOM:** Browser form submit state and document reload showing updated free places count and cancellation button.
3. **Client REST / Form Action:** Form submission triggering the POST request to `/events/:id/signup`.

**Layering Discrepancy:**
`src/routes/events.js` directly performs HTML template string reading via `fs.readFileSync(eventsHtmlPath, 'utf8')` and string replacement rather than utilizing a separate view rendering engine. This was left as-is for simplicity in a lightweight server-rendered Vanilla JS application without adding external template dependency overhead.

## Acceptance criteria
<!-- Every criterion carries an id. A test proves it by naming that id in its title, for example
     test('AC-3 a booking that overlaps another is refused with 409', ...).
     Say who acts, what they see, and what must be true in the database. -->
- [AC-1] A member who signs up for an event with no free places sees "This event is full", and no new row appears in `registrations`.
- [AC-2] An organizer who creates an event with valid title, date and capacity sees the new event listed on the events page and stored in the database.
- [AC-3] A member who clicks "Cancel registration" on an event they registered for sees a success message and the registration row is deleted from `registrations`.
- [AC-4] A user who enters incorrect credentials on the login page sees "Invalid email or password" and remains on the login page.
- [AC-5] An organizer who attempts to edit an event they do not own sees a "Forbidden" error and no changes occur in the database.
- [AC-6] A visitor who registers with an email already present in the database sees "Email already registered" and no new user row is created.
- [AC-7] An organizer who deletes an event sees it removed from the events list and its associated registrations deleted from the database.
- [AC-8] A member who views a fully booked event sees a disabled signup button with the text "Event Full".

### Slice 1: sign-in and the upcoming events list
- [AC-9] A visitor who opens `/events` without signing in lands on `/login` instead.
- [AC-10] After signing in with a seeded account, `/events` shows the three seeded events, each with its title, date and number of free places.
- [AC-11] Deleting one event row in the database and reloading `/events` reduces the displayed event count by one.

### Slice 2: organizer updates an event
- [AC-12] An organizer who attempts to update an event capacity to a number lower than its current registrations is refused with `400`, and neither the capacity nor the registrations in the database are changed.
- [AC-13] An organizer who attempts to set an event date to a past date sees an error message stating the date has already passed, the request is refused with `400`, and the event date remains unchanged in the database.
- [AC-14] An organizer who attempts to edit an event they do not own is refused with `403` and no changes occur in the database.
- [AC-15] A visitor who signs in with Google using a verified email is redirected to `/events` with an authenticated session; an existing matching account keeps its role, and a new account is created as a member.
- [AC-16] A visitor who submits a role in the registration request still receives a `member` account; the form does not offer a role selector.
- [AC-17] An admin can edit and delete events owned by other organizers, while a non-admin organizer remains limited to their own events.
- [AC-18] An admin can change another user's role to `member`, `organizer`, or `admin`; non-admins cannot access user management.
- [AC-19] An admin who deletes a user removes that user's registrations while preserving the user's events and other users' registrations.
- [AC-20] An admin cannot delete their own account, demote themselves, or delete/demote the last admin.

## Initial admin setup
Apply `src/db/003_admin_roles.sql` to an existing database, then promote a trusted existing account:

```sql
UPDATE users SET role = 'admin' WHERE email = 'your-account@example.com';
```

Confirm exactly one intended account was updated. For a fresh database, `src/db/schema.sql` already includes the role constraint and event-preserving deletion behavior.

## Traceability
<!-- Filled in from Exercise 3 onward: each AC id, and the test that names it. -->
| Criterion | Test |
| --- | --- |
| AC-1 | `signup transaction handles missing, duplicate, full, successful, and failed transactions` (repository test covers the full-event case but its title lacks the AC-1 label) |
| AC-2 | `AC-2 creating an event validates required fields, date and capacity and forwards valid values` |
| AC-3 | `AC-3 cancelling a registration reports when absent and deletes it when present` |
| AC-4 | `AC-4 authentication rejects missing credentials and unknown users` |
| AC-5 | `AC-5 organizer who edits another organizer event receives Forbidden and no update occurs` |
| AC-6 | `AC-6 registration validates required fields and rejects duplicate email` |
| AC-7 | `AC-7 and AC-17 removing an event rejects unauthorized users and lets admins delete any event` |
| AC-8 | `AC-8 member sees disabled Event Full button for a fully booked event` |
| AC-9 | `AC-9 visitor opening events without a session is redirected to login` |
| AC-10 | `AC-10 signed-in seeded account sees three seeded events with free places` |
| AC-11 | `AC-11 deleting an event and reloading the list reduces the displayed event count` |
| AC-12 | `AC-12 API updating event capacity lower than registrations returns 400` |
| AC-13 | `AC-12, AC-13, AC-14, and AC-17 updating an event rejects invalid cases and lets admins edit any event` |
| AC-14 | `AC-14 API updating a non-owned event returns 403` |
| AC-15 | `AC-15 Google sign-in redirects to Google and creates an authenticated session after callback` |
| AC-16 | `AC-16 registration always creates a member and ignores a submitted role` |
| AC-17 | `AC-17 event pages enforce access and render member, organizer, admin, and empty event lists` |
| AC-18 | `AC-18 admin user page is protected and renders escaped accounts and actions` |
| AC-19 | `AC-19 deleting a user preserves their events and removes their own registrations` |
| AC-20 | `AC-20 user repository blocks removing the last admin and always releases the connection` |

## Spec vs result
<!-- After the agent builds the slice: which criteria passed, which it missed or reinterpreted, and what you changed in this spec because of it. -->
- Initial specification completed and structured for Slice 1.
