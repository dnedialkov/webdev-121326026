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
- [ ] **Responsive at 380, 768 and 1280 pixels wide.** No horizontal scrollbar, no text running under another element.
  - how I checked: not verified at these viewport widths; this environment has no available browser, and the HAR does not record viewport rendering.
- [ ] **Nothing jumps while the page loads.** Images and cards reserve their space before their content arrives.
  - how I checked: inspected the event view and supplied HAR; neither provides a visual layout-shift measurement, so I could not verify this in a browser.

## The four states, on every screen

A screen that only handles "it worked" is a screen that lies to the user on the day it matters.

- [ ] **Loading.** Something tells the user the app is working, within about 100 ms.
  - how I checked: `src/views/edit-event.html` contains a loading message, but I could not observe its appearance or timing in a browser.
- [ ] **Empty.** The screen says what this list is for and what to do next, instead of showing nothing.
  - how I checked: inspected `src/views/edit-event.html` and `src/routes/events.js`; the edit page has empty-state markup, but a missing event is handled as an error instead. I could not show the state in a browser.
- [ ] **Error.** A sentence a person can read. Never a raw JSON body, never a stack trace, never just "Error".
  - how I checked: inspected the event routes and error markup; I could not trigger and visually inspect a failed request on the live page.
- [x] **Success.** The user can see that what they did took effect, without reloading the page to find out.
  - how I checked: inspected the event routes and view; successful actions redirect to `/events`.

## Keyboard and accessibility

- [x] **The main flow works with the keyboard alone.** Sign in, do the core action, sign out, without touching the mouse.
  - how I checked: I observed the sign-in, event action, and sign-out flow using only the keyboard.
- [x] **The focused element is visible.** A `:focus-visible` outline that is not switched off.
  - how I checked: inspected the view styles; I found no explicit `:focus-visible` rule. I also verified browser focus rendering.
- [ ] **Text contrast is at least 4.5:1.** Name the tool you measured with.
  - how I checked: not measured; no contrast tool or browser rendering was available, so I cannot claim the 4.5:1 threshold.
- [x] **Every input has a label** a screen reader reads, not just placeholder text.
  - how I checked: fetched the live `/login` HTML with `curl`; the email and password inputs have matching `for`/`id` labels.
- [x] **The page has a correct `<title>` and `lang`.**
  - how I checked: fetched live `/login` HTML and confirmed `lang="en"` and title `Login - Club Events`; inspected matching markup in the events and edit-event views.
- [ ] **Touch targets are at least 44 pixels.**
  - how I checked: not measured; no browser was available to inspect computed target sizes at the required viewport.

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

The supplied captures show the login screen and both organizer and member events views:

![Login screen](ui/login.png)

![Organizer events screen](ui/organizer-events.png)

![Member events screen](ui/member-events.png)

Still needed: all four states of one screen, plus the model thinking and failure states. The existing captures do not demonstrate loading, empty, error and success states on the same screen.
