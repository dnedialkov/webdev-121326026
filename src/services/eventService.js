const eventRepo = require('../db/eventRepo');

function parseCapacity(capacity) {
  if (typeof capacity === 'string' && !/^\d+$/.test(capacity.trim())) {
    return null;
  }
  const parsed = Number(capacity);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function parseEventDate(date) {
  if (date instanceof Date) {
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (typeof date !== 'string' || !date.trim()) {
    return null;
  }
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function validateEventInput(title, date, capacity) {
  if (typeof title !== 'string' || !title.trim()) {
    return { success: false, status: 400, error: 'Title, date and capacity are required' };
  }
  if (!date || (typeof date === 'string' && !date.trim())) {
    return { success: false, status: 400, error: 'Title, date and capacity are required' };
  }
  const parsedDate = parseEventDate(date);
  if (!parsedDate) {
    return { success: false, status: 400, error: 'A valid event date is required' };
  }
  const parsedCapacity = parseCapacity(capacity);
  if (parsedCapacity === null) {
    return { success: false, status: 400, error: 'Capacity must be a positive whole number' };
  }
  if (parsedDate < new Date()) {
    return { success: false, status: 400, error: 'Event date cannot be in the past' };
  }
  return { success: true, date, capacity: parsedCapacity };
}

async function listUpcomingEvents() {
  const events = await eventRepo.getAllEvents();
  return events;
}

async function getEventById(eventId) {
  return await eventRepo.getEventById(eventId);
}

async function getUserRegistrations(userId) {
  return await eventRepo.getUserRegistrations(userId);
}

async function signupForEvent(userId, eventId) {
  return await eventRepo.signupTransaction(userId, eventId);
}

async function cancelRegistration(userId, eventId) {
  const existing = await eventRepo.getUserRegistration(userId, eventId);
  if (!existing) {
    return { success: false, error: 'Not registered for this event' };
  }

  await eventRepo.deleteRegistration(userId, eventId);
  return { success: true };
}

async function createNewEvent(organizerId, title, description, date, capacity, role = 'organizer') {
  if (role !== 'organizer' && role !== 'admin') {
    return { success: false, status: 403, error: 'Forbidden' };
  }
  const validation = validateEventInput(title, date, capacity);
  if (!validation.success) {
    return validation;
  }
  const event = await eventRepo.createEvent(
      title.trim(),
      description,
      validation.date,
      validation.capacity,
      organizerId
  );
  return { success: true, event };
}

async function updateExistingEvent(userId, eventId, title, description, date, capacity, role = 'organizer') {
  if (role !== 'organizer' && role !== 'admin') {
    return { success: false, status: 403, error: 'Forbidden' };
  }
  const event = await eventRepo.getEventById(eventId);
  if (!event) {
    return { success: false, status: 404, error: 'Event not found' };
  }
  if (role !== 'admin' && event.organizer_id !== userId) {
    return { success: false, status: 403, error: 'Forbidden' };
  }
  const validation = validateEventInput(title, date, capacity);
  if (!validation.success) {
    return validation;
  }
  const currentRegistrationsCount = Number(event.capacity) - Number(event.free_places);
  if (validation.capacity < currentRegistrationsCount) {
    return { success: false, status: 400, error: 'Capacity cannot be less than current registrations' };
  }
  const updated = await eventRepo.updateEvent(
      eventId,
      title.trim(),
      description,
      validation.date,
      validation.capacity
  );
  return { success: true, event: updated };
}

async function removeEvent(userId, eventId, role = 'organizer') {
  if (role !== 'organizer' && role !== 'admin') {
    return { success: false, status: 403, error: 'Forbidden' };
  }
  const event = await eventRepo.getEventById(eventId);
  if (!event) {
    return { success: false, status: 404, error: 'Event not found' };
  }
  if (role !== 'admin' && event.organizer_id !== userId) {
    return { success: false, status: 403, error: 'Forbidden' };
  }
  await eventRepo.deleteEvent(eventId);
  return { success: true };
}

async function generateEventSummary(title, description, httpClient = fetch) {
  const apiKey = process.env.GEMINI_API_KEY;
  const modelName = process.env.MODEL_NAME || 'gemini-3.5-flash-lite';

  if (!apiKey) {
    return { summary: description || title, tags: ['fallback', 'default'], source: 'fallback' };
  }

  try {
    const res = await httpClient(`https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `Summarize and tag this event: ${title} - ${description}` }] }]
      }),
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) {
      throw new Error(`API error: ${res.status}`);
    }
    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof text !== 'string' || !text.trim()) {
      throw new Error('Model response did not contain summary text');
    }
    return { summary: text, tags: ['ai', 'polished'], source: 'ai' };
  } catch (err) {
    console.error('Gemini summary unavailable:', err instanceof Error ? err.message : 'Unknown model error');
    return { summary: description || title, tags: ['fallback', 'default', 'heuristic'], source: 'fallback' };
  }
}

module.exports = {
  listUpcomingEvents,
  getEventById,
  getUserRegistrations,
  signupForEvent,
  cancelRegistration,
  createNewEvent,
  updateExistingEvent,
  removeEvent,
  generateEventSummary
};
