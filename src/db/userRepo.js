const db = require('./db');

async function findByEmail(email) {
  const result = await db.query('SELECT * FROM users WHERE email = $1', [email]);
  return result.rows[0] || null;
}

async function findById(id) {
  const result = await db.query('SELECT id, email, role FROM users WHERE id = $1', [id]);
  return result.rows[0] || null;
}

async function createUser(email, passwordHash, role = 'member') {
  const result = await db.query(
    'INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3) RETURNING id, email, role',
    [email, passwordHash, role]
  );
  return result.rows[0];
}

async function getAllUsers() {
  const result = await db.query(
    'SELECT id, email, role, created_at FROM users ORDER BY email ASC'
  );
  return result.rows;
}

async function updateRole(userId, role) {
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE');
    const userResult = await client.query('SELECT role FROM users WHERE id = $1 FOR UPDATE', [userId]);
    if (userResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return { success: false, status: 404, error: 'User not found' };
    }

    if (userResult.rows[0].role === 'admin' && role !== 'admin') {
      const countResult = await client.query("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'");
      if (Number(countResult.rows[0].count) <= 1) {
        await client.query('ROLLBACK');
        return { success: false, status: 400, error: 'Cannot remove the last admin' };
      }
    }

    const result = await client.query(
      'UPDATE users SET role = $1 WHERE id = $2 RETURNING id, email, role, created_at',
      [role, userId]
    );
    await client.query('COMMIT');
    return { success: true, user: result.rows[0] };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function deleteUser(userId) {
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE');
    const userResult = await client.query('SELECT role FROM users WHERE id = $1 FOR UPDATE', [userId]);
    if (userResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return { success: false, status: 404, error: 'User not found' };
    }

    if (userResult.rows[0].role === 'admin') {
      const countResult = await client.query("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'");
      if (Number(countResult.rows[0].count) <= 1) {
        await client.query('ROLLBACK');
        return { success: false, status: 400, error: 'Cannot remove the last admin' };
      }
    }

    await client.query('DELETE FROM users WHERE id = $1', [userId]);
    await client.query('COMMIT');
    return { success: true };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  findByEmail,
  findById,
  createUser,
  getAllUsers,
  updateRole,
  deleteUser
};
