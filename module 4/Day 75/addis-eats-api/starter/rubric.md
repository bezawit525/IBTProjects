# Module 4 Capstone Assessment Rubric

| # | Criterion | Weight | Pass | Strong Pass |
|---|---|---|---|---|
| 1 | **Design & Data Modeling** (`DESIGN.md`, ER diagram, ADRs, honest `GAPS.md`) | **15%** | Valid ER & endpoint table, 5+ ADRs with consequences | Zero divergence left in Section 7; clear, concise invariants & honest refused decisions |
| 2 | **Correctness, State & Contracts** (`Page<T>`, integer `*Santim`, `unitPriceSantim`, `TRANSITIONS`) | **20%** | Core routes work; tests cover main paths | Uniform `Page<T>`, 25-pair state machine verified (6 pass / 19 `409`), immutable price snapshot |
| 3 | **Security & Authorization** (`scripts/authz-matrix.sh`, `attack.sh`, `SECURITY.md`) | **20%** | Guards & policies enforced; baseline tests pass | 45/45 AuthZ cells pass, 13/13 attacks blocked, dated `SECURITY.md` entries |
| 4 | **Cross-Cutting, Async & Real-Time** (`reqId` logs, redaction, WS rooms, queued jobs) | **20%** | Structured JSON logs & async job handler work | End-to-end `reqId` HTTP -> queue completion trace, zero JWT/phone/raw-email leaks, targeted WS room isolation |
| 5 | **Documentation & Demo Readiness** (`README.md`, `openapi.json`, `demo.md`, Postman) | **15%** | Server boots; OpenAPI + collection run cleanly | Observer follows `README.md` without hints, `docs:export` works portless, 5-minute `demo.md` executes cleanly |
| 6 | **Code Cleanliness & Engineering Hygiene** (`AUDIT.md`, lint, `REFLECTION.md`) | **10%** | Clean build & lint | Zero `process.env` reads outside config, zero console logs, thoughtful `REFLECTION.md` |
