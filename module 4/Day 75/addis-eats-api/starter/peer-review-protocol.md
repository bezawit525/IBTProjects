# Capstone Peer-Review Protocol

## The Silence Rule
1. During peer README verification or live demo review (`5` minutes max), the author **stays silent** and gives zero verbal hints.
2. If the reviewer stalls on a setup step, missing env key, ambiguous endpoint payload, or confusing doc wording, note it immediately and fix the artifact (`README.md`, `demo.md`, `.env.example`, or `openapi.json`) after the timer stops.

## Review Flow
1. **Cold Setup Check (`3` min):** Follow `README.md` alone (`cp .env.example .env`, `npm run seed`, `npm run docs:export`, `npm test`).
2. **Demo Observation (`5` min):** Watch all 8 steps of `demo.md` (with fallback plan if external dependencies fail).
3. **Follow-Up Q&A (`3` min):** Probe one decision in `DESIGN.md` Section 6, one entry in `GAPS.md`, and one failure path from `SECURITY.md`.
4. **Score & Debrief (`2` min):** Fill `rubric.md` & `evidence-sheet.md` strictly from observed artifacts and outputs.
