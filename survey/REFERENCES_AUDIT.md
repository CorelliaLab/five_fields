# Reference audit and search log

For *Plastic Robots: Five Fields That Let a Robot Change Itself, and the One Question None of Them Has Settled* (Open Perspective, December 4, 2026).

Every entry in `paper/refs.bib` carries `readstatus` and, where needed, a `verifynote`. `python3 paper/tools/check_refs.py` enforces both and prints them. This file adds where each source was read and which sentence it supports.

**Read status:**
- **full**: the whole text was read (by a web-reading helper agent of the same model, which reported verbatim quotes back).
- **partial**: a large part was read verbatim (sections listed below); anything beyond that was only machine-summarized and is not counted or quoted.
- **abstract**: the abstract or landing page only.
- **metadata**: existence and bibliographic data confirmed; the text itself was not read.

Counts: 12 full, 26 partial, 4 abstract, 2 metadata (44 entries, one of which is the template itself).

**Quotes:** every quoted phrase in the paper was returned verbatim by a reading agent. Passages that agents saw only in a machine summary were not quoted. Agents reported several cases where those summaries misreported coverage or bibliographic details; we used the verbatim text in each case.

## Online verification (December 4, 2026)

- **DOIs.** All 24 DOIs below were queried at `https://doi.org/api/handles/<DOI>` through a web-fetch helper and all are registered (`responseCode` 1), resolving to the expected publisher: 10.1109/TAC.1985.1104070 (Rohrs et al., journal version), 10.1109/MCS.2010.936292, 10.1126/scirobotics.abm6597, 10.1038/nature14422, 10.3389/fnins.2013.00276, 10.3389/fnbot.2019.00095, 10.1007/s00422-012-0471-0, 10.1162/ARTL_a_00219, 10.1098/rsif.2014.0437, 10.1007/BF00337259, 10.1038/s41586-024-07711-7, 10.1016/j.neunet.2018.07.013, 10.1016/S0893-6080(00)00032-0, 10.1073/pnas.1611835114, 10.1038/s42256-022-00452-0, 10.1016/j.inffus.2019.12.004, 10.1007/s10994-017-5666-0, 10.1016/S0893-6080(02)00044-8, 10.1038/s42256-019-0103-7, 10.3389/fnbot.2013.00013, 10.1177/1059712316666331, 10.4249/scholarpedia.1569, 10.1016/j.tics.2016.05.004, 10.1016/j.tics.2020.09.004 (the last is Hadsell et al. 2020, checked but not cited in the final text).
- **Not registry-checked:** 10.1016/j.neunet.2010.07.012 (Sandamirskaya & Schöner 2010, carried over from the companion perspective) and 10.1109/TAFFC.2019.2908162 (Cañamero 2019, taken from the repository record).
- **URLs:** every arXiv, proceedings and repository URL in `refs.bib` was opened by a reading agent in this session, except the RSS 2021 proceedings page for RMA (title seen in search results only).
- **`check_refs.py --online` was not run**: the build container's own outbound requests to doi.org, arXiv and Crossref were refused by its network policy, so the registry check above was done through the web-fetch helper instead. Run `--online` from any normal machine to repeat it deterministically.
- **Could not verify:** the Science Robotics version of the TRI LBM paper (the journal page was blocked; the project page links it as Science Robotics, 2026, vol. 11, issue 113). We cite the arXiv version.

## Per-reference table

| Key | Status | Read at | Supports (in the paper) |
|---|---|---|---|
| perspectivetemplate | full | slugbot repo clone | format |
| anderson2005 | full | scispace PDF of Commun. Inf. Syst. 5(1) | MIT rule "unpredictable"; bursting, "set-point control and adaptation are incompatible"; remedies (safe adaptive control, multiple models) |
| rohrs1983 | full | MIT DSpace LIDS-P-1302 | unmodeled dynamics; parameter drift; "cannot be used with confidence" |
| dydek2010 | abstract | MIT DSpace record | X-15-3 MH-96 "might have led to the instability" |
| astrom2020slides | full | LTH course slides (2020) | "brave era" quote; X-15 crash 1967 |
| oconnell2022 | partial (abstract–Results start) | arXiv 2205.06908 | 12 min of data; 42% vs L1; persistent-excitation limitation of prior methods |
| kumar2021rma | full (main text) | arXiv 2107.04034 | adaptation "in fractions of a second"; 3–5 min infeasible; exteroception missing |
| nagabandi2019 | partial (Secs 1–6.3) | arXiv 1803.11347 | meta-learned online adaptation; ~30 min data per terrain |
| cully2015 | full (main text) | arXiv 1407.3501 | ~1 min / 8 trials; two-week map; Bayesian optimization in raw space fails |
| amari1977 | full | RIKEN PDF | neural-field foundations |
| sandamirskaya2013 | partial (abstract, Secs 1–2.1) | Frontiers | "adaptation, and learning emerge from neuronal dynamics"; learning as open question |
| sandamirskaya2010 | partial | (companion perspective) | condition of satisfaction sequencing |
| tekulve2019 | partial (Secs 1–3) | PMC | dynamic Hebbian rule; serial order learned online |
| richter2012 | full | INI Bochum PDF | "a new decision at every time step" critique |
| kazerounian2012 | full | arXiv 1210.3569 | memory trace "insufficient"; no reward learning in DFT |
| hauser2011 | partial (Secs 1–3 start) | ZHAW PDF | "learning some static, linear weights"; no bounds |
| muller2017 | partial (Secs 1–3.2.4) | PhilArchive | "rarely computational" |
| nakajima2014 | partial (most of main text) | arXiv 1406.4929 | soft-body short-term memory; ESN comparison; fading memory |
| floreano2000 | metadata (companion AROB paper read in full) | EPFL Infoscience 63909 | evolved Hebbian rules; "quickly generating stable behaviors" (quote is from the AROB companion) |
| soltoggio2018 | partial (Secs I–III.B) | ar5iv 1703.10371 | always-on plasticity forgets; costly search; "slow progress ... not completely understood" |
| miconi2018 | abstract | arXiv 1804.02464 | trainable plasticity coefficients |
| miconi2019 | partial (main text) | arXiv 2002.10585 | modest gains; Hebbian/reward interference; multiple neuromodulators |
| najarro2020 | partial (main text) | arXiv 2007.02686 | unseen damage solved; worse on seen; "diverse set of morphologies" |
| leung2025 | full | arXiv 2503.12406 | real-robot zero-shot damage; "weight divergence" |
| kirkpatrick2017 | abstract | arXiv 1612.00796 | EWC quote |
| dohare2024 | partial (arXiv v3, Secs 1–4) | arXiv 2306.13812 | loss of plasticity; dead units, weight growth; Adam/dropout worse; selective re-init |
| kudithipudi2022 | partial (abstract, key features, mechanisms) | author PDF | six features; "rewriting memory areas" |
| lesort2020 | partial (Secs 1–3) | ar5iv 1907.00182 | "in simulation or with static datasets" |
| kumaran2016 | partial | Stanford PDF | fast/slow systems, replay; open question on what to replay |
| grossberg2013 | partial | Scholarpedia | stability–plasticity dilemma; forgetting good for motor maps |
| doya2002 | metadata | Crossref via Wikipedia; mapping from secondary sources | neuromodulator → meta-parameter hypothesis (secondary) |
| lee2024neuromod | partial | arXiv 2408.08446 | tabular-only test; "potentially overly simplistic" |
| moerland2018 | partial (~36%) | arXiv 1705.05172 | meta-learning function; teaching signal "limited"; "no framework" |
| mandamasio2019 | abstract | Nature MI | "whose goals?"; homeostasis as motivation |
| canamero2019 | partial (Secs 1–5.1 start) | Hertfordshire repository | neuromodulation framework; "increasing the plasticity and flexibility"; "underspecified" |
| lewis2016 | partial | Hertfordshire repository | pleasure modulates perception/action selection, not learning |
| krichmar2013 | full | PMC | value "need not be reward-based"; credit assignment |
| savery2020 | full | arXiv 2007.14838 | one baseline comparison; complexity not better; no long-term studies |
| tri2025lbm | partial (abstract–Sec 3.1) + project page full | arXiv 2507.05331; TRI project page | 1,700 h / 500+ tasks; 3–5× less data; no consistent gain without fine-tuning; 2/5 real tasks; normalization; forgetting open |
| pi2025star | partial (Secs I–V) | arXiv 2511.14759 | learning from deployment in iterated batches; corrections not enough |
| gemini2025robotics | partial (Secs 1–2) | arXiv 2503.20020 | 100 demos; in-context with 10 |
| liu2026resistant | partial (abstract, Sec 1) | arXiv 2603.03818 | "surprisingly resistant"; ~2% replay |
| zhu2026realcl | partial (Secs I–III.A) | arXiv 2605.26820 | real-robot sequential fine-tuning forgets; sim benchmarks lack heterogeneity |
| zeng2026crlvla | partial | arXiv 2602.03445 | stability–plasticity "a formidable challenge" |

## Search terms (December 4, 2026; about 40 web searches, standard mode)

Failures of adaptive control theory and their resolution; Rohrs robustness unmodeled dynamics; Neural-Fly; RMA rapid motor adaptation; loss of plasticity deep continual learning; Hebbian meta-learning random networks quadruped; differentiable plasticity / Backpropamine; Born to learn evolved plastic networks; Floreano Urzelai on-line self-organization; emotion in RL agents and robots survey; Doya metalearning and neuromodulation; Man Damasio homeostasis feeling machines; Cañamero motivation emotion homeostasis robot; TRI large behavior models careful examination; continual learning for robotics; biological underpinnings lifelong learning machines; dynamic field theory robotics memory trace; morphological computation compliant bodies; what is morphological computation; physical reservoir computing soft robot memory; continual learning VLA catastrophic forgetting; Krichmar neuromodulation robot; L1 adaptive control stability robustness interpretations (not readable: access denied, dropped); π*0.6 RECAP; EWC; adaptive resonance theory stability–plasticity; Gemini Robotics adaptation; meta-RL learning to adapt real-world; robots that can adapt like animals; dynamic neural fields neuromorphic; emotion modelling robotics survey critique; Science Robotics LBM; brain-inspired learning review; Åström adaptive control history X-15; embracing change continual learning; Hebbian plasticity real quadruped damage; Slotine & Li adaptive manipulator control (venue mismatch, dropped); complementary learning systems updated; Amari neural fields; Diffusion Policy (not cited).

## What the coverage does and does not support

The five fields were set by the human author. Within each we read the sources most often cited for the claims we make, plus recent (2025–2026) work on VLAs and Hebbian robots. We did not traverse citation graphs, read non-English work or theses, or cover developmental robotics, evolutionary robotics beyond plastic networks, model-based RL broadly, or neuromorphic hardware. Statements such as "we found no system that..." (Gaps G1–G4) are about this coverage, not about the literature.
