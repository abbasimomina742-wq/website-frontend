# Project reference (Frontend ↔ API ↔ Database)

Yeh folder codebase ka **offline map** hai: React app konsi URLs call karti hai, backend par wo routes kahan hain, aur data model (**SQL tables / SQLAlchemy models**) me kya pada rehta hai.

> **Important:** Detailed SQL queries har endpoint ke **function body** ke andar scattered hain (`fyp-backend-main/routers/*.py`). Neeche wali files **conceptual inventory** hain — exact query text ke liye backend file + function name dekho (`04-endpoint-database-map.md` me pointers).

## Files is folder me

| File | Purpose |
|------|---------|
| [01-database-tables.md](./01-database-tables.md) | SQLite/DB tables (SQLAlchemy `models.py`) — short meaning |
| [02-backend-routes.md](./02-backend-routes.md) | FastAPI routers + prefixes + main endpoints |
| [03-frontend-api-inventory.md](./03-frontend-api-inventory.md) | Har frontend `fetch`/URL — path, method, component/helper |
| [04-endpoint-database-map.md](./04-endpoint-database-map.md) | Frontend jo use karti hai: endpoint → roughly kaun tables |
| [05-frontend-shared-api-helpers.md](./05-frontend-shared-api-helpers.md) | `apiConfig.js`, `patientTrainingProgress.js`, `patientMemoryApi.js` |
| [06-backend-python-queries-reference.md](./06-backend-python-queries-reference.md) | **Python (SQLAlchemy) code blocks + conceptual SQL** — routes ke sath |

## Base URL

- Frontend: `frontend/src/apiConfig.js` → `REACT_APP_API_URL` ya default `http://127.0.0.1:8000`
- Static media: `/static/...` (FastAPI mount) — images aksar **`API_BASE_URL + '/' + relative_path`**

## Exact SQL queries kahan dikhen?

1. **`fyp-backend-main/models.py`** — table/column names.
2. **`fyp-backend-main/routers/`** — har endpoint function ke andar `db.query(...)`, `.filter()`, `.join()`, `.add()`, `.commit()`.
3. Terminal / IDE search: rg `db.query` ya `Patient`/`MemoryItem` naam se grep.
