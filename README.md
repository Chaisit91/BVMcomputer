# BVMcomputer

BVMcomputer web system — three apps that run together:

| App | Stack | Dev URL | Talks to |
|---|---|---|---|
| **Backend-web** | Node + Express + TypeScript + Prisma (PostgreSQL via Supabase) | http://localhost:8080 | database, Supabase Storage |
| **admin-web** | React + TypeScript + Vite | http://localhost:5173 | Backend-web `/api/*` (Vite proxy) |
| **frontendweb** (storefront) | React + TypeScript + Vite + Redux | http://localhost:5174 | Backend-web `/api/public/*` (Vite proxy) |

See [Backend-web/README.md](Backend-web/README.md), [admin-web/README.md](admin-web/README.md) and [frontendweb/README.md](frontendweb/README.md).

Both web apps proxy `/api` to Backend-web in dev, so the browser stays on one origin and session cookies work without CORS. `CORS_ORIGIN` in Backend-web only matters when a site calls the backend directly (for example a deployed build on another origin).

### How the compatibility check works

- Backend-web checks parts with rules over the shop database itself (`Backend-web/src/modules/compatibility`): the spec values admins enter in admin-web (src/lib/specCatalog.ts) plus the Cpu columns. No external service or catalog is involved.
- Rules: CPU ↔ motherboard socket, motherboard ↔ RAM DDR generation, motherboard size ↔ case (Mainboard Support), graphics card length ↔ case (VGA Support), graphics card recommended PSU ↔ PSU continuous power, CPU ↔ CPU cooler socket (the cooler's CPU Socket list, one per line), CPU TDP ↔ air cooler TDP, air cooler height ↔ case (CPU Cooler Support), liquid cooler radiator size ↔ case (Radiator Support). Spec text is normalised before comparing ("LGA 1700" = "LGA1700"). A spec that is empty, "-", "N/A" or unreadable means the shop has no data for it: that rule is skipped and counts as a pass (its detail says which part had no data), so parts without full specs can still be picked.
- Product categories for cooling: **ซิงค์ลม** (`air_cooler`, `/api/air-coolers`, storefront `/category/air-cooler`) and **ชุดน้ำ** (`liquid_cooler`, `/api/liquid-coolers`, `/category/liquid-cooler`) fill the builder's CPU-cooler step. The older `cooling` category holds case fans and is shown as **พัดลม**; fans are not part of a build.
- The storefront's PC builder (`/build`) calls `POST /api/public/build/compatibility` on every pick: each option in the step being browsed is marked เข้ากันได้ / ต้องยืนยันสเปค / ใช้ร่วมกันไม่ได้ (with the reason), incompatible ones sort last, and the summary sidebar shows the verdict on the whole selection. If the backend is unreachable the builder falls back to a plain socket filter.
- The storefront's upgrade advisor calls `POST /api/public/upgrade/analyze` (rate-limited per IP): the same rules, plus recommended shop products that pass them; it answers `source: 'rules'`. If the backend is unreachable the storefront falls back to its in-browser estimate, labelled "Demo".
- Not connected: the AI part (explanations, chat). The Python PC-builder service in [scripts/pc_builder](scripts/pc_builder) (rules + CatBoost over its own test catalog) is no longer called by the web apps.

### 3D view of the build

- In the PC builder, "สร้างชุดสเปคคอม" → "ดูเครื่องแบบ 3D" shows the picked parts assembled into one PC that turns 360° (drag to turn, scroll to zoom). No AI is involved: the storefront loads each part's 3D model and places it on fixed mount points (three.js, `frontendweb/src/components/build/assembleBuild.ts`).
- Models are uploaded per product in admin-web (ไฟล์โมเดล 3D): `.blend`, `.glb`, `.fbx` or `.obj`. Backend-web converts each upload by itself in the background (`src/modules/product-model-asset/modelConversion.ts`): Blender runs `Backend-web/scripts/models/to_web_glb.py`, which bakes procedural colours into textures, removes cameras and lights, splits a liquid cooler into pump, screen and radiator, and adds the mount points: case `Mount_Motherboard`, `Mount_PSU`, `Mount_Radiator`; motherboard `Mount_CPU`, `Mount_Cooler`, `Mount_Cooler_Screen`, `Mount_RAM`, `Mount_RAM_2`, `Mount_PCIe`, `Mount_M2`. The mount positions are measured from the shop's hand-assembled reference build in Blender, so the web build matches it. A modeller can place their own `Mount_*` empties instead; the converter keeps them. The result is stored as the product's `*.web.glb`; the storefront uses it first.
- The server needs Blender (`BLENDER_PATH` in `Backend-web/.env`, default `C:/Program Files/Blender Foundation/Blender 5.3/blender.exe`). Models it couldn't convert (no Blender, or a restart mid-way) are converted when the server next starts. After changing the converter, redo every stored model with `npm run models:convert -- --force --apply` (without `--apply` it only lists them).
- `POST /api/public/build/models` returns the `.glb` per picked part. A product without its own model uses its category's newest model (shown as โมเดลตัวอย่าง).

## Running locally

Each app has its own `.env.example` — copy it (`.env` for Backend-web and admin-web, `.env.local` for frontendweb) and fill in the real values (Supabase connection strings, JWT secret, Resend API key, etc.).

```bash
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
