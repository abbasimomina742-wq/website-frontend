# Shared frontend API helpers

## `frontend/src/apiConfig.js`

- Exports **`API_BASE_URL`** (no trailing slash).
- Env: **`REACT_APP_API_URL`** in `.env.development` / production env.

Har screen jahan:

```js
import { API_BASE_URL } from '../apiConfig';
// or from './apiConfig' under src root helpers
```

## `frontend/src/patientTrainingProgress.js`

Export: **`fetchPatientTrainingProgress(patientId, { qrToken, passcode })`**

- **GET** `/memory/patient/training-progress?patient_id=&qr_token|passcode`
- Used by: `LoginScreen.js`, `PatientWellnessIntro.js`, `PatientSessionCheckIn.js`, `PatientQuiz.js`, `PatientDashboard.js` (indirect gates).

## `frontend/src/patientMemoryApi.js`

Patient-side training wrappers (Patient login with QR **or** passcode):

| Export | HTTP |
|--------|------|
| `fetchPatientTrainingGallery` | GET `/memory/patient-training-gallery/{id}` |
| `postTrainingSessionFinish` | POST `/memory/patient/training-session-finish` |
| `postPatientImageRating` | POST `/memory/patient/image-rating` |
| `postPatientMemoryTrainingComplete` | POST `/memory/patient-training-complete` |
| `postPatientTrainingMemoryFlag` | POST `/memory/patient-training-memory/{pid}/{mid}/flag` |
| `trainingExcludeStorageKey(patientId)` | **local/session key only** — not API |

## `frontend/src/component/PatientTraining.js`

Orchestration: **`loadGallery`** → `fetchPatientTrainingGallery`; **`finishSession`** → `postTrainingSessionFinish`; stars → `postPatientImageRating`; flag modal → `postPatientTrainingMemoryFlag`.

## `frontend/src/component/PatientSessionCheckIn.js`

Exports onboarding keys/helpers:

- `patientCheckInEverKey`
- `patientWellnessEverKey`
- `preservePatientCheckInAcrossLogoutClear()` — localStorage restore after logout pattern
