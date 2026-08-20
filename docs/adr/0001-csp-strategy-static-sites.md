# ADR-0001 — CSP strategy for static single-page sites (Portfolio & Snippets)

- **Status:** Accepted
- **Date:** 2026-08-19
- **Context:** Both `portfolio` and `snippets` are static, backend-less sites where the
  same CSP tradeoff shows up independently: they rely on inline styling (`portfolio`:
  many `style="..."` attributes across several pages; `snippets`: a single-file HTML app
  with its CSS likely inline too) rather than only external stylesheets. Neither repo
  has any inline `<script>` blocks, so `script-src` can be strict without a tradeoff.
  Writing this decision twice, independently, in two unrelated repos would have been
  redundant analysis for the same underlying question — hence one shared ADR,
  duplicated verbatim in both repos (they're independent repos with no shared build, so
  a cross-repo reference mechanism isn't worth building for a 20-line doc).
- **Decision:**
  - `script-src 'self'` — no `unsafe-inline`, no exceptions. Neither site has inline
    `<script>` blocks today; if one is ever added, prefer moving it to an external file
    or a nonce/hash over loosening this directive.
  - `style-src 'self' 'unsafe-inline'` (plus any external font/style origin the site
    actually uses, e.g. `fonts.googleapis.com` for Portfolio) — inline styles are
    accepted as a known, bounded tradeoff rather than forcing a refactor of every
    `style="..."` attribute across multiple HTML pages just to satisfy the CSP. This is
    lower-risk than `unsafe-inline` on `script-src` because CSS alone cannot execute
    arbitrary JS or exfiltrate data the way injected script can.
  - `frame-ancestors`: `'none'` by default on both, unless a specific project needs to
    be embeddable (documented per-repo in that repo's own charter if so).
  - `object-src 'none'`; `base-uri 'self'` on both, as cheap defaults with no known
    tradeoff.
- **Consequences:**
  - A future XSS-style injection that manages to insert a `style` attribute (e.g. via
    an unsanitized user-controlled field) is **not** blocked by this CSP — accepted
    risk, scoped to CSS-only impact, not code execution.
  - If either site later refactors away from inline styles entirely, tighten
    `style-src` to drop `'unsafe-inline'` and update this ADR in that repo (the two
    repos are independent — a refactor in one doesn't obligate a change in the other,
    but revisit this doc if it happens, since the shared rationale would then be stale
    for that repo).
- **Alternatives considered:**
  - **Refactor all inline styles into external stylesheets first, then ship a strict
    CSP with no `unsafe-inline` at all** — rejected for now: real effort across
    multiple files in both repos for a security gain that's meaningfully smaller than
    the `script-src` tightening already achieved for free (no inline scripts exist).
    Worth doing eventually, not blocking this hardening pass.
  - **Nonce- or hash-based `style-src`** — rejected: both sites are pure static HTML
    with no server-side templating step to inject a per-request nonce, and hashing
    every inline style block by hand across many pages is high-maintenance for the
    marginal gain over `'unsafe-inline'` given CSS-only impact.
