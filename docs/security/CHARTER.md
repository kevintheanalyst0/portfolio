# Security Hardening — Portfolio

## Objective
Add explicit, restrictive HTTP security headers on Netlify (this site has none today —
verified, no `netlify.toml`/`_headers` exists at the repo root) and confirm the exact,
small set of external resources the site legitimately depends on, so the CSP allows
exactly those and nothing else.

## Problems solved
Part of the cross-repo **Security Hardening initiative** (Notion, 2026-08-19; SEC-#
ids shared across Portfolio/Career Radar/Snippets):
- **SEC-1** (Kevin) — configure security headers in Netlify: CSP,
  `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors`.
- **SEC-2** (Kevin) — review external links/resources.
- **SEC-18** (AI, shared with Snippets) — see `docs/adr/0001-csp-strategy-static-sites.md`.

## Context to load  (read ONLY these this session)
| File | Why |
|------|-----|
| `CLAUDE.md` | Operating rules (always). |
| `docs/adr/0001-csp-strategy-static-sites.md` | The CSP tradeoff this project must follow (inline `style="..."` usage vs. `unsafe-inline`). |
| `index.html`, `jobmatch.html`, `factory-costs-details.html`, `tableau.html`, `weather.html`, `sql.html`, `projects.html` | The pages whose external resources and inline styles the CSP must cover — already inventoried below, but re-verify against the live files before writing the policy. |

**Already inventoried (2026-08-19 audit) — verify still accurate, don't re-derive from scratch:**
- External resources: Google Fonts (`fonts.googleapis.com`, `fonts.gstatic.com`);
  `<iframe>` embeds of `app.powerbi.com` (`factory-costs-details.html`, `weather.html`)
  and `public.tableau.com` (`tableau.html`). No third-party `<script>` tags, no `fetch()`
  to external APIs in the site's own JS.
- Inline `style="..."` attributes exist across several pages (14 in `index.html`, 8 in
  `factory-costs-details.html`/`jobmatch.html`) — this drives the `style-src` decision
  in ADR-0001.
- No inline `<script>` blocks found — `script-src 'self'` (no `unsafe-inline`) should be
  viable without refactoring.

## Dependencies
- **Projects:** none.
- **Libraries:** none — this is Netlify config + a possible `netlify.toml`/`_headers`
  file, no code dependency.

## Scope
**In:**
- `netlify.toml` (or `_headers`) with CSP, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors`.
- CSP must explicitly allow: Google Fonts (style/font), PowerBI iframe, Tableau iframe;
  deny everything else by default.
- Re-verify the external-resource inventory above against the live files before
  finalizing (pages may have changed since the audit).

**Out:**
- Authentication or rate limiting — not applicable, this remains a static site with no
  backend.
- Refactoring inline styles out of the HTML — that's a design/maintainability call, not
  a security requirement (see ADR-0001); only revisit if Kevin asks separately.

## Key design decisions & constraints
- Follow ADR-0001 for the `style-src 'unsafe-inline'` tradeoff — don't silently tighten
  or loosen it without updating that ADR.
- `frame-ancestors`: this site doesn't need to be embedded by others — prefer `'none'`
  unless Kevin says otherwise.

## Definition of Done
- [ ] Headers live and verified (e.g. via Netlify's deploy preview + browser devtools
      or `curl -I`).
- [ ] PowerBI/Tableau iframes and Google Fonts still render correctly after CSP is
      applied — live-verified, not just "should work".
- [ ] Checklist ticked, time logged.
- [ ] Session notes written.
- [ ] Committed to git.

## Estimated time
~30–60 min.

## Open questions for Kevin
- ¿`frame-ancestors 'none'` está bien, o necesitas que el sitio pueda embeberse en
  algún otro lugar (ej. un iframe dentro de otro proyecto tuyo)?
