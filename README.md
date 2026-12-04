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
| `site/sims/adapter_model.js` | Sim 1 model, shared by the page and the sweeps |
| `tools/stage1.js` | Stage 1 sweeps (Node, no browser): `node tools/stage1.js` writes `site/data/stage1.json` |
| `tools/stage1_html.js` | Prints the Stage 1 table rows and figure from the JSON |

Local preview: `cd site && python3 -m http.server`, then open http://localhost:8000.
