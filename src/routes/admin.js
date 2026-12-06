const express = require('express');
const fs = require('fs');
const path = require('path');
const adminService = require('../services/adminService');
const authService = require('../services/authService');

const router = express.Router();
const usersHtmlPath = path.join(__dirname, '../views/admin-users.html');

router.use('/admin', async (req, res, next) => {
  if (!req.session?.user) {
    return next();
  }
  try {
    const user = await authService.getCurrentUser(req.session.user.id);
    if (!user) {
      delete req.session.user;
      return res.status(401).send('Unauthorized');
    }
    req.session.user = user;
    next();
  } catch (error) {
    next(error);
  }
});

router.get('/admin/users', async (req, res) => {
  if (!req.session?.user || req.session.user.role !== 'admin') {
    return res.status(403).send('Forbidden');
  }
  try {
    const result = await adminService.listUsers(req.session.user);
    if (!result.success) {
      return res.status(result.status).send(result.error);
    }
    let html = fs.readFileSync(usersHtmlPath, 'utf8');
    html = html.replace('{{csrf_token}}', escapeHtml(req.csrfToken));
    const rows = result.users.map((user) => {
      const ownAccount = user.id === req.session.user.id;
      const options = ['member', 'organizer', 'admin'].map((role) =>
        `<option value="${role}"${user.role === role ? ' selected' : ''}>${role}</option>`
      ).join('');
      const actions = ownAccount
        ? '<span>Current account (protected)</span>'
        : `
          <form action="/admin/users/${user.id}/role" method="POST" class="inline-form">
            <input type="hidden" name="csrf_token" value="${escapeHtml(req.csrfToken)}">
            <label class="sr-only" for="role-${user.id}">Role for ${escapeHtml(user.email)}</label>
            <select id="role-${user.id}" name="role">${options}</select>
            <button type="submit" class="btn">Save role</button>
          </form>
          <form action="/admin/users/${user.id}/delete" method="POST" class="inline-form">
            <input type="hidden" name="csrf_token" value="${escapeHtml(req.csrfToken)}">
            <button type="submit" class="btn btn-danger" onclick="return confirm('Delete this user? Their registrations will be removed; events will remain.');">Delete user</button>
          </form>
        `;
      return `<tr><td>${escapeHtml(user.email)}</td><td>${escapeHtml(user.role)}</td><td>${actions}</td></tr>`;
    }).join('');
    html = html.replace('{{users_rows}}', rows || '<tr><td colspan="3">No users found.</td></tr>');
    html = html.replace('{{message_html}}', messageHtml(req.query));
    res.send(html);
  } catch (error) {
    console.error(error);
    res.status(500).send('Internal Server Error');
  }
});

router.post('/admin/users/:id/role', async (req, res) => {
  if (!req.session?.user || req.session.user.role !== 'admin') {
    return res.status(403).send('Forbidden');
  }
  try {
    const result = await adminService.changeUserRole(req.session.user, req.params.id, req.body.role);
    if (!result.success) {
      return res.status(result.status).send(result.error);
    }
    res.redirect('/admin/users?success=' + encodeURIComponent('User role updated'));
  } catch (error) {
    console.error(error);
    res.status(500).send('Internal Server Error');
  }
});

router.post('/admin/users/:id/delete', async (req, res) => {
  if (!req.session?.user || req.session.user.role !== 'admin') {
    return res.status(403).send('Forbidden');
  }
  try {
    const result = await adminService.deleteUser(req.session.user, req.params.id);
    if (!result.success) {
      return res.status(result.status).send(result.error);
    }
    res.redirect('/admin/users?success=' + encodeURIComponent('User deleted'));
  } catch (error) {
    console.error(error);
    res.status(500).send('Internal Server Error');
  }
});

function messageHtml(query) {
  const message = query.error
    ? `<div class="error-msg">${escapeHtml(query.error)}</div>`
    : query.success
      ? `<div class="success-msg">${escapeHtml(query.success)}</div>`
      : '';
  return message;
}

function escapeHtml(value) {
  return String(value || '').replace(/[&<>'"]/g, (tag) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;'
  })[tag]);
}

module.exports = router;
