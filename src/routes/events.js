const express = require('express');
const router = express.Router();
const eventService = require('../services/eventService');
const authService = require('../services/authService');
const fs = require('fs');
const path = require('path');

const eventsHtmlPath = path.join(__dirname, '../views/events.html');
const createEventHtmlPath = path.join(__dirname, '../views/create-event.html');
const editEventHtmlPath = path.join(__dirname, '../views/edit-event.html');
const isEventManager = (user) => user.role === 'organizer' || user.role === 'admin';

router.use(['/events', '/api/events'], async (req, res, next) => {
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

router.get('/events', async (req, res) => {
  if (!req.session || !req.session.user) {
    return res.redirect('/login');
  }

  try {
    const events = await eventService.listUpcomingEvents();
    const userRegistrations = await eventService.getUserRegistrations(req.session.user.id);
    let html = fs.readFileSync(eventsHtmlPath, 'utf8');

    html = html.replace('{{csrf_token}}', escapeHtml(req.csrfToken));
    html = html.replace('{{user_email}}', escapeHtml(req.session.user.email));
    html = html.replace('{{user_role}}', escapeHtml(req.session.user.role));
    html = html.replace(
      '{{admin_actions_html}}',
      req.session.user.role === 'admin' ? '<a href="/admin/users" class="btn">Manage Users</a>' : ''
    );

    const error = req.query.error;
    const success = req.query.success;
    let messageHtml = '';
    if (error) {
      messageHtml += `<div class="error-msg">${escapeHtml(error)}</div>`;
    }
    if (success) {
      messageHtml += `<div class="success-msg">${escapeHtml(success)}</div>`;
    }
    html = html.replace('{{message_html}}', messageHtml);

    let organizerActionsHtml = '';
    if (isEventManager(req.session.user)) {
      organizerActionsHtml = `
        <div style="margin-bottom: var(--space-6);">
          <a href="/events/new" class="btn btn-success">+ Create New Event</a>
        </div>
      `;
    }
    html = html.replace('{{organizer_actions_html}}', organizerActionsHtml);

    let eventsListHtml = '';
    if (events.length === 0) {
      const emptyStateMessage = isEventManager(req.session.user)
        ? 'No upcoming events. Use Create New Event to publish one.'
        : 'No upcoming events yet. Check back soon for new events.';
      eventsListHtml = `<p>${emptyStateMessage}</p>`;
    } else {
      eventsListHtml = events.map(event => {
        const isRegistered = userRegistrations.has(event.id);
        const freePlaces = Number(event.free_places);
        const isFull = freePlaces <= 0;
        const isOwner = event.organizer_id === req.session.user.id;

        let actionButton = '';
        if (req.session.user.role === 'member') {
          if (isRegistered) {
            actionButton = `
              <form action="/events/${event.id}/cancel" method="POST" style="margin-top: var(--space-4);">
                <input type="hidden" name="csrf_token" value="${escapeHtml(req.csrfToken)}">
                <button type="submit" class="btn btn-danger">Cancel registration</button>
              </form>
            `;
          } else if (isFull) {
            actionButton = `
              <div style="margin-top: var(--space-4);">
                <button type="button" class="btn btn-disabled" disabled>Event Full</button>
              </div>
            `;
          } else {
            actionButton = `
              <form action="/events/${event.id}/signup" method="POST" style="margin-top: var(--space-4);">
                <input type="hidden" name="csrf_token" value="${escapeHtml(req.csrfToken)}">
                <button type="submit" class="btn btn-success">Sign Up</button>
              </form>
            `;
          }
        } else if (isEventManager(req.session.user) && (req.session.user.role === 'admin' || isOwner)) {
          actionButton = `
            <div style="display: flex; gap: var(--space-2); margin-top: var(--space-4);">
              <a href="/events/${event.id}/edit" class="btn" style="background: #0c7489;">Edit Event</a>
              <form action="/events/${event.id}/delete" method="POST" style="margin: 0;">
                <input type="hidden" name="csrf_token" value="${escapeHtml(req.csrfToken)}">
                <button type="submit" class="btn btn-danger" onclick="return confirm('Are you sure you want to delete this event?');">Delete Event</button>
              </form>
            </div>
          `;
        }

        return `
          <div class="event-card">
            <h2 class="event-title">${escapeHtml(event.title)}</h2>
            <div class="event-meta">
              <span>📅 Date: ${new Date(event.date).toLocaleString()}</span> | 
              <span>🪑 Free Places: <strong>${freePlaces}</strong> / ${event.capacity}</span>
            </div>
            <p class="event-desc">${escapeHtml(event.description || '')}</p>
            ${actionButton}
          </div>
        `;
      }).join('');
    }

    html = html.replace('{{events_list_html}}', eventsListHtml);
    res.send(html);
  } catch (err) {
    console.error(err);
    res.status(500).send('Internal Server Error');
  }
});

router.get('/events/new', (req, res) => {
  if (!req.session || !req.session.user || !isEventManager(req.session.user)) {
    return res.status(403).send('Forbidden');
  }
  let html = fs.readFileSync(createEventHtmlPath, 'utf8');
  html = html.replace('{{csrf_token}}', escapeHtml(req.csrfToken));
  const error = req.query.error;
  const errorHtml = error ? `<div class="error">${escapeHtml(error)}</div>` : '';
  html = html.replace('{{error_html}}', errorHtml);
  res.send(html);
});

router.get('/events/:id/edit', (req, res) => {
  if (!req.session || !req.session.user || !isEventManager(req.session.user)) {
    return res.status(403).send('Forbidden');
  }
  let html = fs.readFileSync(editEventHtmlPath, 'utf8');
  html = html.replace('{{csrf_token}}', escapeHtml(req.csrfToken));
  res.send(html);
});

router.get('/api/events/:id', async (req, res) => {
  if (!req.session || !req.session.user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    const event = await eventService.getEventById(req.params.id);
    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }
    res.json(event);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

router.post('/api/events/generate-summary', async (req, res) => {
  if (!req.session || !req.session.user || !isEventManager(req.session.user)) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
  const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
  if (!title) {
    return res.status(400).json({ error: 'Event title is required' });
  }

  try {
    const suggestion = await eventService.generateEventSummary(title, description);
    const summary = typeof suggestion.summary === 'string' && suggestion.summary.trim()
      ? suggestion.summary.trim()
      : description || title;

    res.json({
      summary,
      tags: Array.isArray(suggestion.tags) ? suggestion.tags : [],
      source: suggestion.source === 'ai' ? 'ai' : 'fallback',
      message: suggestion.source === 'fallback'
        ? 'AI service temporarily unavailable'
        : null
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      summary: description || title,
      tags: ['fallback', 'default', 'heuristic'],
      source: 'fallback',
      message: 'AI service temporarily unavailable'
    });
  }
});

router.post('/events', async (req, res) => {
  if (!req.session || !req.session.user || !isEventManager(req.session.user)) {
    return res.status(403).send('Forbidden');
  }
  try {
    const { title, description, date, capacity } = req.body;
    const result = await eventService.createNewEvent(
      req.session.user.id,
      title,
      description,
      date,
      capacity,
      req.session.user.role
    );
    if (!result.success) {
      return res.redirect('/events/new?error=' + encodeURIComponent(result.error));
    }
    res.redirect('/events?success=' + encodeURIComponent('Event created successfully'));
  } catch (err) {
    console.error(err);
    res.status(500).send('Internal Server Error');
  }
});

router.post('/events/:id', async (req, res) => {
  if (!req.session || !req.session.user) {
    return res.status(401).send('Unauthorized');
  }
  try {
    const { title, description, date, capacity } = req.body;
    const result = await eventService.updateExistingEvent(
      req.session.user.id,
      req.params.id,
      title,
      description,
      date,
      capacity,
      req.session.user.role
    );
    if (!result.success) {
      return res.status(result.status || 400).send(result.error);
    }
    res.redirect('/events?success=' + encodeURIComponent('Event updated successfully'));
  } catch (err) {
    console.error(err);
    res.status(500).send('Internal Server Error');
  }
});

router.post('/events/:id/signup', async (req, res) => {
  if (!req.session || !req.session.user) {
    return res.redirect('/login');
  }
  try {
    const result = await eventService.signupForEvent(req.session.user.id, req.params.id);
    if (!result.success) {
      return res.redirect('/events?error=' + encodeURIComponent(result.error));
    }
    res.redirect('/events?success=' + encodeURIComponent('Successfully signed up for event'));
  } catch (err) {
    console.error(err);
    res.status(500).send('Internal Server Error');
  }
});

router.post('/events/:id/cancel', async (req, res) => {
  if (!req.session || !req.session.user) {
    return res.redirect('/login');
  }
  try {
    const result = await eventService.cancelRegistration(req.session.user.id, req.params.id);
    if (!result.success) {
      return res.redirect('/events?error=' + encodeURIComponent(result.error));
    }
    res.redirect('/events?success=' + encodeURIComponent('Registration cancelled successfully'));
  } catch (err) {
    console.error(err);
    res.status(500).send('Internal Server Error');
  }
});

router.post('/events/:id/delete', async (req, res) => {
  if (!req.session || !req.session.user) {
    return res.redirect('/login');
  }
  try {
    const result = await eventService.removeEvent(req.session.user.id, req.params.id, req.session.user.role);
    if (!result.success) {
      return res.status(result.status || 500).send(result.error); // AC-5: "Forbidden" error
    }
    res.redirect('/events?success=' + encodeURIComponent('Event deleted successfully'));
  } catch (err) {
    console.error(err);
    res.status(500).send('Internal Server Error');
  }
});

function escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/[&<>'"]/g, 
    tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
  );
}

module.exports = router;
