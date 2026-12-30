 # Backend HTTP routes (FastAPI)

Mounted in `fyp-backend-main/main.py`:

| Router module | Prefix (default) |
|---------------|------------------|
| `auth_signup.router` | `/auth` |
| `auth_login.router` | `/auth` |
| `memory.router` | `/memory` |
| `memory_catalog.router` | `/memory/catalog` |
| `memory_personal.router` | `/memory/personal` |
| `memory_quiz_caretaker.router` | `/memory/caretaker` |
| `ai_training.router` | `/ai` |
| `ai_testing.router` | `/ai` |
| `ai_video.router` | `/ai` |
| `patient_mgmt.router` | `/patients` |
| `stats_router.router` | `/ai` (included with **prefix `/ai`**) → e.g. `GET /ai/stats` |
| `dashboard.router` | `/dashboard` |
| `admin.router` | `/admin` |

Other:

- **`GET /static/...`** — `StaticFiles` mount
- **`GET /`** — API alive message
- **`GET /admin/dashboard`** — serves static HTML admin SPA if file present

## Auth (`/auth`)

- `POST /auth/signup` — caretaker register
- `POST /auth/signup-patient` — new patient (+ FormData, caretaker scoped)
- `POST /auth/patient-qr-login` — body `{ qr_token }`
- `POST /auth/login` — caretaker | patient manual | admin (`userType` in body — see `schemas.UserLogin`)

## Patient assets (`/patients`)

- `GET /patients/{id}/qr.png` — PNG encodes same `qr_token` as QR login checks

## Dashboard (`/dashboard`)

- `GET /dashboard/overview`
- `GET /dashboard/profile`
- `GET /dashboard/stats`
- `GET /dashboard/recent-sessions`
- `GET /dashboard/patients`
- `GET /dashboard/patient-delegations`
- `POST /dashboard/patient-delegations`
- `DELETE /dashboard/patient-delegations/{share_id}`
- `POST /dashboard/sessions`

## Memory core (`/memory`)

High-signal endpoints used by app (non-exhaustive — grep `routers/memory.py` for full list):

- `GET /memory/patient-training-gallery/{patient_id}` — patient training deck
- `POST /memory/patient/training-session-finish`
- `POST /memory/patient-training-complete`
- `POST /memory/patient/image-rating`
- `GET /memory/patient/training-progress`
- `POST /memory/patient/wellness-intro-complete`
- `POST /memory/patient-training-memory/{patient_id}/{memory_id}/flag`
- `GET /memory/quiz/{patient_id}`
- `POST /memory/quiz/{patient_id}/record-attempt`
- `POST /memory/quiz/{patient_id}/verify-personal-face`
- Various catalog sync / generic helpers

## Personal (`/memory/personal`)

See module docstring in `routers/memory_personal.py`:

- `POST /memory/personal/upload`
- `GET /memory/personal/patient/{patient_id}`
- `PATCH /memory/personal/{memory_id}`
- `DELETE /memory/personal/{memory_id}`
- `POST /memory/personal/{memory_id}/share`
- `GET /memory/personal/{memory_id}/shareable-patients`

## Catalog (`/memory/catalog`)

- `GET /memory/catalog/topics`
- `GET /memory/catalog/topics/{topic_slug}/bundles`
- `GET .../bundles/{bundle_slug}/memories` (preview)
- `POST /memory/catalog/bundles/purchase`
- `POST /memory/catalog/bundles/rate` (if UI adds rating)

## Caretaker quiz builder (`/memory/caretaker`)

- `GET /memory/caretaker/patient/{id}/quiz-pool` + `PUT` same path
- `GET` + `PUT` `/memory/caretaker/patient/{id}/defined-quiz`
- `GET` `/memory/caretaker/patient/{id}/defined-quiz/editor`
- `GET` `/memory/caretaker/patient/{id}/quiz-person-defaults`
- `GET` `/memory/caretaker/patient-memory-flags?email=...`
- `DELETE` `/memory/caretaker/patient-memory-flags/{flag_id}?email=...`
- (+ other editor/delete quiz routes — grep file)

## AI (`/ai`)

- `POST /ai/train` — upload faces for DeepFace folder training
- `POST /ai/test` — identify single image (test harness)
- `POST /ai/test-video` — video test route
- `GET /ai/stats` — `stats_router` aggregate counts for older dashboard widgets

## Admin (`/admin`) — Bearer / `X-Admin-Token`

- `GET /admin/wallet`
- `GET /admin/wallet/ledger`
- `GET /admin/purchases/pending`
- `POST /admin/purchases/{id}/approve`
- `GET /admin/notifications`
- `POST /admin/notifications/{notification_id}/read`
