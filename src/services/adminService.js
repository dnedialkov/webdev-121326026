const userRepo = require('../db/userRepo');

const validRoles = new Set(['member', 'organizer', 'admin']);

function isAdmin(actor) {
  return actor?.role === 'admin';
}

function parseUserId(userId) {
  const id = Number(userId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function listUsers(actor) {
  if (!isAdmin(actor)) {
    return { success: false, status: 403, error: 'Forbidden' };
  }
  const users = await userRepo.getAllUsers();
  return { success: true, users };
}

async function changeUserRole(actor, targetUserId, role) {
  if (!isAdmin(actor)) {
    return { success: false, status: 403, error: 'Forbidden' };
  }
  const id = parseUserId(targetUserId);
  if (id === null) {
    return { success: false, status: 400, error: 'Invalid user id' };
  }
  if (!validRoles.has(role)) {
    return { success: false, status: 400, error: 'Invalid role' };
  }
  if (id === Number(actor.id) && role !== 'admin') {
    return { success: false, status: 400, error: 'You cannot change your own admin role' };
  }
  return userRepo.updateRole(id, role);
}

async function deleteUser(actor, targetUserId) {
  if (!isAdmin(actor)) {
    return { success: false, status: 403, error: 'Forbidden' };
  }
  const id = parseUserId(targetUserId);
  if (id === null) {
    return { success: false, status: 400, error: 'Invalid user id' };
  }
  if (id === Number(actor.id)) {
    return { success: false, status: 400, error: 'You cannot delete your own account' };
  }
  return userRepo.deleteUser(id);
}

module.exports = {
  listUsers,
  changeUserRole,
  deleteUser
};
