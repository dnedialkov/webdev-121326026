const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const db = require('./db');
const userRepo = require('./userRepo');

test('user repository finds users by email and id and handles missing email', async (t) => {
  const user = { id: 1, email: 'member@example.com', role: 'member' };
  const query = t.mock.method(db, 'query', async () => ({ rows: [user] }));

  assert.equal(await userRepo.findByEmail(user.email), user);
  assert.deepEqual(query.mock.calls[0].arguments, [
    'SELECT * FROM users WHERE email = $1',
    [user.email]
  ]);
  assert.equal(await userRepo.findById(user.id), user);
  query.mock.mockImplementation(async () => ({ rows: [] }));
  assert.equal(await userRepo.findByEmail('missing@example.com'), null);
});

test('user repository creates users with default and explicit roles', async (t) => {
  const user = { id: 2, email: 'new@example.com', role: 'member' };
  const query = t.mock.method(db, 'query', async () => ({ rows: [user] }));

  assert.equal(await userRepo.createUser(user.email, 'hash'), user);
  assert.deepEqual(query.mock.calls[0].arguments[1], [user.email, 'hash', 'member']);
  await userRepo.createUser('organizer@example.com', 'other-hash', 'organizer');
  assert.deepEqual(query.mock.calls[1].arguments[1], ['organizer@example.com', 'other-hash', 'organizer']);
});

test('AC-19 deleting a user preserves their events and removes their own registrations', () => {
  const migration = fs.readFileSync(path.join(__dirname, '003_admin_roles.sql'), 'utf8');
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');

  assert.match(migration, /FOREIGN KEY \(organizer_id\) REFERENCES users\(id\) ON DELETE SET NULL/);
  assert.match(schema, /organizer_id INTEGER REFERENCES users\(id\) ON DELETE SET NULL/);
  assert.match(schema, /user_id INTEGER REFERENCES users\(id\) ON DELETE CASCADE/);
});

test('user role changes serialize last-admin checks and commit valid updates', async (t) => {
  const calls = [];
  const client = {
    async query(sql, params) {
      calls.push([sql, params]);
      if (sql === 'SELECT role FROM users WHERE id = $1 FOR UPDATE') {
        return { rows: [{ role: 'admin' }] };
      }
      if (sql === "SELECT COUNT(*) AS count FROM users WHERE role = 'admin'") {
        return { rows: [{ count: '2' }] };
      }
      if (sql.startsWith('UPDATE users')) {
        return { rows: [{ id: 2, email: 'admin2@example.com', role: 'organizer' }] };
      }
      return { rows: [] };
    },
    release() {}
  };
  t.mock.method(db.pool, 'connect', async () => client);

  assert.deepEqual(await userRepo.updateRole(2, 'organizer'), {
    success: true,
    user: { id: 2, email: 'admin2@example.com', role: 'organizer' }
  });
  assert.ok(calls.some(([sql]) => sql === 'LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE'));
  assert.deepEqual(calls.at(-2), [
    'UPDATE users SET role = $1 WHERE id = $2 RETURNING id, email, role, created_at',
    ['organizer', 2]
  ]);
  assert.equal(calls.at(-1)[0], 'COMMIT');
});

test('AC-20 user repository blocks removing the last admin and always releases the connection', async (t) => {
  const calls = [];
  let released = false;
  const client = {
    async query(sql) {
      calls.push(sql);
      if (sql === 'SELECT role FROM users WHERE id = $1 FOR UPDATE') {
        return { rows: [{ role: 'admin' }] };
      }
      if (sql === "SELECT COUNT(*) AS count FROM users WHERE role = 'admin'") {
        return { rows: [{ count: '1' }] };
      }
      return { rows: [] };
    },
    release() {
      released = true;
    }
  };
  t.mock.method(db.pool, 'connect', async () => client);

  assert.deepEqual(await userRepo.deleteUser(2), {
    success: false,
    status: 400,
    error: 'Cannot remove the last admin'
  });
  assert.equal(calls.at(-1), 'ROLLBACK');
  assert.equal(released, true);
});
