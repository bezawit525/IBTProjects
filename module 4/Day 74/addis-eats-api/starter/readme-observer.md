# Observer Peer-Check Instructions for README

Ask someone unfamiliar with the codebase to follow ONLY your `README.md` without verbal hints:
1. Run `cp .env.example .env` and set secrets.
2. Run `npm install && npm run seed && npm test`.
3. Export docs with `npm run docs:export`.
4. Flag any step where they had to read source code to proceed; fix `README.md` quietly until zero verbal hints are needed.
