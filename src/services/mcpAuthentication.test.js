const test = require('node:test');
const assert = require('node:assert/strict');
const authService = require('./authService');
const eventService = require('./eventService');
const mcpServer = require('../../mcp-server/server');

function withMcpEnvironment(t, { token, email }) {
  const previous = {
    token: process.env.MCP_TOKEN,
    email: process.env.MCP_USER_EMAIL
  };
  if (token === undefined) delete process.env.MCP_TOKEN;
  else process.env.MCP_TOKEN = token;
  if (email === undefined) delete process.env.MCP_USER_EMAIL;
  else process.env.MCP_USER_EMAIL = email;
  t.after(() => {
    if (previous.token === undefined) delete process.env.MCP_TOKEN;
    else process.env.MCP_TOKEN = previous.token;
    if (previous.email === undefined) delete process.env.MCP_USER_EMAIL;
    else process.env.MCP_USER_EMAIL = previous.email;
  });
}

test('MCP event tools require a configured token and database-backed user', async (t) => {
  withMcpEnvironment(t, { token: undefined, email: undefined });
  const getUserByEmail = t.mock.method(authService, 'getUserByEmail', async () => null);
  const listEvents = t.mock.method(eventService, 'listUpcomingEvents', async () => []);

  const result = await mcpServer.handle({
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: { name: 'list_events', arguments: {} }
  });
  assert.equal(result.result.isError, true);
  assert.match(result.result.content[0].text, /Unauthorized/);
  assert.equal(getUserByEmail.mock.callCount(), 0);
  assert.equal(listEvents.mock.callCount(), 0);
});

test('MCP event tools use the configured database account role and id', async (t) => {
  withMcpEnvironment(t, { token: 'test-mcp-token', email: 'organizer@example.com' });
  t.mock.method(authService, 'getUserByEmail', async () => ({
    id: 9,
    email: 'organizer@example.com',
    role: 'organizer'
  }));
  const createEvent = t.mock.method(eventService, 'createNewEvent', async () => ({
    success: true,
    event: { id: 20 }
  }));

  const result = await mcpServer.handle({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: {
      name: 'create_event',
      arguments: {
        title: 'MCP event',
        description: 'Created through MCP',
        date: '2030-01-01',
        capacity: 12
      }
    }
  });

  assert.equal(result.result.isError, false);
  assert.deepEqual(createEvent.mock.calls[0].arguments, [
    9,
    'MCP event',
    'Created through MCP',
    '2030-01-01',
    12,
    'organizer'
  ]);
});
