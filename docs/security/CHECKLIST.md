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
- [x] Local check: wrote a throwaway server that mimics Netlify's `_headers` path
      matching (exact path + `/*` catch-all) and curl-verified every one of the 7
      portfolio pages gets the full CSP + universal headers, while `bramvel/` pages
      (including a nested one) get only the safe universal headers, no CSP.
      **Not done:** an actual Netlify deploy-preview check (no Netlify CLI installed,
      didn't install one without asking first) — Kevin should do a final visual check
      after deploying that PowerBI/Tableau iframes and fonts render correctly in a
      real browser, since a local mimic can't catch everything a real CSP-enforcing
      browser would.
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

Verified locally via a mimic of Netlify's header-matching rules, not a real Netlify
deploy — recommend Kevin does one quick visual check after deploying (PowerBI/Tableau
iframes + fonts render, browser devtools shows no CSP console errors) since that's
the one thing this session couldn't fully verify without deploying or installing
tooling.
