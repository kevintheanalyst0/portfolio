# CLAUDE.md — Operating Contract for Claude Code

> Read this in full at the start of every session in this repo. This repo does not use
> the full EATP methodology (it's a single small static site, not proportional to
> ROADMAP/multi-ADR overhead) — it keeps only the parts that pull their weight: a
> written plan before building, explicit scope, and a Definition of Done.

## 0. Nota para Kevin (español)

Para trabajar en el proyecto de seguridad, escribe algo como:

> **"Trabajemos en el hardening de seguridad"**

Claude Code lee `docs/security/CHARTER.md`, te devuelve un plan + tiempo estimado, y
**espera tu "sigue" antes de tocar código.** Conversación en español, repo/código en
inglés.

## 1. Golden rules
1. **Plan first, build after "sigue".** Never start editing on the first message.
2. **No subagents / Task tool / parallel delegation.**
3. **Repo and code in English; conversation with Kevin in Spanish.**
4. **Never commit secrets.** This site has none today (static, no backend) — keep it
   that way; flag it immediately if that ever changes.
5. **Decide technical details yourself** (which CSP directive syntax, file layout);
   **ask Kevin only about things a non-developer can judge** (e.g. "¿te parece bien
   bloquear iframes de terceros que no sean PowerBI/Tableau?").
6. **Track progress** in `docs/security/CHECKLIST.md` — tick `[ ]` → `[x]` live, log
   time.
7. **Commit on close**, one commit, clear message (e.g. `security: add Netlify
   security headers + CSP`). A project isn't done until it's committed.

## 2. Session protocol
1. Read `docs/security/CHARTER.md` in full.
2. Load only the files it lists under "Context to load".
3. Return a short plan (qué vas a construir, fases, tiempo estimado, qué necesitas de
   Kevin) and **wait for "sigue"**.
4. Build in phases, confirming between them.
5. Close: tick the checklist, write session notes, commit.
