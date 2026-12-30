# Database tables (SQLAlchemy models)

Source of truth: `fyp-backend-main/models.py`.

> Generic library ki **bulk images** aksar disk par hoti hain (`static/memory/generic/...`); DB me `memory_items` rows sync hoti hain (`sync_disk_generic_library_to_db`). Is liye “query” sirf tables par limited nahi — manifest/disk reads bhi hain.

## Core users & patients

| Table / Model | Purpose |
|---------------|---------|
| `users` | Legacy `User` — current app flow mostly **Caretaker** |
| `caretakers` | Caretaker accounts (signup) |
| `patients` | Patient profiles: `caretaker_email`, `qr_token`, training flags (`training_sessions_completed`, `wellness_intro_completed`, `memory_training_completed`), passcode/manual login |
| `patient_caretaker_shares` | Co-caretaker: `delegate_email` + `patient_id` (primary caretaker assigns) |

## Sessions & quiz

| Table / Model | Purpose |
|---------------|---------|
| `sessions` | Training/quiz sessions log (caretaker dashboard “recent”) |
| `patient_quiz_memory_items` | Caretaker ne quiz pool ke liye **select ki hui memory IDs** per patient |
| `caretaker_defined_quizzes` | Fixed 10-question quiz **per patient** (ek row) |
| `caretaker_defined_quiz_questions` | Har slot ka `memory_item_id` + wrong options + optional MC JSON |
| `patient_quiz_attempts` | Patient quiz round complete hone par scores (`correct_count`, `wrong_count`, `passed`) |

## Memories & ratings

| Table / Model | Purpose |
|---------------|---------|
| `memory_items` | Personal + generic memories: `patient_id`, `library_type`, `file_path`, `extra_file_paths` (JSON text), bundle fields (`library_topic`, `library_collection_slug`), ratings metadata |
| `memory_patient_access` | Many-to-many: ek personal memory ko **multiple patients** ke sath share |
| `patient_dismissed_library_memories` | Patient ne generic image hide ki (quiz se exclude helpers) |
| `patient_flagged_memories` | Training ke doran distress flag + optional `patient_note` |
| `memory_image_ratings` | Patient ne generic training slide par jo **stars** diye |
| `bundle_ratings` | Optional bundle-level ratings (catalog route exists; frontend may not call all) |
| `caretaker_bundle_purchases` | Bundle unlock rows: `locked` flag jab tak admin approve na kare (paid flow) |

## Admin & wallet

| Table / Model | Purpose |
|---------------|---------|
| `authorized_users` | Admin operators (often `.env` se seed) |
| `admin_auth_sessions` | Bearer token sessions (login ke baad) |
| `admin_wallet_ledger` | Money movement log (purchase approvals ke sath linked) |
| `admin_notifications` | Admin inbox (purchase pending etc.) |

## AI / Face training (mostly filesystem)

|`ai_training` router embeddings/person reps **disk** paths use karte hain (`memory_bank`, `display_images` dirs `routers/ai_training.py`). Har trained person ki **full relational table** zaroori nahi ho sakti — code check karna for any extra tables.
