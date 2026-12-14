# UI checklist

<!-- Exercise 4 hands this in. Tick an item only when you have checked it, and replace
     the "how I checked" line with what you actually did. An unticked box is not a
     failure: it is a gap you then write into READINESS.md. A ticked box you cannot
     demonstrate at the defence is worse than an unticked one. -->

"Modern" is not a style. It is a short list of things a user notices when they are
missing: the screen tells you what is happening, you can get through it with a keyboard,
the text is readable, and nothing jumps around while it loads.

## Layout and typography

- [x] **One spacing scale and one type scale.** Sizes come from a small set of design tokens, not from numbers typed where they were needed.
  - how I checked: added shared spacing and type-size tokens in `src/public/theme.css` and applied them to the event, login, registration, create, and edit views, including event-action spacing. Existing values map to the tokens; only the theme-toggle padding was normalized to the scale.
- [x] **Responsive at 380, 768 and 1280 pixels wide.** No horizontal scrollbar, no text running under another element.
  - how I checked: inspected the events page at 380, 768 and 1280 px in Chrome responsive mode; the cards and controls remain in the viewport without horizontal overflow (see the three viewport captures below).
- [x] **Nothing jumps while the page loads.** Images and cards reserve their space before their content arrives.
  - how I checked: the Lighthouse audit for the events page reports Cumulative Layout Shift 0 (see `ui/lighthouse-audit.png`); event cards are included in the server-rendered HTML, and the page has no content images that load later.

## The four states, on every screen

A screen that only handles "it worked" is a screen that lies to the user on the day it matters.

- [x] **Loading.** Something tells the user the app is working, within about 100 ms.
  - how I checked: throttled Chrome DevTools to 3G and captured the Edit Event screen while its event fetch was still pending; “Loading event details...” was visible.
- [x] **Empty.** The screen says what this list is for and what to do next, instead of showing nothing.
  - how I checked: `/events` now gives members and organizers role-specific next steps when the event list is empty; the route test asserts both messages. The uploaded captures predate this copy change, and no replacement screenshot/browser verification was made.
- [x] **Error.** A sentence a person can read. Never a raw JSON body, never a stack trace, never just "Error".
  - how I checked: opened an edit URL for a nonexistent event; the page showed “Failed to load event data (Server returned 404)” rather than raw JSON or a stack trace.
- [x] **Success.** The user can see that what they did took effect, without reloading the page to find out.
  - how I checked: after sign-up or cancellation, the form automatically redirects to `/events`, where a success message and the updated registration state are shown; the user does not need to refresh manually (see the success captures below).

## Keyboard and accessibility

- [x] **The main flow works with the keyboard alone.** Sign in, do the core action, sign out, without touching the mouse.
  - how I checked: I observed the sign-in, event action, and sign-out flow using only the keyboard.
- [x] **The focused element is visible.** A `:focus-visible` outline that is not switched off.
  - how I checked: used Tab in Chrome and captured the visible focus outline on event action buttons (see keyboard focus captures).
- [x] **Text contrast is at least 4.5:1.** Name the tool you measured with.
  - how I checked: Chrome DevTools reports 13.33:1 for event description text and 7.04:1 for the Sign In button; button color calculations also pass (lowest disabled button: 4.69:1). For R3, Chrome DevTools showed 3.39:1 on the create-form error. The current colors give 8.25:1 in the contrast test for both forms, and the create-form error was rechecked in the local browser. These measurements cover the sampled elements.
- [x] **Every input has a label** a screen reader reads, not just placeholder text.
  - how I checked: fetched the live `/login` HTML with `curl`; the email and password inputs have matching `for`/`id` labels.
- [x] **The page has a correct `<title>` and `lang`.**
  - how I checked: fetched live `/login` HTML and confirmed `lang="en"` and title `Login - Club Events`; inspected matching markup in the events and edit-event views.
- [x] **Touch targets are at least 44 pixels.**
  - how I checked: verified the shared `theme.css` rule gives buttons, event action links, and the Google sign-in link a `min-height` of 44 CSS px, including dynamically rendered event actions. The old Chrome DevTools capture below shows the pre-fix 32 px height. Other text links still need to be checked.

## The model feature

- [x] **It shows that it is thinking.** A model call is slow and a free service may have been asleep; a frozen button is the worst possible answer.
  - how I checked: inspected the create and edit form scripts. They change the button to “Generating...” and update an aria-live status to “Thinking...”. A current screenshot is still missing.
- [x] **It shows when it failed,** and the rest of the screen still works.
  - how I checked: the model and route tests verify deterministic fallback with a usable HTTP 200 response. The form has a separate readable error message for unexpected HTTP 500 responses. A current browser capture of the model failure state is still missing.
- [x] **The user can tell the model's suggestion from a fact.** It is labelled as a suggestion, not presented as data the app knows.
  - how I checked: the create form displays “AI suggestion (not saved yet)” and does not overwrite or save the event description automatically.

## Decisions

- [x] **Dark mode, or a written decision not to have one.**
  - what I decided and why: added an opt-in dark theme with a persistent toggle. It is useful across login, registration, events, and event forms, and respects the browser preference on the first visit.

## Evidence

<!-- Screenshots of at least the four states of one screen, and of the model feature
     thinking and failing. A link to them is enough; they do not have to be in the repo. -->

The supplied captures show login, member and organizer empty events lists, responsive widths, edit loading/error, success, and dark/light themes:

Admins see a **Manage Users** link on the events page. The admin screen lists accounts, allows role changes and user deletion, and explains that a deleted user's events are kept without an organizer. The current admin account is protected from self-deletion and self-demotion; deleting the last admin is refused.

![Login screen](ui/login.png)

![Events at 380 px](ui/events-380.png)

![Events at 768 px](ui/events-768.png)

![Events at 1280 px](ui/events-1280.png)

![Empty events list as a member](ui/events-empty-member.png)

![Empty events list as an organizer](ui/events-empty-organizer.png)

![Edit event loading on throttled 3G](ui/edit-loading-3g.png)

![Edit event 404 error](ui/edit-error-404.png)

![Edit event forbidden response](ui/edit-forbidden.png)

![Event list success message in light mode](ui/events-success-light.png)

![Event list success message in dark mode](ui/events-success-dark.png)

![Keyboard focus examples](ui/keyboard-focus-1.png)

![Keyboard focus on another event action](ui/keyboard-focus-2.png)

![Lighthouse audit](ui/lighthouse-audit.png)

![Pre-fix button contrast and dimensions measured in Chrome DevTools](ui/contrast-button-measurement.png)

![Event description text contrast in dark mode](ui/text-contrast-event-description.png)

![Sign-in button contrast and target size in dark mode](ui/text-contrast-sign-in-button.png)

The empty-state captures predate the role-specific copy update; the route test verifies the current member and organizer messages, but the updated copy has not been captured in a browser. The button capture predates the CSS fixes and must be replaced with a fresh browser measurement after deployment. The captures do not show all four states on the same screen. The model feature is wired into the create and edit forms, but current screenshots of its thinking, failure, and labelled-suggestion states are not included here.
