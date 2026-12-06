const test = require('node:test');
const assert = require('node:assert/strict');
const adminService = require('./adminService');
const userRepo = require('../db/userRepo');

test('AC-18 listing users is admin-only and returns repository results', async (t) => {
  const users = [{ id: 2, email: 'member@example.com', role: 'member' }];
  const getAllUsers = t.mock.method(userRepo, 'getAllUsers', async () => users);

  assert.deepEqual(await adminService.listUsers(null), {
    success: false,
    status: 403,
    error: 'Forbidden'
  });
  assert.deepEqual(await adminService.listUsers({ role: 'member' }), {
    success: false,
    status: 403,
    error: 'Forbidden'
  });
  assert.deepEqual(await adminService.listUsers({ role: 'admin' }), {
    success: true,
    users
  });
  assert.equal(getAllUsers.mock.callCount(), 1);
});

test('AC-18 changing roles validates the admin, user id, role, and self-demotion', async (t) => {
  const updateRole = t.mock.method(userRepo, 'updateRole', async (id, role) => ({
    success: true,
    user: { id, role }
  }));
  const admin = { id: 1, role: 'admin' };

  assert.deepEqual(await adminService.changeUserRole({ id: 2, role: 'member' }, 3, 'organizer'), {
    success: false,
    status: 403,
    error: 'Forbidden'
  });
  assert.deepEqual(await adminService.changeUserRole(admin, 'not-an-id', 'member'), {
    success: false,
    status: 400,
    error: 'Invalid user id'
  });
  assert.deepEqual(await adminService.changeUserRole(admin, 3, 'owner'), {
    success: false,
    status: 400,
    error: 'Invalid role'
  });
  assert.deepEqual(await adminService.changeUserRole(admin, 1, 'member'), {
    success: false,
    status: 400,
    error: 'You cannot change your own admin role'
  });
  assert.deepEqual(await adminService.changeUserRole(admin, 1, 'admin'), {
    success: true,
    user: { id: 1, role: 'admin' }
  });
  assert.deepEqual(await adminService.changeUserRole(admin, '2', 'organizer'), {
    success: true,
    user: { id: 2, role: 'organizer' }
  });
  assert.deepEqual(updateRole.mock.calls.map((call) => call.arguments), [
    [1, 'admin'],
    [2, 'organizer']
  ]);
});

test('AC-20 deleting users rejects non-admins, invalid ids, and self-deletion', async (t) => {
  const deleteUser = t.mock.method(userRepo, 'deleteUser', async (id) => ({
    success: true,
    id
  }));
  const admin = { id: 1, role: 'admin' };

  assert.deepEqual(await adminService.deleteUser({ id: 2, role: 'organizer' }, 3), {
    success: false,
    status: 403,
    error: 'Forbidden'
  });
  assert.deepEqual(await adminService.deleteUser(admin, 0), {
    success: false,
    status: 400,
    error: 'Invalid user id'
  });
  assert.deepEqual(await adminService.deleteUser(admin, 1), {
    success: false,
    status: 400,
    error: 'You cannot delete your own account'
  });
  assert.deepEqual(await adminService.deleteUser(admin, '4'), { success: true, id: 4 });
  assert.deepEqual(deleteUser.mock.calls[0].arguments, [4]);
});
