# Endpoint → database touchpoints (conceptual)

Yeh SQL dump **nahin**: har route ke exact `SELECT` yahan paste nahi. Route open karke **`fyp-backend-main/routers/`** file me `db.query(...)` dekho.

Legend: **R** read, **W** write/update, **D** delete

## Auth

| Endpoint | Typical tables / storage |
|-----------|---------------------------|
| `POST /auth/signup` | **W** `caretakers` |
| `POST /auth/signup-patient` | **R** `caretakers`; **W** `patients` (+ files static) |
| `POST /auth/login` caretaker | **R** `caretakers` |
| `POST /auth/login` patient | **R** `patients` |
| `POST /auth/login` admin | **R** `authorized_users`, sessions in `admin_auth_sessions` |
| `POST /auth/patient-qr-login` | **R** `patients` by `qr_token` |

## `/patients/{id}/qr.png`

| | |
|--|--|
| **R** | `patients.qr_token` → PNG streamed (no HTML) |

## `/dashboard/*`

| Endpoint | Typical |
|----------|---------|
| `GET .../overview` | **R** `caretakers`, `patients`, `memory_items`, `sessions`, aggregates |
| `GET .../patients` | **R** `patients` (+ joins for delegate list pattern in same router) |
| `GET .../patient-delegations` | **R** `patient_caretaker_shares` JOIN `patients` (owner caretaker filter) |
| `POST .../patient-delegations` | **R/W** validate caretaker exists; **W** `patient_caretaker_shares` |
| `DELETE .../patient-delegations/{id}` | **D** share row |
| `POST .../sessions` | **W** `sessions` |

## `/memory/personal/*`

| Endpoint | Typical |
|----------|---------|
| `POST /upload` | **W** `memory_items`; files to `static/`; may touch `patient` profile defaults |
| `GET /patient/{id}` | **R** `memory_items`, `memory_patient_access`, bundle purchase filters |
| `DELETE /{id}` | **D** memory + unlink files |
| `POST /{id}/share` | **W** `memory_patient_access` |
| `GET /{id}/shareable-patients` | **R** sibling patients under caretaker |

## `/memory/catalog/*`

| Endpoint | Typical |
|----------|---------|
| `GET /topics` | **R/Disk** topic cards + counts (hybrid disk+DB) |
| `GET /topics/.../bundles` | **R** purchases `caretaker_bundle_purchases`, `memory_items`, relevance |
| `POST /bundles/purchase` | **W** `caretaker_bundle_purchases` (**locked** pending), **`admin_notifications`**, wallet ledger linkage |
| `GET .../memories` | **R** `memory_items` in bundle |

## `/memory/caretaker/*`

| Endpoint | Typical |
|----------|---------|
| Quiz pool GET/PUT | **R/W** `patient_quiz_memory_items` |
| Defined quiz PUT / editor GET | **R/W** `caretaker_defined_quizzes`, `caretaker_defined_quiz_questions`; **R** `memory_items` |
| `quiz-person-defaults` | **R** memories / patient prefs |
| Comfort flags GET/DELETE | **R/D** flagged rows surfaced via caregiver query — implementation in `memory_quiz_caretaker.py` (**see `patient_flagged_memories`** + serializers) |

## `/memory/patient-*` training & quiz (memory router)

| Endpoint | Typical |
|----------|---------|
| `GET patient-training-gallery` | **R** `memory_items`, pool table, exclusions (`patient_dismissed_*`, quiz pool, ratings) |
| `POST training-session-finish` | **W** `patients.training_sessions_completed`, optionally `sessions` |
| `POST patient-training-complete` | **W** `patients.memory_training_completed` |
| `POST patient/image-rating` | **W** `memory_image_ratings` (+ may touch bundle aggregates) |
| `GET patient/training-progress` | **R** `patients` fields + derived flags (`quiz_unlocked` logic) |
| `POST wellness-intro-complete` | **W** `patients.wellness_intro_completed` |
| `POST .../flag` (training) | **W** `patient_flagged_memories` |
| `GET /memory/quiz/{id}` | **R** heavy: patient, pool/defined quiz, `memory_items`, shares, embeddings path for face-verify |
| `POST record-attempt` | **W** `patient_quiz_attempts`; conditional **W** `patients.training_sessions_completed` reset if passed |
| `POST verify-personal-face` | **R** image path + embedding check (filesystem + ML) |

## `/admin/*`

| Endpoint | Typical |
|----------|---------|
| Wallet / ledger GET | **R** `admin_wallet_ledger`, purchase joins |
| Pending purchases GET | **R** `caretaker_bundle_purchases` where locked |
| Approve POST | **W** purchases (**locked=false**), notifications, ledger entries |
| Notifications read POST | **W** `admin_notifications.read_at` |

## `/ai/*`

| Endpoint | Typical |
|----------|---------|
| `/ai/train`, `/ai/test`, `/ai/test-video` | **Mostly filesystem** (`memory_bank`, static dirs) + DeepFace temp work; verify if any DB logging added |
| `/ai/stats` | **R/count** style queries across patients/memories — see `routers/stats_router.py` |
