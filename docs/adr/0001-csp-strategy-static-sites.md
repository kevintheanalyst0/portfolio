# ADR-0001 — CSP strategy for static single-page sites (Portfolio & Snippets)

- **Status:** Accepted
- **Date:** 2026-08-19
- **Context:** Both `portfolio` and `snippets` are static, backend-less sites where the
  same CSP tradeoff shows up independently: they rely on inline styling (`portfolio`:
  many `style="..."` attributes across several pages; `snippets`: a single-file HTML app
  with its CSS inline too) rather than only external stylesheets. Writing this decision
  twice, independently, in two unrelated repos would have been redundant analysis for
  the same underlying question — hence one shared ADR, duplicated verbatim in both
  repos (they're independent repos with no shared build, so a cross-repo reference
  mechanism isn't worth building for a 20-line doc).
  - **Correction, 2026-08-19 (Snippets EATP session):** this ADR originally assumed
    "neither site has inline `<script>` blocks." That was true for Portfolio but wrong
    for Snippets — `snippets.html` is genuinely "a single-file HTML app" per its own
    README, and its entire application logic (auth, CRUD, drag-reorder) is one inline
    `<script>` block. `script-src 'self'` alone would have broken the whole app; see
    the Snippets-specific note below for how this was actually handled.
- **Decision:**
  - `script-src 'self'` — no `unsafe-inline`. Portfolio has no inline `<script>` blocks,
    so this applies with zero exceptions there. Snippets does have one (see its
    dedicated note below); if any site adds a new inline script, prefer a hash-based
    allowance (proven workable below) over loosening to `'unsafe-inline'`.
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
  - **Snippets-specific note (CDN script):** unlike Portfolio, Snippets loads
    `supabase-js` from the jsdelivr CDN (`docs/security/CHARTER.md` SEC-10/SEC-16).
    That requires one additional `script-src` origin beyond `'self'` — a separate,
    necessary exception for a CDN dependency, not a loosening of the `unsafe-inline`
    decision this ADR is about.
  - **Snippets-specific note (inline app script):** `snippets.html`'s entire app logic
    is one inline `<script>` block. Rather than add `'unsafe-inline'` to `script-src`
    (which would let ANY injected inline script run, not just this one), the block is
    allowed by a **SHA-256 content hash** (`script-src ... 'sha256-<hash>'`) — CSP's
    hash-source mechanism, computed once against the exact literal script content
    (`sha256sum` of the bytes between `<script>` and `</script>`, base64-encoded).
    This is strictly more restrictive than `'unsafe-inline'`: an attacker who manages
    to inject a *different* inline script (e.g. via a stored-XSS bug elsewhere) still
    gets blocked, since only this exact, unchanging content matches the hash.
    **Tradeoff:** the hash is fragile — any future edit to that script block, even one
    byte of whitespace, changes its hash and the CSP will silently block the whole
    app's JS until the hash in `_headers` is regenerated. See
    `docs/security/CHECKLIST.md` for the regeneration command.
- **Alternatives considered:**
  - **Refactor all inline styles into external stylesheets first, then ship a strict
    CSP with no `unsafe-inline` at all** — rejected for now: real effort across
    multiple files in both repos for a security gain that's meaningfully smaller than
    the `script-src` tightening already achieved (no `unsafe-inline` on `script-src`
    on either site — Portfolio has zero inline scripts, Snippets' one is hash-pinned).
    Worth doing eventually, not blocking this hardening pass.
  - **Nonce- or hash-based `style-src`** — rejected: both sites are pure static HTML
    with no server-side templating step to inject a per-request nonce, and hashing
    every inline style block by hand across many pages is high-maintenance for the
    marginal gain over `'unsafe-inline'` given CSS-only impact. This reasoning does
    **not** extend to Snippets' `script-src`, though: there it's exactly one static
    block in one file (not many scattered attributes across many pages), and script
    execution is a much higher-impact target than CSS — so the one-time cost of a hash
    was worth it there specifically. See the Snippets-specific note above.
