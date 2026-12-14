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

async function login(baseUrl, authenticate, user) {
  authenticate.mock.mockImplementation(async () => ({ success: true, user }));
  const loginPage = await fetch(`${baseUrl}/login`);
  const loginCookie = loginPage.headers.get('set-cookie').split(';')[0];
  const csrfToken = loginPage.headers.get('x-csrf-token');
  const response = await fetch(`${baseUrl}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: loginCookie },
    body: new URLSearchParams({ email: user.email, password: 'password123', csrf_token: csrfToken }),
    redirect: 'manual'
  });
  assert.equal(response.status, 302);
  assert.equal(response.status, 302);
  return response.headers.get('set-cookie').split(';')[0];
}

function mockCurrentUsers(t) {
  const usersById = new Map();
  t.mock.method(authService, 'getCurrentUser', async (id) => usersById.get(id) || null);
  return usersById;
}

async function postEventForm(baseUrl, path, cookie, fields) {
  const page = await fetch(`${baseUrl}/login`, {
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

test('AC-12 API updating event capacity lower than registrations returns 400', async (t) => {
  const baseUrl = await startServer(t);
  const authenticate = t.mock.method(authService, 'authenticateUser', async () => ({ success: false }));
  const usersById = mockCurrentUsers(t);
  const update = t.mock.method(eventService, 'updateExistingEvent', async () => ({
    success: false,
    status: 400,
    error: 'Capacity cannot be less than current registrations'
  }));
  const organizer = {
    id: 10,
    email: 'organizer@club.com',
    role: 'organizer'
  };
  usersById.set(organizer.id, organizer);
  const cookie = await login(baseUrl, authenticate, organizer);

  const response = await postEventForm(baseUrl, '/events/1', cookie, { title: 'Updated', capacity: '1' });

  assert.equal(response.status, 400);
  assert.deepEqual(update.mock.calls[0].arguments.slice(0, 2), [10, '1']);
});

test('AC-14 API updating a non-owned event returns 403', async (t) => {
  const baseUrl = await startServer(t);
  const authenticate = t.mock.method(authService, 'authenticateUser', async () => ({ success: false }));
  const usersById = mockCurrentUsers(t);
  const update = t.mock.method(eventService, 'updateExistingEvent', async () => ({
    success: false,
    status: 403,
    error: 'Forbidden'
  }));
  const organizer = {
    id: 10,
    email: 'organizer@club.com',
    role: 'organizer'
  };
  usersById.set(organizer.id, organizer);
  const cookie = await login(baseUrl, authenticate, organizer);

  const response = await postEventForm(baseUrl, '/events/1', cookie, { title: 'Updated', capacity: '10' });

  assert.equal(response.status, 403);
  assert.equal(update.mock.callCount(), 1);
});

test('API updating an event without a session returns 401', async (t) => {
  const baseUrl = await startServer(t);

  const response = await postEventForm(baseUrl, '/events/1', null, { title: 'Updated', capacity: '10' });

  assert.equal(response.status, 401);
});

test('AC-14 API updating an event as a non-owner returns 403', async (t) => {
  const baseUrl = await startServer(t);
  const authenticate = t.mock.method(authService, 'authenticateUser', async () => ({ success: false }));
  const usersById = mockCurrentUsers(t);
  const update = t.mock.method(eventService, 'updateExistingEvent', async () => ({
    success: false,
    status: 403,
    error: 'Forbidden'
  }));
  const member = {
    id: 11,
    email: 'member@club.com',
    role: 'member'
  };
  usersById.set(member.id, member);
  const cookie = await login(baseUrl, authenticate, member);

  const response = await postEventForm(baseUrl, '/events/1', cookie, { title: 'Updated', capacity: '10' });

  assert.equal(response.status, 403);
  assert.equal(update.mock.callCount(), 1);
});
