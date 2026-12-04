# Five Fields in 2D

A notebook-style page that tests, in 2D simulation, the layered plasticity direction proposed in the
perspective *Plastic Robots* (V.S. with Claude, December 2026): a slow prior, a leaky fast adapter, a
persistent state, and a gate that decides when to learn.

The page is a plan with live simulations. Stages, baselines, and what counts as a whiff of evidence or a
kill are written on the page before results.

| Path | What it is |
| --- | --- |
| `site/index.html` | The notebook page (deployed to GitHub Pages by `.github/workflows/pages.yml`) |
| `site/sims/` | One plain-JavaScript file per simulation |
| `site/lib/nb.js` | Shared helpers: sliders, strip charts, seeded RNG |
| `tools/probe_adapter.js` | Headless check of Sim 1 using the page's own model code (Playwright) |

Local preview: `cd site && python3 -m http.server`, then open http://localhost:8000.
