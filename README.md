# Kevin Castillo — Portfolio

**Live:** [kevincastilloportfolio.netlify.app](https://kevincastilloportfolio.netlify.app)

The portfolio of a Data & BI Analyst, built as a small 3D island you ride through with your scroll wheel. Each stop is one piece of work:

- **[Bramvel](https://kevincastilloportfolio.netlify.app/cases/bramvel.html)**: a 27-project analytics platform for a fictional retailer, built solo on synthetic data ([source](https://github.com/kevintheanalyst0/bramvel), [live demo](https://kevincastilloportfolio.netlify.app/bramvel/)).
- **[Cost Control Tower](https://kevincastilloportfolio.netlify.app/cases/cost-control-tower.html)**: the logistics cost BI I built on my own as a data analytics intern at an automotive plant, shown as a recreation on made-up data.
- **[Automations](https://kevincastilloportfolio.netlify.app/cases/automations.html)**: eight tested back-office automations for small businesses, on sample data.

## How it's built

- Plain HTML, CSS and JavaScript. No framework and no build step; deployed on Netlify.
- **3D island:** three.js with low-poly glTF models. Static scenery is merged into one draw call per material (from about 800 draw calls down to about 200), smoke is a single instanced mesh, and a small shader fades out the parts of the island that are not on screen. All 45 models ship as one gzip pack (2.1 MB down to 0.35 MB, one request), downloaded in parallel with three.js behind a loading screen with real progress.
- **Phones and reduced motion:** a static version with the same content and a short silent loop of each scene (about 140 KB each, loaded only when it scrolls into view), so the site stays fast and readable without WebGL.
- **Security:** a Content Security Policy with no inline scripts ([ADR 0001](docs/adr/0001-csp-strategy-static-sites.md)). three.js and ECharts are served from the site itself.

## Layout

| Path | What it holds |
|---|---|
| `index.html`, `js/boot.js`, `js/world.js` | The home page and the island |
| `cases/` | The three case studies |
| `js/tower-chart.js` | The Cost Control Tower chart (ECharts, invented numbers) |
| `models/`, `tex/` | 3D models and textures. `models/island.pack` is built from the .glb files by `tools/pack_models.py`: run it after changing any model |
| `clips/` | The scene loops for phones (recorded from the island) |
| `docs/` | Security notes and decisions |

## Contact

castillok54@gmail.com
