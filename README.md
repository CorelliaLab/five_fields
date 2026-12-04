# Five Fields in 2D

A notebook-style page that tests, in 2D simulation, the layered plasticity direction proposed in the
perspective *Plastic Robots* (Von Simmons with Claude, December 2026; source, PDF and reference audit in [`survey/`](survey/)): a slow prior, a leaky fast adapter, a
persistent state, and a gate that decides when to learn.

The page is a plan with live simulations. Stages, baselines, and what counts as a whiff of evidence or a
kill are written on the page before results.

| Path | What it is |
| --- | --- |
| `PERSPECTIVE.md` | **Agents: start here.** The whole perspective as plain text, generated from the page by `tools/page_to_md.py` (do not edit by hand) |
| `OPEN_PERSPECTIVE_TEMPLATE.md` | How to make an interactive Open Perspective like this one (agents: read first; copy it and `template/` into every new perspective) |
| `template/` | Starter kit: page skeleton, styles, helpers, demo sim and runner, Pages workflow |
| `site/index.html` | The notebook page (deployed to GitHub Pages by `.github/workflows/pages.yml`) |
| `site/sims/` | One plain-JavaScript file per simulation |
| `site/lib/nb.js` | Shared helpers: sliders, strip charts, seeded RNG |
| `site/sims/adapter_model.js` | Sim 1 model, shared by the page and the sweeps |
| `tools/stage1.js` | Stage 1 sweeps (Node, no browser): `node tools/stage1.js` writes `site/data/stage1.json` |
| `tools/stage1_html.js` | Prints the Stage 1 table rows and figure from the JSON |
| `tools/stage2.js`, `stage3.js`, `stage2c.js`, `stage5.js`, `stage6.js` | Later stages' sweeps; each writes its JSON to `site/data/` |
| `site/sims/context_model.js`, `forage_model.js`, `regimes_model.js` | Models for Sims 2, 3 and 6 |
| `survey/` | The perspective *Plastic Robots*: LaTeX source, bibliography, PDF, reference checker and audit |

Local preview: `cd site && python3 -m http.server`, then open http://localhost:8000.
