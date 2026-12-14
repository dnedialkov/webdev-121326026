# Web Development course · your workspace

This repository is your workspace for the whole course: Exercise 1 in `mcp-server/`, and your project (Exercises 2–5) in the rest of it. The course workspace can run in GitHub Codespaces. The application also runs locally with Docker Compose.

By the end you hand in one working application: a backend and a frontend over a real database, sign-in with a password **and** with a provider, a feature that uses a model, your own MCP server over the same data, a UI that holds up on a phone and a keyboard, and tests that trace to the criteria in your spec. The full target is on the course site under **Resources → The course project**, and the questions you will be asked about it are under **Resources → The defence**. Read both before you start Exercise 2.

## Start

1. On the course template page, click **Use this template → Create a new repository**. Make it **public** and name it `webdev-<your faculty number>`.
2. Your repository is public, so the lecturer and your Exercise 5 review partner can read it without an invitation. That also means **no keys, passwords or client secrets ever go into it**: put them in **Settings → Secrets and variables → Codespaces** instead, where the workspace picks them up as environment variables.
3. Click **Code → Codespaces → Create codespace on main**. The first start takes a few minutes while the tools are installed.
4. When the terminal shows `Workspace ready`, type `gemini` and follow the sign-in steps on the course setup page.
5. Fill in `AGENTS.md` as you go, and add one entry to `AGENT_LOG.md` and `USAGE.md` after every agent session.

The course setup page explains accounts, sign-in, free limits and what to do if something goes wrong.

## Google sign-in

Create a Google OAuth 2.0 **Web application** client. Add this exact authorized redirect URI in Google Cloud:

```text
https://webdev-121326026.onrender.com/api/auth/google/callback
```

For local development, also add:

```text
http://localhost:3000/api/auth/google/callback
```

Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `PUBLIC_BASE_URL` in the hosting provider's environment settings. On Render, set `PUBLIC_BASE_URL` to `https://webdev-121326026.onrender.com`. Never commit the client secret. The login page's **Continue with Google** button starts the OAuth flow, and Google returns to the callback URL above.

## Run the full app locally

Docker Compose runs the app and a separate PostgreSQL database on your machine. The app's local `DATABASE_URL` points only to the Compose database; it does not use or change Render or Neon. The database is not exposed on a host port.

On the first run, initialize the empty local database, then start the app:

```bash
docker compose --profile init run --build --rm db-init
docker compose up --build
```

Open <http://localhost:3000>. The local database is seeded with `organizer@club.com` and `member@club.com`. On a fresh database, both use the local seed password `password`. If you ran `src/db/fix_seed.js`, both use `password123` instead.

To test admin-only screens locally, promote the seeded organizer in this local database:

```bash
docker compose exec db psql -U club_local -d club_events_local -c "UPDATE users SET role = 'admin' WHERE email = 'organizer@club.com'"
```

The database persists in a local Docker volume. Stop the app with **Ctrl+C**; `docker compose down` stops the containers and keeps local data. To intentionally reset only this local database, run `docker compose down -v` and repeat the first-run commands.

**Important:** `db-init` runs `src/db/schema.sql`, which drops and recreates the application tables. Run it only once against the new local database (or after intentionally resetting its local volume). Never point it at Neon, Render, or any database with data to keep.

Google sign-in and Gemini are optional locally. Without their keys, Google sign-in is unavailable and the model feature uses its deterministic fallback. To use Google sign-in locally, configure the localhost callback URL above and provide the Google credentials to Docker Compose through your local environment; do not put credentials in this repository. Compose also reads `GEMINI_API_KEY` from the local environment when supplied.

The MCP server can use the same local database while the Compose database is running:

```bash
docker compose run --rm -e MCP_TOKEN -e MCP_USER_EMAIL app npm run --silent mcp
```

Set `MCP_TOKEN` and `MCP_USER_EMAIL` in the terminal environment before running this command.
The `-e` flags forward the values to the MCP process. Club-event tools require the token configuration
and resolve the account by email to obtain its role and user ID. The stdio process uses one configured account.

## What is already here

| Path | What it is for |
|---|---|
| `.devcontainer/` | The workspace definition: Node 22, Python 3.12, SQLite, Docker, GitHub CLI, Gemini CLI |
| `.gemini/settings.json` | Tells Gemini CLI to read `AGENTS.md`, and where it finds your MCP servers (Exercise 1) |
| `.vscode/mcp.json` | The same for Copilot, if you use it (the key is `servers`) |
| `.github/workflows/ci.yml` | Runs your tests, the coverage gate, the MCP conformance check and the spec check on every push |
| `AGENTS.md` | Instructions your agent reads every session |
| `SPEC.md` | Your project specification (Exercise 2) |
| `AGENT_LOG.md`, `USAGE.md` | The logs you keep from Exercise 1 on |
| `mcp-server/` | Exercise 1, with `lectures.json`, `messages.jsonl` and the self-check `check.mjs` |
| `checks/` | One self-check per exercise: `node checks/ex2.mjs`, `ex3`, `ex4`, `ex5`, plus `project.mjs` before the defence |
| `docs/UI.md` | The UI checklist your project is graded against (Exercise 4) |
| `DEFENSE.md` | Your notes for the defence (Exercise 5) |
| `.env.example` | Every environment variable your app needs, with placeholder values |
| `course.json` | How to start your MCP server, and where your deployment answers |

## Fill in `course.json` first

Two facts about your copy that nobody can work out by reading the code:

```json
{
  "mcp": "npm run mcp",
  "liveUrl": "https://webdev-121220001.onrender.com"
}
```

`mcp` is the command that starts your MCP server, which the Exercise 1 check runs, so
add an `mcp` script to `package.json` and leave the default alone. `liveUrl` is filled
in at Exercise 4. The self-checks read both.

## Check yourself before you hand in

Each exercise ships a self-check you run from the repository root:

```bash
node mcp-server/check.mjs -- node mcp-server/server.js   # exercise 1
node checks/ex2.mjs                                       # exercise 2
node checks/ex3.mjs                                       # exercise 3
node checks/ex4.mjs https://your-app.onrender.com         # exercise 4, URL optional
node checks/ex5.mjs                                       # exercise 5
node checks/project.mjs                                   # the night before the defence
```

They check **structure**, not quality: they catch a missing section, an unwritten acceptance criterion or a fix committed without its test. Every check must pass before you hand in: an exercise that fails one comes back to you as incomplete. Passing them all is the minimum, not the point. What the work is worth is decided by the evidence you wrote down and by the defence at the end of the course, where you explain your own code.

## Showing your work

When an exercise is done, commit and push, so your work is on GitHub and CI has run on it. Then ask the assistant to check your work in the room. They go through the exercise page's **What the assistant checks** list with you, at your codespace, and either accept the exercise or tell you exactly what is still missing.

## Save your free quota

Stop the codespace when you finish (**Code → Codespaces → … → Stop codespace**) and delete codespaces you no longer need.
