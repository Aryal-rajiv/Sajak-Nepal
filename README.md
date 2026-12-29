# Sajag Nepal

Disaster response, missing persons and humanitarian coordination platform for Nepal.

**Status: Phase 1 (foundation).** Accounts, roles, organization verification and the audit log work.
Missing-person reporting, rescue records and the other modules are not built yet.

## Run it locally

You need Node.js 22 or newer and Docker (or any MongoDB replica set, such as Atlas).

```sh
npm install
docker compose up -d
cp backend/.env.example backend/.env     # then fill in the two JWT secrets
```

Create the first administrator (once), setting the variables in your shell:

```sh
# macOS, Linux, Git Bash
ADMIN_EMAIL=you@example.org ADMIN_PHONE=98XXXXXXXX ADMIN_PASSWORD='a long password' npm run seed:admin
```

```powershell
# PowerShell
$env:ADMIN_EMAIL='you@example.org'; $env:ADMIN_PHONE='98XXXXXXXX'; $env:ADMIN_PASSWORD='a long password'; npm run seed:admin
```

Then start both parts in separate terminals and open http://localhost:5173:

```sh
npm run dev:api
npm run dev:web
```

Without `SMTP_URL`, emails (such as confirmation links) are printed in the API terminal.

## Check it

```sh
npm run typecheck
npm test          # starts its own temporary MongoDB; no setup needed
npm run build
```

## Layout

| Folder | Contents |
|---|---|
| `shared/` | Validation schemas, roles and permissions, districts. Used by both sides. |
| `backend/` | Express API: routes, controllers, services, Mongoose models |
| `frontend/` | React website in English and Nepali |
| `docs/` | [Architecture](docs/architecture.md) and [deployment](docs/deployment.md) |
