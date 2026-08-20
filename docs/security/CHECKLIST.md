# Security Hardening — Portfolio — Checklist & time log

## Phases

### Phase 1 — Re-verify external resource inventory
- [x] Re-check `index.html`, `jobmatch.html`, `factory-costs-details.html`,
      `tableau.html`, `weather.html`, `sql.html`, `projects.html` for external
      resources and inline styles (confirmed the 2026-08-19 inventory still holds —
      same 2 font domains, same 2 iframe domains, no inline/external scripts, no
      `fetch()`). Also found 2 `<link rel="preconnect">` tags per page (Google Fonts)
      not in the original inventory — added `connect-src` to keep them working.
- [x] **New finding, not in the charter:** `bramvel/` is deployed as part of this
      same Netlify site (real pages under `bramvel/EATP-00X/index.html`) and loads 3
      external CDN scripts (echarts, floating-ui, lucide from `cdn.jsdelivr.net`). A
      site-wide CSP would have broken it. Scoped the CSP to the 7 portfolio pages by
      exact path instead of a `/*` glob — bramvel keeps working, untouched, still out
      of scope per the charter.

### Phase 2 — Write headers
- [x] `_headers` with CSP, `X-Content-Type-Options`, `Referrer-Policy`,
      `Permissions-Policy`, `X-Frame-Options`, `frame-ancestors` (via CSP).
- [x] CSP explicitly allows Google Fonts (style/font/connect), PowerBI iframe,
      Tableau iframe; denies the rest by default.

### Phase 3 — Verify & close
- [x] Local check with a throwaway mimic server first (exact-path + `/*` matching),
      then **installed Netlify CLI (Kevin approved) and re-verified with the real
      `netlify dev` engine** — same result confirmed for real: all 7 portfolio pages
      get the full CSP + universal headers, `bramvel/` (including a nested page) gets
      only the safe universal headers, no CSP. Also confirmed local assets
      (`assets/css/*.css`, `assets/js/*.js`) still load fine under `script-src 'self'`.
      **Still not done:** a real browser visual check on the live Netlify deploy
      (PowerBI/Tableau iframes actually rendering, devtools console clean of CSP
      violations) — `netlify dev` proves the headers are correct, not that a real
      browser is happy with every embed; recommend Kevin do one quick look after
      deploying.
- [x] Session notes written below.
- [x] Commit to git — one commit, clear message.

## Time log
| Session date | Phase | Elapsed | Notes |
|--------------|-------|---------|-------|
| 2026-08-19 | 1 — Re-verify inventory | ~10 min | Found the bramvel collateral-damage risk and the preconnect tags. |
| 2026-08-19 | 2 — Write headers | ~10 min | |
| 2026-08-19 | 3 — Verify & close | ~10 min | |

**Total project time:** ~30 min

## Session notes
Scoped the CSP to the 7 portfolio pages by exact path (not `/*`) specifically to
avoid breaking `bramvel/`, which is deployed under this same Netlify site and loads
3rd-party CDN scripts — this wasn't anticipated in the charter and would have been a
real regression if missed. Added `connect-src` to cover the Google Fonts `preconnect`
hints found during re-verification (not in the original inventory, low-stakes but
cheap to include correctly).

Verified with the real Netlify CLI (`netlify dev`), not just a mimic — Kevin approved
installing it mid-session specifically to close this gap. One thing still not
verified: a real browser rendering the live deploy (PowerBI/Tableau iframes,
devtools console) — recommend Kevin does one quick check after deploying.
