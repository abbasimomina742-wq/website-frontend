# Python (SQLAlchemy) + database queries — reference

Ye document **real backend code** aur uske neeche **conceptual SQL** (jaisa PostgreSQL / SQLite pe compile hota hai) dikhata hai. Poora ORM trace har helper (`_eligible_memories_query` waghera) yahan paste nahi — un helpers ke liye `routers/memory.py` me search karo.

**DB engine:** `fyp-backend-main/database.py` → **SQLAlchemy** + **`create_engine(...)`** URL (project me abhi PostgreSQL example hai; production me apna DSN).

---

## 1) Caretaker → patient access (`utils/caretaker_patient_access.py`)

Yeh helpers **zyada tar routes** me reuse hote hain (roster, memories, quiz caretaker routes).

**Python:**

```21:34:fyp-backend-main/utils/caretaker_patient_access.py
    p = db.query(models.Patient).filter(models.Patient.id == patient_id).first()
    if not p:
        return False
    if (p.caretaker_email or "").strip().casefold() == el:
        return True
    link = (
        db.query(models.PatientCaretakerShare.id)
        .filter(
            models.PatientCaretakerShare.patient_id == patient_id,
            func.lower(models.PatientCaretakerShare.delegate_email) == el,
        )
        .first()
    )
    return link is not None
```

```54:72:fyp-backend-main/utils/caretaker_patient_access.py
def patient_ids_accessible_to_caretaker(db: Session, caretaker_email: str) -> List[int]:
    """Primary-owned patients plus any patient shared with this caretaker."""
    e = (caretaker_email or "").strip()
    if not e:
        return []
    owned = (
        db.query(models.Patient.id)
        .filter(func.lower(models.Patient.caretaker_email) == e.casefold())
        .all()
    )
    ids: Set[int] = {int(r[0]) for r in owned}
    delegated = (
        db.query(models.PatientCaretakerShare.patient_id)
        .filter(func.lower(models.PatientCaretakerShare.delegate_email) == e.casefold())
        .all()
    )
    for r in delegated:
        ids.add(int(r[0]))
    return list(ids)
```

**Rough SQL idea:**

```sql
-- Primary owner check
SELECT * FROM patients WHERE id = :patient_id LIMIT 1;

-- Co-caretaker link
SELECT id FROM patient_caretaker_shares
 WHERE patient_id = :patient_id AND lower(delegate_email) = lower(:email)
 LIMIT 1;

-- All patient IDs this caretaker may see
SELECT id FROM patients WHERE lower(caretaker_email) = lower(:email);
SELECT patient_id FROM patient_caretaker_shares WHERE lower(delegate_email) = lower(:email);
```

**Tables:** `patients`, `patient_caretaker_shares`.

---

## 2) Dashboard: caretaker lookup + stats (`routers/dashboard.py`)

**Caretaker by email:**

```40:48:fyp-backend-main/routers/dashboard.py
def _get_caretaker_or_404(db: DBSession, email: str) -> models.Caretaker:
    caretaker = (
        db.query(models.Caretaker)
        .filter(models.Caretaker.email == email)
        .first()
    )
```

**SQL idea:** `SELECT * FROM caretakers WHERE email = :email LIMIT 1;`

**Stats aggregates** (memories + sessions) — `patient_ids` pehle helper se aate hain:

```68:104:fyp-backend-main/routers/dashboard.py
    total_memories = (
        db.query(func.count(models.MemoryItem.id))
        .filter(models.MemoryItem.patient_id.in_(patient_ids))
        .scalar()
        or 0
    )

    week_ago = datetime.utcnow() - timedelta(days=7)
    sessions_this_week = (
        db.query(func.count(models.Session.session_id))
        .filter(
            models.Session.patient_id.in_(patient_ids),
            models.Session.started_at >= week_ago,
        )
        .scalar()
        or 0
    )

    start_of_day = datetime.combine(date.today(), time.min)
    end_of_day = datetime.combine(date.today(), time.max)
    active_today = (
        db.query(func.count(func.distinct(models.Session.patient_id)))
        .filter(
            models.Session.patient_id.in_(patient_ids),
            models.Session.started_at >= start_of_day,
            models.Session.started_at <= end_of_day,
        )
        .scalar()
        or 0
    )

    return schemas.DashboardStats(
        totalPatients=total_patients,
        totalMemories=total_memories,
        sessionsThisWeek=sessions_this_week,
        activeToday=active_today,
    )
```

**SQL idea:**

```sql
SELECT COUNT(*) FROM memory_items WHERE patient_id IN (...);
SELECT COUNT(*) FROM sessions WHERE patient_id IN (...) AND started_at >= :week_ago;
SELECT COUNT(DISTINCT patient_id) FROM sessions WHERE ... AND started_at BETWEEN :sod AND :eod;
```

**Tables:** `memory_items`, `sessions`, (+ `patients` / `patient_caretaker_shares` via helper).

---

## 3) Dashboard: patient list + delegations (`routers/dashboard.py`)

**Owned + delegated patients:**

```205:228:fyp-backend-main/routers/dashboard.py
    owned = (
        db.query(models.Patient)
        .filter(func.lower(models.Patient.caretaker_email) == el)
        .order_by(models.Patient.id.desc())
        .all()
    )
    owned_ids = {p.id for p in owned}

    delegated_ids = [
        int(r[0])
        for r in (
            db.query(models.PatientCaretakerShare.patient_id)
            .filter(func.lower(models.PatientCaretakerShare.delegate_email) == el)
            .all()
        )
        if int(r[0]) not in owned_ids
    ]
    delegated: List[models.Patient] = []
    if delegated_ids:
        delegated = (
            db.query(models.Patient)
            .filter(models.Patient.id.in_(delegated_ids))
            .order_by(models.Patient.id.desc())
            .all()
        )
```

**List delegations with JOIN:**

```249:258:fyp-backend-main/routers/dashboard.py
    rows = (
        db.query(models.PatientCaretakerShare)
        .join(
            models.Patient,
            models.Patient.id == models.PatientCaretakerShare.patient_id,
        )
        .filter(func.lower(models.Patient.caretaker_email) == el)
        .order_by(models.PatientCaretakerShare.id.desc())
        .all()
    )
```

**SQL idea:**

```sql
SELECT * FROM patients WHERE lower(caretaker_email) = lower(:email) ORDER BY id DESC;
SELECT patient_id FROM patient_caretaker_shares WHERE lower(delegate_email) = lower(:email);
SELECT * FROM patients WHERE id IN (...);

SELECT s.* FROM patient_caretaker_shares s
 JOIN patients p ON p.id = s.patient_id
 WHERE lower(p.caretaker_email) = lower(:owner_email)
 ORDER BY s.id DESC;
```

**Tables:** `patients`, `patient_caretaker_shares`.

**INSERT co-caretaker** (`add_patient_delegation`): validation queries on `caretakers`, `patient_caretaker_shares`; phir `db.add(models.PatientCaretakerShare(...))` + `commit` → `INSERT INTO patient_caretaker_shares (...)`.

---

## 4) Auth login (`routers/auth_login.py`)

**QR:**

```21:22:fyp-backend-main/routers/auth_login.py
async def login_by_qr(payload: schemas.QRLoginRequest, db: Session = Depends(get_db)):
    patient = db.query(models.Patient).filter(models.Patient.qr_token == payload.qr_token).first()
```

**SQL:** `SELECT * FROM patients WHERE qr_token = :token LIMIT 1;`

**Caretaker email/password:**

```68:72:fyp-backend-main/routers/auth_login.py
        user = (
            db.query(models.Caretaker)
            .filter(models.Caretaker.email == email)
            .first()
        )
```

**SQL:** `SELECT * FROM caretakers WHERE email = :email LIMIT 1;`

**Patient manual (name + passcode):**

```98:101:fyp-backend-main/routers/auth_login.py
        patient = db.query(models.Patient).filter(
            func.lower(models.Patient.name) == func.lower(user_credentials.email),
            models.Patient.passcode == user_credentials.password,
        ).first()
```

**SQL:** `SELECT * FROM patients WHERE lower(name) = lower(:name) AND passcode = :pass LIMIT 1;`

---

## 5) New patient signup (`routers/auth_signup.py`)

**Validate caretaker + duplicates + INSERT patient:**

```53:121:fyp-backend-main/routers/auth_signup.py
    caretaker = (
        db.query(models.Caretaker.id)
        .filter(models.Caretaker.email == caretaker_email)
        .first()
    )
    if not caretaker:
        raise HTTPException(status_code=404, detail="Caretaker not found")

    # 2. Duplicate-name check (scoped to this caretaker)
    duplicate_name = (
        db.query(models.Patient.id)
        .filter(
            models.Patient.name == name,
            models.Patient.caretaker_email == caretaker_email,
        )
        .first()
    )
    if duplicate_name:
        raise HTTPException(
            status_code=400,
            detail="A patient with this name already exists for this caretaker",
        )

    # 3. login_id must be globally unique (it's how the patient logs in)
    if login_id:
        login_id = login_id.strip()
        existing_login = (
            db.query(models.Patient.id)
            .filter(models.Patient.login_id == login_id)
            .first()
        )
        if existing_login:
            raise HTTPException(
                status_code=400,
                detail="This Patient ID is already taken. Choose a different one.",
            )

    # 4. Photo storage (write only on success path)
    photo_path = _save_profile_photo(profile_photo)
    if profile_photo and profile_photo.filename and photo_path:
        contents = await profile_photo.read()
        with open(media_path(photo_path), "wb") as f:
            f.write(contents)

    # 5. QR secret for the patient's quick-login
    qr_secret = f"PAT_LOGIN_{uuid.uuid4().hex}"

    # 6. Persist
    try:
        new_patient = models.Patient(
            name=name,
            relation=relation,
            age=age or 0,
            profession=profession,
            dob=dob,
            location=location,
            login_id=login_id or None,
            passcode=passcode,
            medical_info=medicalInfo,
            interests=interests,
            sub_interests=subInterests,
            gender=(gender.strip() if gender and str(gender).strip() else None),
            caretaker_email=caretaker_email,
            qr_token=qr_secret,
            profile_photo_path=photo_path,
        )
        db.add(new_patient)
        db.commit()
        db.refresh(new_patient)
```

**SQL idea:**

```sql
SELECT id FROM caretakers WHERE email = :caretaker_email LIMIT 1;
SELECT id FROM patients WHERE name = :name AND caretaker_email = :caretaker_email LIMIT 1;
SELECT id FROM patients WHERE login_id = :login_id LIMIT 1;
INSERT INTO patients (name, ..., caretaker_email, qr_token, profile_photo_path, ...) VALUES (...);
```

**Plus:** filesystem write for photo under `static/patients/...` (QR path `/patients/{id}/qr.png` alag router se ata hai).

---

## 6) Training gallery + flags + progress (`routers/memory.py`)

**Gallery rows:** `_eligible_memories_query(db, patient_id)` se list — composite query (personal + generic + purchases + shares). Code: `grep "_eligible_memories_query" routers/memory.py`.

**Flag memory during training** — DELETE pool row + UPSERT flagged row:

```633:656:fyp-backend-main/routers/memory.py
    db.query(models.PatientQuizMemoryItem).filter(
        models.PatientQuizMemoryItem.patient_id == patient_id,
        models.PatientQuizMemoryItem.memory_item_id == memory_id,
    ).delete(synchronize_session=False)

    note = (body.patient_note or "").strip() or None
    existing = (
        db.query(models.PatientFlaggedMemory)
        .filter(
            models.PatientFlaggedMemory.patient_id == patient_id,
            models.PatientFlaggedMemory.memory_item_id == memory_id,
        )
        .first()
    )
    if existing:
        existing.patient_note = note
        row = existing
    else:
        row = models.PatientFlaggedMemory(
            patient_id=patient_id,
            memory_item_id=memory_id,
            patient_note=note,
        )
        db.add(row)
```

**SQL idea:**

```sql
DELETE FROM patient_quiz_memory_items WHERE patient_id = :pid AND memory_item_id = :mid;

SELECT * FROM patient_flagged_memories WHERE patient_id = :pid AND memory_item_id = :mid LIMIT 1;
UPDATE patient_flagged_memories SET patient_note = :note WHERE id = :id;

-- or
INSERT INTO patient_flagged_memories (patient_id, memory_item_id, patient_note) VALUES (...);
```

**Training progress:** row already loaded auth se — fields read + return (no heavy query besides auth).

```679:694:fyp-backend-main/routers/memory.py
def get_patient_training_progress(
    patient_id: int = Query(..., description="Patient id"),
    passcode: Optional[str] = Query(None),
    qr_token: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    p = _catalog_patient_auth(db, patient_id, passcode, qr_token)
    ses = int(getattr(p, "training_sessions_completed", 0) or 0)
    return schemas.PatientTrainingProgressResponse(
        wellness_intro_completed=bool(
            getattr(p, "wellness_intro_completed", False),
        ),
        training_sessions_completed=min(3, ses),
        quiz_unlocked=ses >= 3,
        memory_training_completed=bool(p.memory_training_completed),
    )
```

**SQL:** `_catalog_patient_auth` → `SELECT * FROM patients WHERE id = :id` (+ passcode/token match logic).

**Session finish:** UPDATE patient + INSERT session row:

```713:726:fyp-backend-main/routers/memory.py
    p = _catalog_patient_auth(db, payload.patient_id, payload.passcode, payload.qr_token)
    cur = int(getattr(p, "training_sessions_completed", 0) or 0)
    p.training_sessions_completed = min(3, cur + 1)
    db.add(
        models.Session(
            patient_id=p.id,
            patient_name=p.name or "",
            mode="Training session",
            duration_minutes=0,
        ),
    )
    db.commit()
    db.refresh(p)
```

**SQL idea:**

```sql
UPDATE patients SET training_sessions_completed = :new WHERE id = :id;
INSERT INTO sessions (patient_id, patient_name, mode, ...) VALUES (...);
```

**Generic image stars:** UPSERT semantics on `memory_image_ratings`:

```756:773:fyp-backend-main/routers/memory.py
    row = (
        db.query(models.MemoryImageRating)
        .filter(
            models.MemoryImageRating.patient_id == p.id,
            models.MemoryImageRating.memory_item_id == payload.memory_item_id,
        )
        .first()
    )
    if row:
        row.stars = payload.stars
    else:
        db.add(
            models.MemoryImageRating(
                patient_id=p.id,
                memory_item_id=payload.memory_item_id,
                stars=payload.stars,
            ),
        )
```

**SQL:** `SELECT ...`; `UPDATE memory_image_ratings SET stars=:s WHERE ...`; ya `INSERT INTO memory_image_ratings ...`.

---

## 7) Quiz: load + record attempt (`routers/memory.py`)

**GET quiz:** pehle `CaretakerDefinedQuiz` / questions — phir legacy pool `.query(MemoryItem)`. Short excerpt:

```840:851:fyp-backend-main/routers/memory.py
    dq = (
        db.query(models.CaretakerDefinedQuiz)
        .filter(models.CaretakerDefinedQuiz.patient_id == patient_id)
        .first()
    )
    if dq:
        questions = (
            db.query(models.CaretakerDefinedQuizQuestion)
            .filter(models.CaretakerDefinedQuizQuestion.quiz_id == dq.id)
            .order_by(models.CaretakerDefinedQuizQuestion.slot.asc())
            .all()
        )
```

**SQL idea:**

```sql
SELECT * FROM caretaker_defined_quizzes WHERE patient_id = :pid LIMIT 1;
SELECT * FROM caretaker_defined_quiz_questions WHERE quiz_id = :qid ORDER BY slot ASC;
SELECT * FROM memory_items WHERE id IN (...);  -- joins for correct label / shuffle
```

**POST record attempt:** INSERT quiz attempt row; optionally reset patient sessions:

```1007:1036:fyp-backend-main/routers/memory.py
def record_quiz_attempt_finish(
    patient_id: int,
    body: schemas.QuizAttemptRecordIn,
    passcode: Optional[str] = Query(None),
    qr_token: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """Persist quiz score; on a passing round reset training sessions so the patient
    completes gentle training again before the next quiz."""
    p = _catalog_patient_auth(db, patient_id, passcode, qr_token)
    target = max(1, int(body.target_score))
    correct = max(0, int(body.correct_count))
    wrong = max(0, int(body.wrong_count or 0))
    passed = correct >= target
    fmt = (body.quiz_format or "legacy_pool").strip()[:40] or "legacy_pool"
    row = models.PatientQuizAttempt(
        patient_id=patient_id,
        quiz_format=fmt,
        correct_count=correct,
        wrong_count=wrong,
        target_score=target,
        passed=passed,
    )
    db.add(row)
    db.flush()
    reset = False
    if passed:
        p.training_sessions_completed = 0
        reset = True
    db.commit()
```

**SQL:**

```sql
INSERT INTO patient_quiz_attempts (patient_id, quiz_format, correct_count, wrong_count, target_score, passed)
VALUES (...);
UPDATE patients SET training_sessions_completed = 0 WHERE id = :pid;  -- only if passed
```

---

## 8) Caretaker comfort flags (`routers/memory_quiz_caretaker.py`)

List flags with JOIN patient + memory:

```519:542:fyp-backend-main/routers/memory_quiz_caretaker.py
    delegated_ids = (
        db.query(models.PatientCaretakerShare.patient_id)
        .filter(func.lower(models.PatientCaretakerShare.delegate_email) == el)
    )
    rows = (
        db.query(
            models.PatientFlaggedMemory,
            models.Patient.name,
            models.MemoryItem,
        )
        .join(models.Patient, models.Patient.id == models.PatientFlaggedMemory.patient_id)
        .join(
            models.MemoryItem,
            models.MemoryItem.id == models.PatientFlaggedMemory.memory_item_id,
        )
        .filter(
            or_(
                func.lower(models.Patient.caretaker_email) == el,
                models.Patient.id.in_(delegated_ids),
            ),
        )
        .order_by(models.PatientFlaggedMemory.created_at.desc())
        .all()
    )
```

**SQL idea:** `FROM patient_flagged_memories pf JOIN patients p ... JOIN memory_items m ... WHERE (owner OR delegated access)`.

---

## Next steps (tools)

| Kaam | Command / location |
|------|-------------------|
| Saari `.query(` dhoondo | Workspace me search `db.query(` in `fyp-backend-main/routers` |
| ORM → SQL dekho | SQLAlchemy `echo=True` engine pe (debug only) ya query logging middleware |
| Table DDL | SQLite dump / PostgreSQL `\d tablename` ya `models.py` + Alembic if used |
