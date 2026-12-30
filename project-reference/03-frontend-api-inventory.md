# Frontend → API inventory

**Base:** `frontend/src/apiConfig.js` → `API_BASE_URL`

Below: **HTTP path** (prefix `API_BASE_URL` ke baad), **method**, aur **kis file/function** se call hota hai.

## Auth & signup

| Path | Method | Where |
|------|--------|--------|
| `/auth/patient-qr-login` | POST | `LoginScreen.js` (`handleQRLogin`) |
| `/auth/login` | POST | `LoginScreen.js` caretaker / patient / admin submits |
| `/auth/signup` | POST | `SignUpScreen.js` |
| `/auth/signup-patient` | POST | `AddPatientPage.js` (`submit` FormData) |

## Dashboard & roster

| Path | Method | Where |
|------|--------|--------|
| `/dashboard/overview?email=` | GET | `HomeScreen.js` |
| `/dashboard/patients?email=` | GET | `PatientsListScreen.js`, `PatientHubScreen.js`, `QuizPoolScreen.js`, `PersonalPhotosScreen.js`, `LibraryCatalog.js`, `DefinedQuizBuilderScreen.js`, `PatientSharingScreen.js` |

## Share access (co-caretakers)

| Path | Method | Where |
|------|--------|--------|
| `/dashboard/patient-delegations?email=` | GET | `PatientSharingScreen.js` (`reload`) |
| `/dashboard/patient-delegations?email=` | POST | `PatientSharingScreen.js` (`requestAddDelegate`) |
| `/dashboard/patient-delegations/{shareId}?email=` | DELETE | `PatientSharingScreen.js` (`requestRemoveDelegate`) |

## Patient static / QR download

| Path | Method | Where |
|------|--------|--------|
| `/patients/{id}/qr.png` | GET | `PatientsListScreen.js` (`qrUrl`, `<img>`, `downloadQr` fetch blob) |

## Memory — patient training & progress

| Path | Method | Where |
|------|--------|--------|
| `/memory/patient-training-gallery/{patientId}?...` | GET | `patientMemoryApi.js` → `PatientTraining.js`, `PatientLibraryScreen.js` |
| `/memory/patient/training-session-finish` | POST | `patientMemoryApi.js` → `PatientTraining.js` (`postTrainingSessionFinish`) |
| `/memory/patient/image-rating` | POST | `patientMemoryApi.js` → `PatientTraining.js` (`postPatientImageRating`) |
| `/memory/patient-training-complete` | POST | `patientMemoryApi.js` → `PatientDashboard.js` (`postPatientMemoryTrainingComplete`) |
| `/memory/patient-training-memory/{pid}/{mid}/flag?...` | POST | `patientMemoryApi.js` → `PatientTraining.js` (`postPatientTrainingMemoryFlag`) |
| `/memory/patient/training-progress?...` | GET | `patientTrainingProgress.js` → many screens |

## Wellness & quiz (patient)

| Path | Method | Where |
|------|--------|--------|
| `/memory/patient/wellness-intro-complete` | POST | `PatientWellnessIntro.js` |
| `/memory/quiz/{patientId}?...` | GET | `PatientQuiz.js` (`fetchNewQuestion`) |
| `/memory/quiz/{patientId}/record-attempt?...` | POST | `PatientQuiz.js` (`submitRoundRecord`) |
| `/memory/quiz/{patientId}/verify-personal-face?...` | POST | `PatientQuiz.js` (`verifyPersonalFace`) |

## Personal memories (caretaker)

| Path | Method | Where |
|------|--------|--------|
| `/memory/personal/upload` | POST | `UploadMemoryModal.js`, `DefinedQuizBuilderScreen.js` (new photo branch) |
| `/memory/personal/patient/{patientId}?email=...&include_eligible_generic=` | GET | `PatientHubScreen.js`, `QuizPoolScreen.js` (`hubUrl`), `PersonalPhotosScreen.js` (`loadMemories`, `false`), `DefinedQuizBuilderScreen.js` indirectly via flows |
| `/memory/personal/{memId}/shareable-patients?email=` | GET | `PersonalPhotosScreen.js` (`openShare`) |
| `/memory/personal/{memId}/share?email=` | POST | `PersonalPhotosScreen.js` (`saveShare`) |
| `/memory/personal/{id}?email=` | DELETE | `PersonalPhotosScreen.js` (`del`) |

## Quiz pool & 10-Q builder

| Path | Method | Where |
|------|--------|--------|
| `/memory/caretaker/patient/{id}/quiz-pool?email=` | GET + PUT | `QuizPoolScreen.js`, `DefinedQuizBuilderScreen.js` |
| `/memory/caretaker/patient/{id}/defined-quiz/editor?email=` | GET | `QuizPoolScreen.js`, `DefinedQuizBuilderScreen.js` |
| `/memory/caretaker/patient/{id}/defined-quiz?email=` | PUT | `DefinedQuizBuilderScreen.js` (`saveFullQuiz`) |
| `/memory/caretaker/patient/{id}/quiz-person-defaults?email=` | GET | `DefinedQuizBuilderScreen.js` |

## Comfort & safety flags (caretaker)

| Path | Method | Where |
|------|--------|--------|
| `/memory/caretaker/patient-memory-flags?email=` | GET | `ComfortSafetyFlagsScreen.js` |
| `/memory/caretaker/patient-memory-flags/{flagId}?email=` | DELETE | `ComfortSafetyFlagsScreen.js` |

## Catalog (library store)

| Path | Method | Where |
|------|--------|--------|
| `/memory/catalog/topics` | GET | `LibraryCatalog.js` |
| `/memory/catalog/topics/{slug}/bundles?email=&patient_id=` | GET | `LibraryCatalog.js` (lists + refresh after purchase) |
| `/memory/catalog/bundles/purchase` | POST | `LibraryCatalog.js` |
| `/memory/catalog/topics/{slug}/bundles/{bundle_slug}/memories` | GET | `LibraryCatalog.js` (`openPreview`) |

## AI (utilities / demos)

| Path | Method | Where |
|------|--------|--------|
| `/ai/train` | POST | `AITraining.js` |
| `/ai/test` | POST | `TestMemory.js` |
| `/ai/test-video` | POST | `VideoMemory.js` |
| `/ai/stats` | GET | `CareTakerDasboard.js` |

## Admin console

| Path | Method | Where |
|------|--------|--------|
| `/admin/wallet` | GET | `AdminConsole.js` (`refresh`) |
| `/admin/purchases/pending` | GET | `AdminConsole.js` |
| `/admin/notifications?unread_only=false` | GET | `AdminConsole.js` |
| `/admin/wallet/ledger?limit=50` | GET | `AdminConsole.js` |
| `/admin/purchases/{id}/approve` | POST | `AdminConsole.js` |
| `/admin/notifications/{id}/read` | POST | `AdminConsole.js` |

## Non-fetch: `<img>` / CSS `url()` using `API_BASE_URL`

Same host static GET — **`fetch()` nahi** lekin browser network hit:

| Pattern | Examples |
|---------|----------|
| `` `${API_BASE_URL}/${file_path}` `` | Quiz/training thumbnails, catalog covers, hub bundle covers, dashboard profile photo |
| `/static/...` | Often embedded in `file_path` from API responses |
