# Kevin Castillo — Portfolio

Live site: https://kevincastilloportfolio.netlify.app

Plain HTML, CSS and JavaScript, no build step, deployed on Netlify. Replaced the old dashboard site on 2026-12-09; the old pages redirect to the new ones (`_redirects`) and stay in git history.
`bramvel/` is the live Bramvel demo: gitignored here (its source is https://github.com/kevintheanalyst0/bramvel) but deployed with the site.

Built on 2026-12-08 after the audit of the carousel mockup. Goal number one: get Kevin hired; standing out comes second.

## Structure
- `index.html`: one page, eight stops (home, Bramvel, Cost Control Tower, Automations, Toolbox, 8 more, Experience, Contact).
- `js/boot.js`: picks the mode before anything heavy loads. Phones (under 820 px), reduced motion and no WebGL get the static page: same text, one column, a still of each scene (`img/*.webp`). `?3d` and `?static` force a mode.
- `js/world.js`: the 3D island. Static scenery is merged into one draw call per material look (806 → about 200 draw calls). Smoke is one instanced mesh and embers and leaves are point clouds. A focus shader washes out the zones that are not on screen.
- `cases/`: Bramvel, Cost Control Tower (with an ECharts recreation on made-up data, `js/tower-chart.js`) and Automations.
- `_headers`: CSP without inline scripts (ADR-0001). three.js and ECharts come from cdn.jsdelivr.net at pinned versions.
- `cv/Kevin_Castillo_CV.pdf`: the English CV (fixed 2026-12-09). When the CV changes, copy `D:\Descargas\CV´s\Kevin_Castillo_CV_Data_Analyst.pdf` here.

## Content rules kept
- Cost Control Tower: built solo during the internship (the cost teams supplied data and used it; nobody else built any part). Audi appears only in the experience list.
- No Rove. No "shop floor".
- Bramvel says fictional retailer and synthetic data.
- Automations are demos on sample data, not client work.

## Pending
- The CV still says "5 case studies plus a 27-project platform" and "Morelia, Mexico"; the site is live now, so the CV should catch up.
- No LinkedIn on the site: Kevin barely uses it (decided 2026-12-09). `cv/Kevin_Castillo_CV.pdf` is the fixed English CV (2026-12-09).
- Bramvel live demo: the inventory card that read "SKUs Needing Reorder Now: 23,621" now reads "Series Below Reorder Point" with a note that the synthetic snapshot starts low (changed in the Portfolio copy, the static export and `projects/EATP-019/app/static/index.html`; not committed in the Bramvel repo). The real fix is a better starting stock in the generator.
- Optional: self-host three.js and ECharts instead of the CDN.
- Real fps on Kevin's laptop with the tab in front.
