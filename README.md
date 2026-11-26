# Local development

Requirements: Windows, PowerShell, and Node.js 22 or newer.

From the project root, run:

```powershell
npm run setup:local
npm run dev
```

The setup command installs npm dependencies, downloads the PocketBase version pinned in `apps/pocketbase/.pocketbase-version`, and creates `apps/api/.env` with local-only encryption and PocketBase superuser credentials. The existing PocketBase migration creates the superuser on first startup. Existing `.env` files and PocketBase data are preserved; generated local secrets and database files are ignored by Git.

Local services:

- Web: http://localhost:3000
- API health: http://localhost:3002/health
- PocketBase admin: http://localhost:8090/_/

The browser proxies PocketBase and API requests through Vite. Optional AI features need the corresponding `INTEGRATED_AI_*`, `WEBSITE_ID`, and proxy values configured in `apps/api/.env`. A fresh database may need an application user created in the PocketBase admin UI before signing in to the web app.
