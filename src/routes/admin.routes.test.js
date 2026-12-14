const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../server');
const authService = require('../services/authService');
const adminService = require('../services/adminService');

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
  const csrfToken = loginPage.headers.get('x-csrf-token');
  const response = await fetch(`${baseUrl}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: loginCookie },
    body: new URLSearchParams({ email: user.email, password: 'password', csrf_token: csrfToken }),
    redirect: 'manual'
  });
  assert.equal(response.status, 302);
  return response.headers.get('set-cookie').split(';')[0];
}

async function postForm(baseUrl, path, cookie, fields = {}) {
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

test('AC-18 admin user page is protected and renders escaped accounts and actions', async (t) => {
  const baseUrl = await startServer(t);
  const authenticate = t.mock.method(authService, 'authenticateUser', async () => ({ success: false }));
  const usersById = new Map();
  t.mock.method(authService, 'getCurrentUser', async (id) => usersById.get(id) || null);
  const listUsers = t.mock.method(adminService, 'listUsers', async () => ({
    success: true,
    users: [
      { id: 1, email: 'admin@example.com', role: 'admin' },
      { id: 2, email: '<member&>@example.com', role: 'member' }
    ]
  }));
  const memberCookie = await signIn(baseUrl, authenticate, {
    id: 3, email: 'member@example.com', role: 'member'
  }, usersById);
  const adminCookie = await signIn(baseUrl, authenticate, {
    id: 1, email: 'admin@example.com', role: 'admin'
  }, usersById);

  assert.equal((await fetch(`${baseUrl}/admin/users`, { headers: { Cookie: memberCookie } })).status, 403);
  const response = await fetch(`${baseUrl}/admin/users`, { headers: { Cookie: adminCookie } });
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /Manage Users/);
  assert.match(html, /Current account \(protected\)/);
  assert.match(html, /&lt;member&amp;&gt;@example\.com/);
  assert.match(html, /Save role/);
  assert.match(html, /Delete user/);
  assert.equal(listUsers.mock.callCount(), 1);
});

test('AC-18 admin can change roles and delete users with service errors surfaced', async (t) => {
  const baseUrl = await startServer(t);
  const authenticate = t.mock.method(authService, 'authenticateUser', async () => ({ success: false }));
  const usersById = new Map();
  t.mock.method(authService, 'getCurrentUser', async (id) => usersById.get(id) || null);
  const changeRole = t.mock.method(adminService, 'changeUserRole', async () => ({ success: true }));
  const deleteUser = t.mock.method(adminService, 'deleteUser', async () => ({ success: true }));
  const cookie = await signIn(baseUrl, authenticate, {
    id: 1, email: 'admin@example.com', role: 'admin'
  }, usersById);

  const roleResponse = await postForm(baseUrl, '/admin/users/2/role', cookie, { role: 'organizer' });
  assert.equal(roleResponse.headers.get('location'), '/admin/users?success=User%20role%20updated');
  assert.deepEqual(changeRole.mock.calls[0].arguments, [
    { id: 1, email: 'admin@example.com', role: 'admin' },
    '2',
    'organizer'
  ]);
  const deleteResponse = await postForm(baseUrl, '/admin/users/2/delete', cookie);
  assert.equal(deleteResponse.headers.get('location'), '/admin/users?success=User%20deleted');
  assert.deepEqual(deleteUser.mock.calls[0].arguments, [
    { id: 1, email: 'admin@example.com', role: 'admin' },
    '2'
  ]);

  changeRole.mock.mockImplementation(async () => ({
    success: false, status: 400, error: 'Cannot remove the last admin'
  }));
  assert.equal((await postForm(baseUrl, '/admin/users/2/role', cookie, { role: 'member' })).status, 400);
  deleteUser.mock.mockImplementation(async () => { throw new Error('database unavailable'); });
  t.mock.method(console, 'error', () => {});
  assert.equal((await postForm(baseUrl, '/admin/users/2/delete', cookie)).status, 500);
});

test('changed or deleted accounts lose admin access on their next request', async (t) => {
  const baseUrl = await startServer(t);
  const authenticate = t.mock.method(authService, 'authenticateUser', async () => ({ success: false }));
  const usersById = new Map();
  t.mock.method(authService, 'getCurrentUser', async (id) => usersById.get(id) || null);
  t.mock.method(adminService, 'listUsers', async () => ({ success: true, users: [] }));
  const admin = { id: 1, email: 'admin@example.com', role: 'admin' };
  const cookie = await signIn(baseUrl, authenticate, admin, usersById);

  assert.equal((await fetch(`${baseUrl}/admin/users`, { headers: { Cookie: cookie } })).status, 200);
  usersById.set(admin.id, { ...admin, role: 'organizer' });
  assert.equal((await fetch(`${baseUrl}/admin/users`, { headers: { Cookie: cookie } })).status, 403);
  usersById.delete(admin.id);
  assert.equal((await fetch(`${baseUrl}/admin/users`, { headers: { Cookie: cookie } })).status, 401);
});
