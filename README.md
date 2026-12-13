# BVMcomputer

BVMcomputer web system — four services that run together:

| App | Stack | Dev URL | Talks to |
|---|---|---|---|
| **Backend-web** | Node + Express + TypeScript + Prisma (PostgreSQL via Supabase) | http://localhost:8080 | database, Supabase Storage |
| **admin-web** | React + TypeScript + Vite | http://localhost:5173 | Backend-web `/api/*` (Vite proxy) |
| **frontendweb** (storefront) | React + TypeScript + Vite + Redux | http://localhost:5174 | Backend-web `/api/public/*` (Vite proxy) |
| **PC-builder AI** | Python ([scripts/pc_builder](scripts/pc_builder), [API](docs/pc-builder-api_TH.md)) | http://127.0.0.1:8765 (loopback only) | called by Backend-web only |

See [Backend-web/README.md](Backend-web/README.md), [admin-web/README.md](admin-web/README.md) and [frontendweb/README.md](frontendweb/README.md).

Both web apps proxy `/api` to Backend-web in dev, so the browser stays on one origin and session cookies work without CORS. `CORS_ORIGIN` in Backend-web only matters when a site calls the backend directly (for example a deployed build on another origin).

### How the AI compatibility check is wired

- The AI service has its own cleaned catalog (2,852 parts, 2020–2026) with its own part IDs. Each shop product needs a link to its AI part. **The link column (`Product.aiCatalogId`) was dropped on 2026-12-12 for the database redesign**, so for now no product is linked: every product shows as "ยังไม่มีข้อมูลสเปก" to customers and saving a link in admin-web returns 503. The storage sits behind `Backend-web/src/modules/ai/aiMapping.ts`; implement it against the new column when that exists.
- Link products in admin-web → **Inventory → ระบบ AI ตรวจสเปก**: "จับคู่สินค้าที่ยังไม่จับคู่" saves exact model-code matches automatically and lists near matches (PRO / X3D / OC variants) for you to confirm; anything else is linked by hand with the search box. Products the AI catalog doesn't have stay unlinked.
- The storefront's PC builder (`/build`) calls `POST /api/public/build/compatibility` on every pick: each option in the step being browsed is marked เข้ากันได้ / ต้องยืนยันสเปค / ใช้ร่วมกันไม่ได้ (with the reason), incompatible ones sort last, and the summary sidebar shows the AI's verdict on the whole selection. If the check is unavailable the builder falls back to its plain socket filter. The service has no web UI of its own any more — the storefront pages are the UI.
- The storefront's upgrade advisor calls `POST /api/public/upgrade/analyze` (rate-limited per IP). Backend-web checks the build with the AI service, picks recommended shop products the AI accepts, and answers `source: 'ai'`. If the AI service is down (503) or the backend is unreachable, the storefront falls back to its in-browser estimate, labelled "Demo".
- Not connected: `POST /build/preview` (AI image of the assembled PC) — no service for it exists yet, so the storefront keeps its placeholder. Shop prices/stock are not fed to the AI (its `prices_stock.csv` stays empty); recommendations use prices and stock from the shop database instead.

## Running locally

Each app has its own `.env.example` — copy it (`.env` for Backend-web and admin-web, `.env.local` for frontendweb) and fill in the real values (Supabase connection strings, JWT secret, Resend API key, etc.).

```bash
# Terminal 0 — AI compatibility service (needs Python 3; add --without-model to skip the ML packages)
pip install -r requirements-ml.txt
python -B scripts/pc_builder/server.py --port 8765

# Terminal 1 — backend
cd Backend-web
npm install
npx prisma migrate deploy  # applies pending prisma/migrations/ to your database
npm run dev              # http://localhost:8080

# Terminal 2 — admin
cd admin-web
npm install
npm run dev              # http://localhost:5173

# Terminal 3 — storefront
cd frontendweb
npm install
npm run dev              # http://localhost:5174
```

In dev the storefront runs in `auto` API mode: if Backend-web isn't running it falls back to bundled mock data (see [frontendweb/README.md](frontendweb/README.md)). Set `VITE_API_MODE=live` to be sure you're seeing real data.
