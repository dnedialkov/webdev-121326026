const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../server');
const authService = require('../services/authService');
const eventService = require('../services/eventService');

async function startServer(t) {
  const server = app.listen(0);
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://localhost:${server.address().port}`;
}

async function signIn(baseUrl, authenticate, user, usersById) {
  usersById.set(user.id, user);
  authenticate.mock.mockImplementation(async () => ({ success: true, user }));
  const loginPage = await fetch(`${baseUrl}/login`);
  const loginCookie = loginPage.headers.get('set-cookie').split(';')[0];
  const loginHtml = await loginPage.text();
  const csrfToken = loginPage.headers.get('x-csrf-token');
  const response = await fetch(`${baseUrl}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: loginCookie },
    body: new URLSearchParams({ email: user.email, password: 'password', csrf_token: csrfToken }),
    redirect: 'manual'
  });
  assert.equal(response.status, 302);
  assert.equal(response.status, 302);
  return response.headers.get('set-cookie').split(';')[0];
}

async function sendForm(baseUrl, path, cookie, fields) {
  const pagePath = '/login';
  const page = await fetch(`${baseUrl}${pagePath}`, {
    headers: cookie ? { Cookie: cookie } : {}
  });
  const pageCookie = cookie || page.headers.get('set-cookie')?.split(';')[0];
  const csrfToken = page.headers.get('x-csrf-token');
  return fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      ...(pageCookie ? { Cookie: pageCookie } : {})
    },
    body: new URLSearchParams({ ...fields, csrf_token: csrfToken }),
    redirect: 'manual'
  });
}

test('AC-5 organizer who edits another organizer event receives Forbidden and no update occurs', async (t) => {
  const baseUrl = await startServer(t);
  const authenticate = t.mock.method(authService, 'authenticateUser', async () => ({ success: false }));
  const usersById = new Map();
  t.mock.method(authService, 'getCurrentUser', async (id) => usersById.get(id) || null);
  const update = t.mock.method(eventService, 'updateExistingEvent', async () => ({
    success: false,
    status: 403,
    error: 'Forbidden'
  }));
  const organizer = { id: 9, email: 'organizer@example.com', role: 'organizer' };
  const cookie = await signIn(baseUrl, authenticate, organizer, usersById);

  const response = await sendForm(baseUrl, '/events/1', cookie, {
    title: 'Changed',
    description: 'No owner',
    date: '2030-01-01',
    capacity: '10'
  });

  assert.equal(response.status, 403);
  assert.equal(await response.text(), 'Forbidden');
  assert.equal(update.mock.callCount(), 1);
  assert.equal(update.mock.calls[0].arguments[1], '1');
});

test('AC-8 member sees disabled Event Full button for a fully booked event', async (t) => {
  const baseUrl = await startServer(t);
  const authenticate = t.mock.method(authService, 'authenticateUser', async () => ({ success: false }));
  const usersById = new Map();
  t.mock.method(authService, 'getCurrentUser', async (id) => usersById.get(id) || null);
  t.mock.method(eventService, 'listUpcomingEvents', async () => [
    { id: 1, title: 'Full event', description: '', date: '2030-01-01', capacity: 1, free_places: 0, organizer_id: 9 }
  ]);
  t.mock.method(eventService, 'getUserRegistrations', async () => new Set());
  const cookie = await signIn(baseUrl, authenticate, {
    id: 7,
    email: 'member@example.com',
    role: 'member'
  }, usersById);

  const page = await fetch(`${baseUrl}/events`, { headers: { Cookie: cookie } });
  const html = await page.text();
  assert.match(html, /<button type="button" class="btn btn-disabled" disabled>Event Full<\/button>/);
  assert.doesNotMatch(html, />Sign Up</);
});

test('AC-9 visitor opening events without a session is redirected to login', async (t) => {
  const baseUrl = await startServer(t);
  const response = await fetch(`${baseUrl}/events`, { redirect: 'manual' });
  assert.equal(response.status, 302);
  assert.equal(response.headers.get('location'), '/login');
});

test('AC-10 signed-in seeded account sees three seeded events with free places', async (t) => {
  const baseUrl = await startServer(t);
  const authenticate = t.mock.method(authService, 'authenticateUser', async () => ({ success: false }));
  const usersById = new Map();
  t.mock.method(authService, 'getCurrentUser', async (id) => usersById.get(id) || null);
  t.mock.method(eventService, 'listUpcomingEvents', async () => [
    { id: 1, title: 'Coding Workshop 101', description: '', date: '2030-01-01', capacity: 20, free_places: 20, organizer_id: 9 },
    { id: 2, title: 'AI Meetup', description: '', date: '2030-01-02', capacity: 15, free_places: 15, organizer_id: 9 },
    { id: 3, title: 'Web Security Talk', description: '', date: '2030-01-03', capacity: 10, free_places: 10, organizer_id: 9 }
  ]);
  t.mock.method(eventService, 'getUserRegistrations', async () => new Set());
  const cookie = await signIn(baseUrl, authenticate, {
    id: 7,
    email: 'member@club.com',
    role: 'member'
  }, usersById);

  const html = await (await fetch(`${baseUrl}/events`, { headers: { Cookie: cookie } })).text();
  assert.match(html, /Coding Workshop 101/);
  assert.match(html, /AI Meetup/);
  assert.match(html, /Web Security Talk/);
  assert.equal((html.match(/Free Places:/g) || []).length, 3);
  assert.match(html, /<strong>20<\/strong> \/ 20/);
  assert.match(html, /<strong>15<\/strong> \/ 15/);
  assert.match(html, /<strong>10<\/strong> \/ 10/);
});

test('AC-11 deleting an event and reloading the list reduces the displayed event count', async (t) => {
  const baseUrl = await startServer(t);
  const authenticate = t.mock.method(authService, 'authenticateUser', async () => ({ success: false }));
  const usersById = new Map();
  t.mock.method(authService, 'getCurrentUser', async (id) => usersById.get(id) || null);
  let events = [
    { id: 1, title: 'First', description: '', date: '2030-01-01', capacity: 5, free_places: 5, organizer_id: 9 },
    { id: 2, title: 'Second', description: '', date: '2030-01-02', capacity: 5, free_places: 5, organizer_id: 9 },
    { id: 3, title: 'Third', description: '', date: '2030-01-03', capacity: 5, free_places: 5, organizer_id: 9 }
  ];
  t.mock.method(eventService, 'listUpcomingEvents', async () => events);
  t.mock.method(eventService, 'getUserRegistrations', async () => new Set());
  t.mock.method(eventService, 'removeEvent', async () => {
    events = events.filter((event) => event.id !== 1);
    return { success: true };
  });
  const cookie = await signIn(baseUrl, authenticate, {
    id: 9,
    email: 'organizer@example.com',
    role: 'organizer'
  }, usersById);

  const before = await (await fetch(`${baseUrl}/events`, { headers: { Cookie: cookie } })).text();
  assert.equal((before.match(/class="event-card"/g) || []).length, 3);

  await sendForm(baseUrl, '/events/1/delete', cookie, {});
  const after = await (await fetch(`${baseUrl}/events`, { headers: { Cookie: cookie } })).text();
  assert.equal((after.match(/class="event-card"/g) || []).length, 2);
  assert.doesNotMatch(after, /First/);
});

test('model summary endpoint requires an organizer and returns AI or fallback suggestions', async (t) => {
  const baseUrl = await startServer(t);
  const authenticate = t.mock.method(authService, 'authenticateUser', async () => ({ success: false }));
  const usersById = new Map();
  t.mock.method(authService, 'getCurrentUser', async (id) => usersById.get(id) || null);
  const generateSummary = t.mock.method(eventService, 'generateEventSummary', async () => ({
    summary: 'A polished workshop description',
    tags: ['ai', 'polished'],
    source: 'ai'
  }));

  const memberCookie = await signIn(baseUrl, authenticate, {
    id: 7,
    email: 'member@example.com',
    role: 'member'
  }, usersById);
  const organizerCookie = await signIn(baseUrl, authenticate, {
    id: 9,
    email: 'organizer@example.com',
    role: 'organizer'
  }, usersById);

  const forbidden = await sendForm(baseUrl, '/api/events/generate-summary', memberCookie, {
    title: 'Workshop',
    description: 'Details'
  });
  assert.equal(forbidden.status, 403);

  const missingTitle = await sendForm(baseUrl, '/api/events/generate-summary', organizerCookie, {
    description: 'Details'
  });
  assert.equal(missingTitle.status, 400);

  const aiResponse = await sendForm(baseUrl, '/api/events/generate-summary', organizerCookie, {
    title: 'Workshop',
    description: 'Details'
  });
  assert.equal(aiResponse.status, 200);
  assert.deepEqual(await aiResponse.json(), {
    summary: 'A polished workshop description',
    tags: ['ai', 'polished'],
    source: 'ai',
    message: null
  });
  assert.deepEqual(generateSummary.mock.calls[0].arguments, ['Workshop', 'Details']);

  generateSummary.mock.mockImplementation(async () => ({
    summary: 'Details',
    tags: ['fallback', 'default', 'heuristic'],
    source: 'fallback'
  }));
  const fallbackResponse = await sendForm(baseUrl, '/api/events/generate-summary', organizerCookie, {
    title: 'Workshop',
    description: 'Details'
  });
  assert.equal(fallbackResponse.status, 200);
  assert.deepEqual(await fallbackResponse.json(), {
    summary: 'Details',
    tags: ['fallback', 'default', 'heuristic'],
    source: 'fallback',
    message: 'AI service temporarily unavailable'
  });
});

test('R4: an unexpected summary service error returns an error response', async (t) => {
  const baseUrl = await startServer(t);
  const authenticate = t.mock.method(authService, 'authenticateUser', async () => ({ success: false }));
  const usersById = new Map();
  t.mock.method(authService, 'getCurrentUser', async (id) => usersById.get(id) || null);
  t.mock.method(eventService, 'generateEventSummary', async () => {
    throw new Error('Unexpected summary service failure');
  });
  t.mock.method(console, 'error', () => {});

  const organizerCookie = await signIn(baseUrl, authenticate, {
    id: 9,
    email: 'organizer@example.com',
    role: 'organizer'
  }, usersById);
  const response = await sendForm(baseUrl, '/api/events/generate-summary', organizerCookie, {
    title: 'Workshop',
    description: 'Details'
  });

  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: 'AI service temporarily unavailable' });
});

test('AC-17 event pages enforce access and render member, organizer, admin, and empty event lists', async (t) => {
  const baseUrl = await startServer(t);
  const authenticate = t.mock.method(authService, 'authenticateUser', async () => ({ success: false }));
  const usersById = new Map();
  t.mock.method(authService, 'getCurrentUser', async (id) => usersById.get(id) || null);
  const listEvents = t.mock.method(eventService, 'listUpcomingEvents', async () => []);
  t.mock.method(eventService, 'getUserRegistrations', async () => new Set());

  assert.equal((await fetch(`${baseUrl}/events`, { redirect: 'manual' })).headers.get('location'), '/login');
  assert.equal((await fetch(`${baseUrl}/events/new`)).status, 403);
  assert.equal((await fetch(`${baseUrl}/events/1/edit`)).status, 403);

  const member = { id: 7, email: 'member<&>@example.com', role: 'member' };
  const memberCookie = await signIn(baseUrl, authenticate, member, usersById);
  assert.equal((await fetch(`${baseUrl}/events/new`, { headers: { Cookie: memberCookie } })).status, 403);
  assert.equal((await fetch(`${baseUrl}/events/1/edit`, { headers: { Cookie: memberCookie } })).status, 403);

  const events = [
    { id: 1, title: '<registered>', description: 'A & B', date: '2030-01-01', capacity: 2, free_places: 1, organizer_id: 9 },
    { id: 2, title: 'Full', description: '', date: '2030-01-02', capacity: 1, free_places: 0, organizer_id: 8 },
    { id: 3, title: 'Open', description: 'Open event', date: '2030-01-03', capacity: 3, free_places: '2', organizer_id: 8 }
  ];
  listEvents.mock.mockImplementation(async () => events);
  const getRegistrations = eventService.getUserRegistrations;
  getRegistrations.mock.mockImplementation(async () => new Set([1]));
  const memberPage = await fetch(
    `${baseUrl}/events?error=${encodeURIComponent('<bad>')}&success=${encodeURIComponent('Saved & done')}`,
    { headers: { Cookie: memberCookie } }
  );
  const memberHtml = await memberPage.text();
  assert.match(memberHtml, /<title>Upcoming Events - Club Events<\/title>/);
  assert.doesNotMatch(memberHtml, /Rollback Check/);
  assert.match(memberHtml, /href="\/theme\.css"/);
  assert.match(memberHtml, /src="\/theme\.js"/);
  assert.match(memberHtml, /&lt;registered&gt;/);
  assert.match(memberHtml, /A &amp; B/);
  assert.match(memberHtml, /Cancel registration/);
  assert.match(memberHtml, /Event Full/);
  assert.match(memberHtml, /Sign Up/);
  assert.match(memberHtml, /&lt;bad&gt;/);
  assert.match(memberHtml, /Saved &amp; done/);
  assert.match(memberHtml, /member&lt;&amp;&gt;@example\.com/);

  const organizer = { id: 9, email: 'organizer@example.com', role: 'organizer' };
  const organizerCookie = await signIn(baseUrl, authenticate, organizer, usersById);
  const organizerPage = await fetch(`${baseUrl}/events`, { headers: { Cookie: organizerCookie } });
  const organizerHtml = await organizerPage.text();
  assert.match(organizerHtml, /Create New Event/);
  assert.match(organizerHtml, /Edit Event/);
  assert.doesNotMatch(organizerHtml, /Sign Up/);
  assert.equal((await fetch(`${baseUrl}/events/new?error=Bad`, { headers: { Cookie: organizerCookie } })).status, 200);
  assert.equal((await fetch(`${baseUrl}/events/1/edit`, { headers: { Cookie: organizerCookie } })).status, 200);

  const adminCookie = await signIn(baseUrl, authenticate, {
    id: 1, email: 'admin@example.com', role: 'admin'
  }, usersById);
  const adminPage = await fetch(`${baseUrl}/events`, { headers: { Cookie: adminCookie } });
  const adminHtml = await adminPage.text();
  assert.match(adminHtml, /Manage Users/);
  assert.equal((adminHtml.match(/Delete Event/g) || []).length, events.length);
  assert.equal((await fetch(`${baseUrl}/events/new`, { headers: { Cookie: adminCookie } })).status, 200);
  assert.equal((await fetch(`${baseUrl}/events/1/edit`, { headers: { Cookie: adminCookie } })).status, 200);

  listEvents.mock.mockImplementation(async () => []);
  const memberEmptyPage = await fetch(`${baseUrl}/events`, { headers: { Cookie: memberCookie } });
  assert.match(await memberEmptyPage.text(), /No upcoming events yet\. Check back soon for new events\./);
  const organizerEmptyPage = await fetch(`${baseUrl}/events`, { headers: { Cookie: organizerCookie } });
  assert.match(await organizerEmptyPage.text(), /No upcoming events\. Use Create New Event to publish one\./);

  listEvents.mock.mockImplementation(async () => { throw new Error('list failed'); });
  t.mock.method(console, 'error', () => {});
  assert.equal((await fetch(`${baseUrl}/events`, { headers: { Cookie: memberCookie } })).status, 500);
});

test('event API reads and creation handle authorization and service results', async (t) => {
  const baseUrl = await startServer(t);
  const authenticate = t.mock.method(authService, 'authenticateUser', async () => ({ success: false }));
  const usersById = new Map();
  t.mock.method(authService, 'getCurrentUser', async (id) => usersById.get(id) || null);
  const getEvent = t.mock.method(eventService, 'getEventById', async () => null);
  const createEvent = t.mock.method(eventService, 'createNewEvent', async () => ({
    success: false,
    error: 'Invalid event'
  }));
  const memberCookie = await signIn(baseUrl, authenticate, {
    id: 7, email: 'member@example.com', role: 'member'
  }, usersById);
  const organizerCookie = await signIn(baseUrl, authenticate, {
    id: 9, email: 'organizer@example.com', role: 'organizer'
  }, usersById);

  assert.equal((await fetch(`${baseUrl}/api/events/1`)).status, 401);
  const missingEvent = await fetch(`${baseUrl}/api/events/1`, { headers: { Cookie: memberCookie } });
  assert.equal(missingEvent.status, 404);
  getEvent.mock.mockImplementation(async () => ({ id: 1 }));
  assert.deepEqual(await (await fetch(`${baseUrl}/api/events/1`, { headers: { Cookie: memberCookie } })).json(), { id: 1 });
  getEvent.mock.mockImplementation(async () => { throw new Error('read failed'); });
  t.mock.method(console, 'error', () => {});
  assert.equal((await fetch(`${baseUrl}/api/events/1`, { headers: { Cookie: memberCookie } })).status, 500);

  assert.equal((await sendForm(baseUrl, '/events', memberCookie, { title: 'T' })).status, 403);
  const fields = { title: 'New event', description: 'Description', date: '2030-01-01', capacity: '5' };
  const invalidCreate = await sendForm(baseUrl, '/events', organizerCookie, fields);
  assert.equal(invalidCreate.status, 302);
  assert.match(invalidCreate.headers.get('location'), /error=Invalid%20event/);
  createEvent.mock.mockImplementation(async () => ({ success: true, event: { id: 2 } }));
  const created = await sendForm(baseUrl, '/events', organizerCookie, fields);
  assert.match(created.headers.get('location'), /success=Event%20created%20successfully/);
  assert.equal(createEvent.mock.calls.at(-1).arguments[0], 9);
  createEvent.mock.mockImplementation(async () => { throw new Error('create failed'); });
  assert.equal((await sendForm(baseUrl, '/events', organizerCookie, fields)).status, 500);
});

test('event update, signup, cancellation, and deletion handle result branches', async (t) => {
  const baseUrl = await startServer(t);
  const authenticate = t.mock.method(authService, 'authenticateUser', async () => ({ success: false }));
  const usersById = new Map();
  t.mock.method(authService, 'getCurrentUser', async (id) => usersById.get(id) || null);
  const updateEvent = t.mock.method(eventService, 'updateExistingEvent', async () => ({
    success: false,
    status: 403,
    error: 'Forbidden'
  }));
  const signup = t.mock.method(eventService, 'signupForEvent', async () => ({ success: false, error: 'Full' }));
  const cancel = t.mock.method(eventService, 'cancelRegistration', async () => ({ success: false, error: 'Not registered' }));
  const remove = t.mock.method(eventService, 'removeEvent', async () => ({ success: false, status: 403, error: 'Forbidden' }));
  const cookie = await signIn(baseUrl, authenticate, {
    id: 7, email: 'organizer@example.com', role: 'organizer'
  }, usersById);
  t.mock.method(console, 'error', () => {});
  const fields = { title: 'Updated', description: 'Details', date: '2030-01-01', capacity: '4' };

  assert.equal((await sendForm(baseUrl, '/events/1', null, fields)).status, 401);
  assert.equal((await sendForm(baseUrl, '/events/1', cookie, fields)).status, 403);
  updateEvent.mock.mockImplementation(async () => ({ success: false, error: 'Invalid' }));
  assert.equal((await sendForm(baseUrl, '/events/1', cookie, fields)).status, 400);
  updateEvent.mock.mockImplementation(async () => ({ success: true }));
  assert.match((await sendForm(baseUrl, '/events/1', cookie, fields)).headers.get('location'), /Event%20updated%20successfully/);
  updateEvent.mock.mockImplementation(async () => { throw new Error('update failed'); });
  assert.equal((await sendForm(baseUrl, '/events/1', cookie, fields)).status, 500);

  assert.equal((await sendForm(baseUrl, '/events/1/signup', null, {})).headers.get('location'), '/login');
  assert.match((await sendForm(baseUrl, '/events/1/signup', cookie, {})).headers.get('location'), /error=Full/);
  signup.mock.mockImplementation(async () => ({ success: true }));
  assert.match((await sendForm(baseUrl, '/events/1/signup', cookie, {})).headers.get('location'), /Successfully%20signed%20up/);
  signup.mock.mockImplementation(async () => { throw new Error('signup failed'); });
  assert.equal((await sendForm(baseUrl, '/events/1/signup', cookie, {})).status, 500);

  assert.equal((await sendForm(baseUrl, '/events/1/cancel', null, {})).headers.get('location'), '/login');
  assert.match((await sendForm(baseUrl, '/events/1/cancel', cookie, {})).headers.get('location'), /error=Not%20registered/);
  cancel.mock.mockImplementation(async () => ({ success: true }));
  assert.match((await sendForm(baseUrl, '/events/1/cancel', cookie, {})).headers.get('location'), /Registration%20cancelled/);
  cancel.mock.mockImplementation(async () => { throw new Error('cancel failed'); });
  assert.equal((await sendForm(baseUrl, '/events/1/cancel', cookie, {})).status, 500);

  assert.equal((await sendForm(baseUrl, '/events/1/delete', null, {})).headers.get('location'), '/login');
  assert.equal((await sendForm(baseUrl, '/events/1/delete', cookie, {})).status, 403);
  remove.mock.mockImplementation(async () => ({ success: false, error: 'Failed' }));
  assert.equal((await sendForm(baseUrl, '/events/1/delete', cookie, {})).status, 500);
  remove.mock.mockImplementation(async () => ({ success: true }));
  assert.match((await sendForm(baseUrl, '/events/1/delete', cookie, {})).headers.get('location'), /Event%20deleted%20successfully/);
  remove.mock.mockImplementation(async () => { throw new Error('delete failed'); });
  assert.equal((await sendForm(baseUrl, '/events/1/delete', cookie, {})).status, 500);
});

test('AC-17 admins can create, edit, and delete events regardless of ownership', async (t) => {
  const baseUrl = await startServer(t);
  const authenticate = t.mock.method(authService, 'authenticateUser', async () => ({ success: false }));
  const usersById = new Map();
  t.mock.method(authService, 'getCurrentUser', async (id) => usersById.get(id) || null);
  const create = t.mock.method(eventService, 'createNewEvent', async () => ({ success: true }));
  const update = t.mock.method(eventService, 'updateExistingEvent', async () => ({ success: true }));
  const remove = t.mock.method(eventService, 'removeEvent', async () => ({ success: true }));
  const cookie = await signIn(baseUrl, authenticate, {
    id: 1, email: 'admin@example.com', role: 'admin'
  }, usersById);
  const fields = { title: 'Event', description: 'Details', date: '2030-01-01', capacity: '5' };

  assert.equal((await sendForm(baseUrl, '/events', cookie, fields)).status, 302);
  assert.equal(create.mock.calls[0].arguments.at(-1), 'admin');
  assert.equal((await sendForm(baseUrl, '/events/42', cookie, fields)).status, 302);
  assert.equal(update.mock.calls[0].arguments.at(-1), 'admin');
  assert.equal((await sendForm(baseUrl, '/events/42/delete', cookie, {})).status, 302);
  assert.deepEqual(remove.mock.calls[0].arguments, [1, '42', 'admin']);
});
