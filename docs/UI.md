# UI checklist

<!-- Exercise 4 hands this in. Tick an item only when you have checked it, and replace
     the "how I checked" line with what you actually did. An unticked box is not a
     failure: it is a gap you then write into READINESS.md. A ticked box you cannot
     demonstrate at the defence is worse than an unticked one. -->

"Modern" is not a style. It is a short list of things a user notices when they are
missing: the screen tells you what is happening, you can get through it with a keyboard,
the text is readable, and nothing jumps around while it loads.

## Layout and typography

- [ ] **One spacing scale and one type scale.** Sizes come from a small set of design tokens, not from numbers typed where they were needed.
  - how I checked: inspected the inline styles in the event and form views; they use literal sizes and no shared design tokens. I could not verify the rendered result in a browser.
- [x] **Responsive at 380, 768 and 1280 pixels wide.** No horizontal scrollbar, no text running under another element.
  - how I checked: inspected the events page at 380, 768 and 1280 px in Chrome responsive mode; the cards and controls remain in the viewport without horizontal overflow (see the three viewport captures below).
- [ ] **Nothing jumps while the page loads.** Images and cards reserve their space before their content arrives.
  - how I checked: inspected the event view and supplied HAR; neither provides a visual layout-shift measurement, so I could not verify this in a browser.

## The four states, on every screen

A screen that only handles "it worked" is a screen that lies to the user on the day it matters.

- [x] **Loading.** Something tells the user the app is working, within about 100 ms.
  - how I checked: throttled Chrome DevTools to 3G and captured the Edit Event screen while its event fetch was still pending; “Loading event details...” was visible.
- [ ] **Empty.** The screen says what this list is for and what to do next, instead of showing nothing.
  - how I checked: inspected `src/views/edit-event.html` and `src/routes/events.js`; the edit page has empty-state markup, but a missing event is handled as an error instead. I could not show the state in a browser.
- [x] **Error.** A sentence a person can read. Never a raw JSON body, never a stack trace, never just "Error".
  - how I checked: opened an edit URL for a nonexistent event; the page showed “Failed to load event data (Server returned 404)” rather than raw JSON or a stack trace.
- [ ] **Success.** The user can see that what they did took effect, without reloading the page to find out.
  - how I checked: the supplied events screenshots show a success message after sign-up/cancellation, but the form navigates back to `/events`; this does not meet the no-reload requirement.

## Keyboard and accessibility

- [x] **The main flow works with the keyboard alone.** Sign in, do the core action, sign out, without touching the mouse.
  - how I checked: I observed the sign-in, event action, and sign-out flow using only the keyboard.
- [x] **The focused element is visible.** A `:focus-visible` outline that is not switched off.
  - how I checked: used Tab in Chrome and captured the visible focus outline on event action buttons (see keyboard focus captures).
- [x] **Text contrast is at least 4.5:1.** Name the tool you measured with.
  - how I checked: calculated WCAG 2 contrast ratios in Node.js from the button CSS colors; all button states now pass (lowest: disabled gray at 4.69:1; enabled colors and hover colors: at least 5.14:1). The old Chrome DevTools capture below shows the pre-fix 3.97:1 value. Page-wide text contrast still needs a full audit.
- [x] **Every input has a label** a screen reader reads, not just placeholder text.
  - how I checked: fetched the live `/login` HTML with `curl`; the email and password inputs have matching `for`/`id` labels.
- [x] **The page has a correct `<title>` and `lang`.**
  - how I checked: fetched live `/login` HTML and confirmed `lang="en"` and title `Login - Club Events`; inspected matching markup in the events and edit-event views.
- [x] **Touch targets are at least 44 pixels.**
  - how I checked: verified the shared `theme.css` rule gives buttons, event action links, and the Google sign-in link a `min-height` of 44 CSS px, including dynamically rendered event actions. The old Chrome DevTools capture below shows the pre-fix 32 px height. Other text links still need to be checked.

## The model feature

- [ ] **It shows that it is thinking.** A model call is slow and a free service may have been asleep; a frozen button is the worst possible answer.
  - how I checked: searched for `generateEventSummary` call sites; the helper is not connected to an application route, so there is no user-facing model call to demonstrate.
- [ ] **It shows when it failed,** and the rest of the screen still works.
  - how I checked: inspected the model helper and its call sites; because no route invokes it, I could not trigger or observe a model failure in the UI.
- [ ] **The user can tell the model's suggestion from a fact.** It is labelled as a suggestion, not presented as data the app knows.
  - how I checked: searched the application routes and views for the model helper; it is not wired into the event flow, so no suggestion label is visible to verify.

## Decisions

- [x] **Dark mode, or a written decision not to have one.**
  - what I decided and why: added an opt-in dark theme with a persistent toggle. It is useful across login, registration, events, and event forms, and respects the browser preference on the first visit.

## Evidence

<!-- Screenshots of at least the four states of one screen, and of the model feature
     thinking and failing. A link to them is enough; they do not have to be in the repo. -->

The supplied captures show login, updated member events views (with the corrected “Upcoming Events” heading), responsive widths, edit loading/error, success, and dark/light themes:

![Login screen](ui/login.png)

![Events at 380 px](ui/events-380.png)

![Events at 768 px](ui/events-768.png)

![Events at 1280 px](ui/events-1280.png)

![Edit event loading on throttled 3G](ui/edit-loading-3g.png)

![Edit event 404 error](ui/edit-error-404.png)

![Edit event forbidden response](ui/edit-forbidden.png)

![Event list success message in light mode](ui/events-success-light.png)

![Event list success message in dark mode](ui/events-success-dark.png)

![Keyboard focus examples](ui/keyboard-focus-1.png)

![Keyboard focus on another event action](ui/keyboard-focus-2.png)

![Lighthouse audit](ui/lighthouse-audit.png)

![Pre-fix button contrast and dimensions measured in Chrome DevTools](ui/contrast-button-measurement.png)

The button capture predates the CSS fixes and must be replaced with a fresh browser measurement after deployment. The captures do not yet show an empty state or all four states on the same screen. The model feature is not wired into the UI, so thinking, failure, and labelled-suggestion captures are not available.
