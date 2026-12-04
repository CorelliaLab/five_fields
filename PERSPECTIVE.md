<!-- Generated from site/index.html by tools/page_to_md.py. Do not edit by hand: edit the page and re-run. -->

> **For agents and anyone reading without a browser.** This is the full text of the interactive perspective at https://corellialab.github.io/five_fields/ (source: https://github.com/CorelliaLab/five_fields). The live simulations run only on the page; each is linked below with its source files. Every number comes from a runner in `tools/` that writes `site/data/*.json`.

# Five Fields in 2D

**How do robots keep learning after they ship?**

*An interactive paper with live 2D simulations*

Von Simmons with Claude · December 4, 2026 · follows the perspective [*Plastic Robots*](https://corellialab.github.io/five_fields/survey/plasticity_survey.pdf) [1]

**Status:** All planned tests run, plus two follow-ups · no whiff for the survey's new layers · one pass for plasticity

**IN SHORT.** Our survey [1] proposed a recipe for robots that keep learning while they work (called online learning, or plasticity), drawn from five research fields: a fast learner, a memory of past situations, and a "gate" that decides *when* to learn, possibly driven by an internal need such as hunger. We tested each ingredient in small 2D simulations against well-tuned classic learners. The classic learners already learn on the job, and the new ingredients never beat them. One result stands out: an agent that is *told* which situation it is in does far better. So the real missing piece seems to be **working out which situation you are in**. A follow-up that helped the agent recognise situations better still did not gain it food, because the cost lies in noticing the change at all. Last, a world that changes in kind (wind, then rocks to steer around): one model with plastic connections learned both and handled both together, a real plasticity result, but it came from the classic learning law given a bump sensor, not from the survey's new layers. Every section below can be read on its own; use the ☰ menu (top right) to jump, and the ▶ entries to go straight to a simulation.

**Key takeaways**

- **The classic learners are hard to beat.** Adaptive control from the 1980s already learns on the job, quickly and safely. Most of the survey's new parts did not beat it.
- **What the agent learns *from* mattered most.** Give the classic learning law a bump sensor, and one model learns to steer around rocks, keeps its wind skill, and handles both together. Same rule, new teaching signal. This is the one clear pass on the page ([Stage 6](https://corellialab.github.io/five_fields/#stage6)).
- **Memory would pay, but nothing we built could use it.** An agent *told* which situation it is in does much better (60% more food in the foraging world). Every memory that had to work this out on its own gained nothing.
- **The hard moment is right after a change.** Recognising situations better did not help, because the cost lands in the first moments, before the agent has even noticed that the world changed.
- **Hunger as a gate on learning did not help.** It never beat a well-chosen fixed learning rate. Hunger as a drive to *act* was not tested.

*The full discussion is in [What we learned](https://corellialab.github.io/five_fields/#learned), near the end of the page.*

## The design at a glance

One picture of the agent the survey proposed, drawn the way control engineers draw an adaptive controller. Each box is one part; each arrow is a signal, labeled with what it carries. Colors show each part's role (key below the picture).

**The diagram in words.** Inside the agent: (1) the **slow prior** (fixed here) turns the error between target and measured position into a base action u₀ and supplies features φ. (2) The **fast layer** holds one active head: a **fast adapter** adds a correction u_f = θᵀφ to the action, and an **update law** (Eq. 1, θ ← θ + g·Γ·φ·e − σ(θ − θ₀)) changes θ from the error e. (3) The **gate** sets g (0 to 2) from the agent's need h (energy) and the size of its error ‖e‖. (4) **Memory + context inference** stores several heads θ₁…θ_K, scores how well each fits from the error, and chooses which head is active. Outside the agent: the **body + world** (wind, food, rocks) takes the action u = u₀ + u_f and returns the measured position (feedback) and energy h. Tags: layer i fixed; layer ii tested in Stages 1 and 6; layer iii in Stages 2, 2b, 2c, 5 and 6; layer iv in Stage 3.

**Figure 0.** How to read it: the bottom row is an ordinary feedback loop. The slow prior acts, the world responds, and the agent measures its error. The fast layer turns that error into small corrections. The gate decides how hard to learn right now, from the agent's need and the size of its error. The memory keeps one fast adapter per situation and picks which to use. θ₀ is the resting value the leak pulls back to. **Comparing with other designs:** classic adaptive control (model-reference adaptive control) is this picture with only the slow prior, update law and fast adapter, and the gate fixed at g = 1. That is the "classic learner" the tests compare against. The survey's new parts are the memory and the gate. In our 2D tests the slow prior is a fixed controller with fixed features, not a large pretrained model.

**Words used on this page**

- **Whiff**: weak but real evidence that an ingredient helps. Before each test we wrote down exactly what result would count as a whiff.
- **Kill**: a result, also written down in advance, that rules an ingredient out in that world (as in "kill criterion"). It has nothing to do with skills or with the agent.
- **Online learning** (or plasticity): the agent changes itself while it acts, with no retraining break.
- **Learning rate** (also gain, written Γ or α): how big a step the agent takes each time it learns. Big steps adapt fast but are jumpy.
- **Re-learning**: learning a situation again after the agent has partly or fully overwritten it. Example: the wind changes from pattern A to B and back to A; with no memory, the agent must learn A a second time. How fast and how costly that is decides whether memory is worth having.
- **Gate**: a signal that turns learning up or down from moment to moment.
- **Memory bank**: several stored models, one per situation, plus a rule for picking which one to use. A stored model is called a "head" or "table" in the details.
- **Oracle**: a cheat used only for comparison. It is told the hidden truth (for example, which season it is), so it shows the best any method could do.
- **Classic learner / baseline**: an established method from adaptive control or statistics, tuned just as carefully as the new ingredient.
- **Seed**: one random version of a world. Each result averages 30 seeds; the numbers in [brackets] are 95% ranges, and a difference counts only if its range excludes zero.

## The short answer

**Where the idea stands (December 4, 2026)**

**No whiff for the idea as written.**

- **Fast learner:** works, exactly as classic adaptive control predicts ([Stage 1](https://corellialab.github.io/five_fields/#stage1)). That is good news for the simulation, but it is not new.
- **Memory:** did not help where re-learning is cheap ([Stage 2](https://corellialab.github.io/five_fields/#stage2)). Where re-learning is expensive, memory *would* help a lot, but neither our field-based memory nor a textbook Bayesian memory could tell which situation the agent was in ([Stage 2b](https://corellialab.github.io/five_fields/#stage3), [Stage 2c](https://corellialab.github.io/five_fields/#stage2c)). A slow memory used only for recognising seasons recognised them better, but too late to gain food ([Stage 5](https://corellialab.github.io/five_fields/#stage5)).
- **Hunger-driven gate:** never beat a well-chosen constant learning rate ([Stage 3](https://corellialab.github.io/five_fields/#stage3)).
- **A new kind of dynamics:** one model with plastic connections learned to steer around rocks, kept its wind skill and handled both together ([Stage 6](https://corellialab.github.io/five_fields/#stage6)). That is the first pass on the page. It came from giving the classic law a bump sensor, not from the survey's memory or gate; memory again could not tell which world it was in.

**The lead.** In the foraging world, an agent told the season eats 60% more after a season returns and starves a quarter as often. Everything that failed, failed at one step: **working out which situation it is in, from its own sparse experience, while learning fast.** Learning fast makes each stored model noisy. And because the agent goes where it already expects food, it rarely collects the evidence that would correct it. That is a hypothesis drawn from these results, not a finding, and it is not what the survey proposed. [Stage 5](https://corellialab.github.io/five_fields/#stage5) tested the most obvious fix for it and found the remaining cost sits in the first minute after a change: noticing it at all.

| Stage | Question | Answer |
| --- | --- | --- |
| [1](https://corellialab.github.io/five_fields/#stage1) | Does the fast learner behave as theory says? | Yes (calibration passed). |
| [2](https://corellialab.github.io/five_fields/#stage2) | Does memory help when winds come back? | **Kill.** Re-learning is so quick that even perfect memory helps little. |
| [3](https://corellialab.github.io/five_fields/#stage3) | Does a hunger gate beat a constant learning rate? | **Kill.** It never did. |
| [2b](https://corellialab.github.io/five_fields/#stage2b-results) | Does memory help when re-learning is costly? | **Kill** for our memory, but perfect memory would help a lot. |
| [2c](https://corellialab.github.io/five_fields/#stage2c) | Does a Bayesian memory do better? | **Kill.** Slightly worse than no memory. |
| [5](https://corellialab.github.io/five_fields/#stage5) | Does a slow memory just for recognising seasons help? | **Kill.** Recognition improves (50% → 68%), food barely does. |
| [6](https://corellialab.github.io/five_fields/#stage6) | Can one model learn wind, then rocks, then wind again? | **Pass** for one plastic model with a bump sensor (70% fewer rock hits than classic control). **Kill** for memory. |
| [4](https://corellialab.github.io/five_fields/#stage4) | Do all layers together pay off? | Not run: the plan said to stop once memory and gate both failed. |

## The idea being tested

The survey looked at five research fields that make machines change themselves. They all split learning into two parts: a slow part, trained in advance, and a fast part that adjusts on the job. They all hit the same problem: the fast part, left running, becomes unstable or forgets. The survey argued that the open question is not *how* to learn but *when* to learn and *from which signal*.

It proposed four layers:

**The four layers**

1. **Slow prior:** knowledge trained in advance. On a robot, a large pretrained model; here, a fixed set of features.
2. **Fast learner:** small adjustments made on the job, with a "leak" that slowly pulls them back toward zero so they cannot drift without limit.
3. **Memory of situations:** a state that remembers which situation the agent is in, so it can reuse what it learned last time [11].
4. **Gate:** a signal that turns learning up or down, inspired by how brain chemicals such as dopamine are thought to control learning [6]. One candidate signal is an internal need, like hunger.

For readers who want it, the fast learner as one equation: the change in the fast parameters equals gate × gain × features × error, minus a leak.

$$\dot{\theta}_f = g(t)\,\Gamma\,\phi(x,z)\,e(t) \;-\; \sigma\,(\theta_f-\bar{\theta}_f)$$

*θ_f: fast parameters. φ: features from the slow prior. e: the agent's own error. Γ: gain. σ: leak. g: the gate, between 0 (no learning) and 2 (double speed).*

## How we tested it, and what 2D can show

- **Each test was written down before it ran.** For every stage we committed the world, the competitors, the measure, and the whiff and kill results to the repository before any results existed. Design changes made while building were tried only on separate practice seeds and are listed in each stage's details.
- **Every new ingredient faced a classic competitor tuned just as carefully.** Each method got the same tuning budget: four values of its main setting, tried on ten practice seeds. Final numbers come from 30 fresh seeds, run once.
- **The page runs the same code as the tests.** The simulations you play with use the same model files as the scripts that produced the numbers.

**What 2D can and cannot show.** It can show whether the ingredients do what they claim, against fair competitors, cheaply and many times over. It cannot show anything about large robot models, real hardware, or whether a win would transfer. A win here would be a reason to try a robot, not a result about robots. A failure here is cheaper to learn than on a robot.

## The tests

### Stage 1 · The fast learner on its own

**In one paragraph**

**Question:** does our fast learner behave as decades of adaptive-control theory say it should? **Answer:** yes. This was a check that the simulation is trustworthy, not a test of the new idea. Along the way it showed a trade-off that matters later: the most accurate learner is also the most fragile.

A dot (the agent) chases a target around a circle while an invisible wind pushes it. The agent does not know the wind. It learns a map of the wind as it goes and pushes against it.

> **Live simulation** (runs on the page, not in this file): [open it](https://corellialab.github.io/five_fields/#sim-adapter). Source: [`site/sims/adapter.js`](https://github.com/CorelliaLab/five_fields/blob/main/site/sims/adapter.js), [`site/sims/adapter_model.js`](https://github.com/CorelliaLab/five_fields/blob/main/site/sims/adapter_model.js).

**Sim 1. Fast adapter in a wind field.** Left: the arena. Grey arrows are the true wind; blue arrows are what the agent has learned; the dashed line is the target's path. Right: the last 20 s of tracking error (lower is better), the size of what the agent has learned, and the gate.

**Things to try**

1. **Learning works.** Set the gate to *off*: the error stays around 0.1. Turn it back on: within seconds the error drops several-fold and the blue arrows line up with the grey ones, but only along the path. The agent learns only where it goes. Press *Shift the wind* to watch it re-learn.
2. **Hidden drift.** Set excitation to 0 (the target stands still), sensor noise to 0.3 and leak to 0. The error stays tiny, but the learned values (‖Θ‖) keep growing forever. Nothing in the error tells the agent something is wrong.
3. **The leak stops the drift, at a price.** Same setting with leak 0.5: the learned values stay small, but the error roughly doubles.
4. **The most accurate learner is the most fragile.** Choose *recursive least squares* (a classic statistics method). It tracks almost perfectly, but its arrows away from the path become huge. Freeze learning (gate off) or change the excitation, and in some seeds the agent flies out of the arena.
5. **A gate that watches error size cannot tell a gust from a real change.** Turn on gusts. The error-sized gate opens widest during gusts, because gusts cause big errors.

#### Why "it gets better" is not the test

The agent in Sim 1 clearly gets better: it learns the wind and tracks closely within seconds. That is real online learning. But classic adaptive control has done exactly this since the 1980s, in adaptive autopilots and self-tuning controllers [3],[4]. In fact our fast learner *is* that classic method. So every learner on this page can do this. The real question is whether the survey's *new* ingredients (the gate and the memory) do better than a well-tuned classic learner.

The simulation below shows this directly. Three agents face exactly the same wind, noise and gusts. The only difference is how they learn.

> **Live simulation** (runs on the page, not in this file): [open it](https://corellialab.github.io/five_fields/#sim-compare). Source: [`site/sims/compare.js`](https://github.com/CorelliaLab/five_fields/blob/main/site/sims/compare.js), [`site/sims/adapter_model.js`](https://github.com/CorelliaLab/five_fields/blob/main/site/sims/adapter_model.js).

**Sim 1b. Same gusts, three learners.** Left: three agents chasing the same target (black ring). Right: each agent's tracking error over the last 60 s. Grey never learns. Blue is the classic learner, always learning. Red uses a gate (you choose which).

**What you will see (checked over 30 seeds, gain 8, gusts on)**

1. **Grey stays bad** (error about 0.16). **Blue gets good almost at once**: about 0.058 in the first 10 s, then 0.053 and flat. That drop is the learning: it learned the *steady* wind.
2. **Nobody gets better at gusts.** Gusts are random in timing and direction, so there is nothing to learn about them. Each gust knocks every agent off by about the same amount at minute 3 as at minute 1.
3. **The error-sized gate (red) sits right on top of blue** (0.055 against 0.053). It cannot tell a gust from a lasting change, so it acts like "always learning".
4. **Surprise: the perfect gate tracks worse.** Switch red to *oracle*. It knows exactly when a gust is on and stops learning then. Its error is about 0.069, worse than blue. Learning during a gust lets the agent push back against that gust while it lasts. But the oracle ends up with a better map of the steady wind (see the gust table in the details). So ignoring brief disturbances helps the long-term map and hurts the moment.
5. Press *Shift the wind*: blue and red re-learn within a second or two. Again, classic behaviour.

**▸ Stage 1 details: tests, numbers and the accuracy-versus-safety figure**

#### Stage 1 tests

Each test had a pass mark. 30 seeds; each seed fixes the winds, noise and gusts, so every method faces the same world. Code: `tools/stage1.js`; raw numbers: [`data/stage1.json`](https://corellialab.github.io/five_fields/data/stage1.json).

*For Stage 1 only, the pass marks were fixed in the script before its first full run but were not committed separately beforehand, and one seed had been watched while building. From Stage 2 on, everything was committed before any run.*

| Test | Pass mark | Result |
| --- | --- | --- |
| T0 Repeatable | same seed, same numbers | **Pass.** Identical on re-run. |
| T1 Learns | textbook law (Γ = 4) at least halves the no-learning error in ≥ 90% of seeds; median time to halve it after a wind change ≤ 3 laps (23.6 s) | **Pass.** Halved in 30/30 seeds (0.028 vs 0.138); median 2.2 s. |
| T2 Drift and leak | no excitation, noise 0.3, 300 s: with σ = 0, ‖Θ‖ still growing at 300 s in ≥ 80% of seeds; with σ = 0.5, ‖Θ‖ never above 5 | **Pass.** σ = 0: ‖Θ‖ 21.7 at 150 s, 43.3 at 300 s, growing in 30/30, while the tracking error stays at 0.014 and the wind model away from the agent is wrong by 20 units. σ = 0.5: max ‖Θ‖ 2.2; error 0.028. |
| T3a Out of span | on a self-crossing path, drag 2 leaves ≥ 1.5× the no-drag error at the best gain | **Pass.** Ratio 2.6 to 2.9 at every gain from 2 to 16; raising the gain shrinks both, not the gap. |
| T3b Path-specific fix | my prediction: drag learned on one circle makes a frozen model ≥ 1.5× worse on a smaller circle than the no-drag model | **Fail.** 0.096 vs 0.093. The prediction was wrong: a frozen model is already poor on a new path with or without drag (the wind was only learned along the old path), and the drag mismatch at the smaller circle's lower speed is small. The harness is fine; the earlier caption claiming this effect was wrong and has been removed. |

#### Accuracy on the path against safety off it

Three wind changes at 0, 40 and 80 s. Then learning is frozen and the target moves to a circle half the size for 10 s. "Model error over the arena" measures how wrong the learned wind map is everywhere, not just where the agent has been.

| Learner (tuned knob) | Tracking RMS, last 10 s of each wind | Time to halve error after a change (s) | Model error over the arena | Error on new path, frozen | Frozen on same path: diverged |
| --- | --- | --- | --- | --- | --- |
| no learning | 0.138 [0.133, 0.143] | 31.3 | 1.863 [1.805, 1.922] | 0.151 [0.137, 0.166] | 0/30 |
| gradient law, Γ = 4 (textbook) (Gamma=4) | 0.028 [0.026, 0.030] | 2.7 | 1.127 [1.056, 1.198] | 0.093 [0.081, 0.105] | 0/30 |
| gradient law, tuned Γ (Gamma=16) | 0.016 [0.015, 0.017] | 2.0 | 1.674 [1.565, 1.784] | 0.112 [0.098, 0.127] | 0/30 |
| gradient law + leak (survey Eq. 1) (Gamma=16, sigma=0.05) | 0.013 [0.013, 0.015] | 2.0 | 1.348 [1.267, 1.429] | 0.098 [0.088, 0.108] | 0/30 |
| recursive least squares (rlsForget=2) | 0.003 [0.003, 0.003] | 2.0 | 159 [142, 175] | 103 [52.3, 153] | 9/30 |
| RLS, bounded covariance (rlsForget=2, rlsCap=100) | 0.025 [0.023, 0.026] | 4.0 | 19.4 [17.0, 21.7] | 0.484 [0.452, 0.516] | 0/30 |
| periodic refit, replay all (mini arm A) (refitEvery=5) | 0.058 [0.054, 0.062] | 22.8 | 2.378 [2.238, 2.517] | 0.193 [0.178, 0.208] | 0/30 |

*"Time to halve" cannot read below 2.0 s. For three learners the best setting sat at the edge of the four tried values, so better settings may exist; we kept the budgets equal rather than giving one method more tries.*

**Figure 1.** Each point is one learner, mean over 30 seeds, with 95% interval on the vertical axis (horizontal intervals are smaller than the dots). Left is more accurate on the path it learned; lower is safer when the path changes and learning is off. The dashed line is no learning at all. Hover a point for its values.

#### How much a gate could matter

Learn for 60 s with gusts, then turn gusts and learning off and measure 10 s of tracking with what was learned. "Oracle" ignores gusts perfectly; it shows the most any gate could gain here.

| Learner | No gusts in training | Gusts, gate always on | Gusts, error-sized gate | Gusts, oracle gate |
| --- | --- | --- | --- | --- |
| gradient law (tuned Γ = 16) | 0.078 [0.066, 0.089] | 0.174 [0.145, 0.203] | 0.161 [0.131, 0.191] | 0.115 [0.100, 0.130] |
| RLS, bounded covariance | 0.003 [0.002, 0.003] | 0.098 [0.000, 0.257] | 0.032 [0.026, 0.037] | 0.006 [0.005, 0.007] |

**Stage 1 verdict**

**Pass.** The simulation reproduces the textbook behaviour: learning, hidden drift without excitation, the leak that stops it, and a leftover error for forces the features cannot represent. One extra prediction of mine (test T3b) was wrong, and I removed the caption that made it. Three findings that shaped the later stages:

1. **Safe is not the same as accurate.** Recursive least squares tracks five times better on its path, but its wind map is wildly wrong elsewhere, and frozen it diverges in 9 of 30 runs. Only the survey's gradient learner stays better than no learning when the path changes.
2. **Retraining on everything seen so far is the weakest learner.** It blends different winds into one wrong map. Memory needs to know *which* situation each experience came from.
3. **A gate has room to help.** A perfect gate would undo about 60% of the damage gusts do to the learned map. A simple error-size gate barely helps.

### Stage 2 · Memory, when winds come back

**In one paragraph**

**Question:** if the wind keeps switching among three patterns, does remembering each pattern help when it returns? **Answer: kill.** The fast learner re-learns a wind in under a second, so even a perfect memory reduces the error only about 25%, and our memory did not even manage that. **Why it matters:** memory can only pay where re-learning is costly. That is why Stage 3 moved to a different world.

The world is Sim 1's, but the wind switches among three patterns (A, B, C) without warning. The agent has four stored models and a "field" that picks one. The field is a small set of competing units, one per stored model, as in the survey's layer 3 [11]. The best-predicting model's unit wins and holds on until the evidence clearly turns.

> **Live simulation** (runs on the page, not in this file): [open it](https://corellialab.github.io/five_fields/#sim-context). Source: [`site/sims/context.js`](https://github.com/CorelliaLab/five_fields/blob/main/site/sims/context.js), [`site/sims/context_model.js`](https://github.com/CorelliaLab/five_fields/blob/main/site/sims/context_model.js).

**Sim 2. Three winds that keep coming back.** Left: the true wind (grey) and the stored model in use (blue), along the path, with bars showing how badly each stored model predicts right now. Right: the last 60 s of tracking error, which wind is on, and which model is in use. If memory worked, the model line would step in time with the wind line.

**Things to try**

1. **Default (gain 64, the tuned value):** the field keeps using one model. Each wind change shows as a blip a fraction of a second long, because the model re-learns before there is evidence of a change.
2. **Oracle memory** is told the wind and always uses the right model. Its blips are smaller, but not by much.
3. **Lower the gain to 2 to 4:** re-learning now takes seconds, so memory should matter more. Watch the bars: the model that learned this wind before often does not fit clearly better than the others, so the field still struggles to pick it.

**▸ Stage 2 details: what was written down in advance, and the numbers**

#### Written down before the run

*Written and committed before any Stage 2 model existed. While building, only tuning seeds (101 to 110) may be run; evaluation seeds (1 to 30) are run once, after the code is frozen. Any later change to what is below is listed here with its reason.*

**World and schedule**

- Sim 1's point mass on the circle (R = 0.6), sensor noise 0.02, no drag, no gusts. Each seed draws three winds (A, B, C) with Sim 1's wind generator.
- A schedule of 12 segments, each a wind drawn from {A, B, C} uniformly, never the same wind twice in a row. Switches are not announced.
- Three recurrence settings: segment length 5 s, 20 s, 60 s.

**Arms (fast parameters always use the gradient law of Eq. 1)**

1. **Single head.** One Θ, re-adapting at every switch. Its Γ is tuned over {8, 16, 32, 64} with σ = 0.05.
2. **Oracle bank.** Four heads; the true wind label picks the head. Upper bound, not a method.
3. **Field bank.** Four heads and a dynamic neural field with one site per head. Each site is driven by how well its head predicts the measured force (filtered as in Sim 1's least-squares baseline); sites excite themselves and inhibit each other, so the winning site holds until the evidence clearly turns. Unused sites receive a fixed "novelty" input, so a new wind recruits a fresh head. Only the winning head adapts. Its one tuned knob is the novelty level, four values.
4. **Switching bank.** The same four heads, chosen by a plain rule: switch to the head with the lowest filtered prediction error once it is lower than the current head's by a margin; take a fresh head if all exceed a threshold. A stand-in for change-point detection, not full Bayesian change-point detection. One tuned knob (the margin), four values.

Heads in arms 2 to 4 use the single head's tuned Γ and σ. Tuning objective for every arm: overall tracking RMS on the tuning seeds at segment length 20 s.

**Measures**

- **Return cost:** tracking RMS over the first 5 s after a switch into a wind already seen in this schedule (first 2 s for the 5-s setting).
- **Retention:** RMS in the last 2 s of the previous exposure to that wind, divided by its return cost. 1 is perfect memory.
- **Overall RMS** across the whole schedule, and how often the field's chosen head disagrees with the true label (after matching heads to winds by majority).

**Whiff, pre-registered**

In at least one recurrence setting: the field bank's mean return cost is at most half the tuned single head's, with the 95% interval of the paired ratio excluding 1; and its mean retention is at least 80% of the oracle bank's.

**Kill for layer iii, pre-registered**

In every recurrence setting, the paired difference in return cost between field bank and tuned single head has a 95% interval that includes zero or favours the single head.

*Outcomes between these two are reported as they fall. The field is not required to beat the switching bank; if it does not, the verdict will say that the field is a workable memory but not a better one, here.*

***Changes made while building, on tuning seeds only, before the evaluation run:** the field reads each head's error on a log scale (like a log-likelihood), so it compares error ratios rather than differences; a freshly recruited head starts at the novelty level instead of at zero error, which otherwise made every unused head win in a cascade; the switching bank uses the field's tuned novelty level as its threshold and waits 2 s between decisions, without which it recruited a fresh head on every step. The code was then frozen (commit "Stage 2: context model and runner, frozen before evaluation seeds") and the 30 evaluation seeds were run once.*

#### Numbers

Tuning picked a gain of 64, the top of the tried range. The field's and switching rule's own settings made almost no difference, because at this gain they rarely switched models.

| Segment length | Return cost, single head | Oracle bank | Field bank | Switching bank | Field ÷ single (paired) | Oracle ÷ single |
| --- | --- | --- | --- | --- | --- | --- |
| 5 s | 0.0069 [0.0065, 0.0073] | 0.0055 [0.0052, 0.0058] | 0.0069 [0.0066, 0.0073] | 0.0079 [0.0076, 0.0083] | 1.002 [0.998, 1.006] | 0.80 [0.76, 0.84] |
| 20 s | 0.0056 [0.0053, 0.0058] | 0.0043 [0.0040, 0.0045] | 0.0056 [0.0053, 0.0058] | 0.0072 [0.0068, 0.0075] | 1.000 [0.999, 1.001] | 0.77 [0.74, 0.80] |
| 60 s | 0.0056 [0.0053, 0.0058] | 0.0041 [0.0039, 0.0043] | 0.0056 [0.0053, 0.0058] | 0.0071 [0.0068, 0.0075] | 1.001 [0.999, 1.002] | 0.74 [0.71, 0.77] |

| Segment length | Retention, single | Oracle | Field | Switching | Field: head matches wind | Switching: head matches wind |
| --- | --- | --- | --- | --- | --- | --- |
| 5 s | 0.71 | 0.84 | 0.71 | 0.80 | 0.43 | 0.52 |
| 20 s | 0.76 | 0.95 | 0.76 | 0.84 | 0.42 | 0.47 |
| 60 s | 0.71 | 0.95 | 0.71 | 0.84 | 0.43 | 0.46 |

*Return cost is tracking RMS just after a wind returns (lower is better). Retention is 1 for perfect memory. "Head matches wind" is the fraction of time the head in use is the one most associated with the current wind; a single head scores 0.40 by construction, since one wind is on about 40% of the time.*

**Stage 2 verdict: kill, in this world**

The memory bank did exactly as well as a single model that just re-learns (ratio 1.000). Its model choice matched the wind no better than chance would give one model. Even the oracle cut the error after a return by only 20 to 26%, so the whiff (halving it) was out of reach for any memory. **Two reasons.** First, re-learning is nearly free: the error signal arrives every 4 ms and the wind only has to be learned along one circle. A fast learner even hides the change before a memory can notice it. Second, the safe fast learner from Stage 1 does not build a map accurate enough to tell winds apart, and choosing a memory needs exactly that.

### Stage 3 · The hunger gate, in a foraging world

**In one paragraph**

**Question:** does a gate driven by hunger decide when to learn better than classic rules do? **Answer: kill.** It never beat a well-chosen constant learning rate, and it lost to the best classic rule. Hunger tells the agent that things are going badly, but late, and not what to fix. The same world was used to retest memory (Stage 2b, below).

**Where this world comes from**

The survey's last ingredient comes from **homeostatic and emotional robots** [19][20]. In that work a robot has to keep an internal variable, such as energy, in a safe range. The deficit, roughly "hunger", becomes a drive that shapes what the robot does. The survey proposed one extra use for that signal: let hunger also decide *when to learn* (the gate *g* in the equation above). The wind world has no needs, so we built this small foraging world to give the agent one. The world is our own design, not copied from a paper. It follows the classic set-up of a robot that must find food to keep its energy up. **What exactly is checked.** Not whether the agent learns: every version does. Here hunger only sets *how fast the agent learns*. It does not change what the agent does. Every version picks sites the same way, from its current guesses. The test: does a hunger-driven learning rate give more food and less starving than (a) the best fixed learning rate and (b) classic rules that set the learning rate from surprise? **Not tested:** hunger or emotion as a drive to *act*. That is a different and older idea, and this page says nothing about it.

Here re-learning is costly, which Stage 2 lacked. Four food sites sit in an arena. Each visit takes 2 s and gives food or nothing. One site is good (80% chance of food) and the rest poor (20%). Every 120 s the "season" changes and a different site becomes good. Seasons come back. The agent has an energy reserve that drains and refills when it eats; its hunger is the gate's signal.

Two extra conditions were switched on and off to give the hunger gate its best chance:

- **Blights**: a site briefly stops giving food for 15 s. Learning from these is mostly harmful.
- **An irrelevant signal**: each visit also gives a reading that changes often but never affects energy. A gate driven by surprise might get distracted by it; a hunger gate should not.

> **Live simulation** (runs on the page, not in this file): [open it](https://corellialab.github.io/five_fields/#sim-forage). Source: [`site/sims/forage.js`](https://github.com/CorelliaLab/five_fields/blob/main/site/sims/forage.js), [`site/sims/forage_model.js`](https://github.com/CorelliaLab/five_fields/blob/main/site/sims/forage_model.js).

**Sim 3. The forager.** Left: four food sites. The green disc shows each site's true chance of food; the blue ring shows what the agent believes. Top: energy and season. Right: the last four minutes of energy, food intake and the gate.

**Things to try**

1. **The cost of re-learning.** With the constant gate and one table, watch a season change. The agent keeps going back to the old good site, energy falls, and it takes many visits to find the new one.
2. **Memory that knows the season.** Choose *oracle* memory. After a change it goes straight to the right site and almost never starves. That is what memory could win.
3. **Memory that has to guess.** Choose *field bank*. It switches tables, often to the wrong one, because a few visits of food/no-food are weak evidence about the season.
4. **Memory with a slow summary.** Choose *two-speed bank* ([Stage 5](https://corellialab.github.io/five_fields/#stage5)). It settles on the right table more often, but watch the first minute after a season changes: it keeps using the old table until enough empty visits pile up.
5. **The hunger gate.** Choose *homeostatic*. Learning nearly stops while the agent is full and speeds up as it gets hungry. After a season change it keeps eating at the old site while full, and starts re-learning only once hungry.

**▸ Stage 3 details: what was written down in advance, and all numbers**

#### Written down before the run (Stage 3 and 2b)

*Written and committed before any Stage 3 code existed, after Stage 2 showed that memory cannot pay where re-learning is cheap. As before: tuning seeds 101 to 110 while building, evaluation seeds 1 to 30 run once after the code is frozen, and later changes are listed here with reasons.*

**The foraging world**

- Four food sites in the arena. The agent travels between them at fixed speed (no wind; the learning problem is now *where food is*, not how to fly). Each visit takes 1 s and yields 1 unit of food with the site's current probability, else nothing. Feedback is sparse: one outcome per visit, a visit every few seconds, so re-learning is costly.
- **Energy** \(h \in [0,1]\) drains at 0.02 per second and rises 0.3 per unit eaten. The deficit \(d = 1 - h\) is the homeostatic signal.
- **Seasons:** three seasons (A, B, C), each a different assignment of food probabilities to sites (one good site at 0.8, the others at 0.2, the good site different in each season). Seasons last 120 s and recur in random order, never the same twice in a row; 20 seasons per lifetime.
- **Transients** (condition switch): at random, about once a minute, one site yields nothing for 15 s ("blight"), then returns to normal. Learning from these is mostly harmful.
- **Irrelevant channel** (condition switch): every visit also yields a reading \(z\) whose mean at each site jumps to a new random value about every 10 s, with noise. The agent predicts it like any other sensed quantity, but \(z\) never affects energy.
- Four conditions: transients off/on × irrelevant channel off/on.

**The agent**

- Fast parameters are per-site predictions \(Q_i\) (food) and \(Z_i\) (the irrelevant reading), updated after each visit by Eq. 1 in discrete form: \(Q_i \leftarrow Q_i + g\,\alpha\,(r - Q_i) - \sigma\,(Q_i - 0.5)\), the same for \(Z_i\).
- Choice of the next site: softmax over \(Q_i\) minus a travel cost, with a fixed temperature for every arm (not tuned).
- The gate \(g \in [0, 2]\) is **global**: one value broadcast to all predictions, as a neuromodulator would be. Per-channel gates appear only as classical baselines.

**Gates compared (Stage 3)**

1. **Constant** \(g = 1\); \(\alpha\) tuned over {0.05, 0.1, 0.2, 0.4}. Every other arm uses this \(\alpha\) and tunes one knob of its own over four values.
2. **Dead zone** (global): \(g = 2\) when the visit's absolute prediction error exceeds a threshold, else 0.
3. **Surprise, global** (Pearce–Hall style associability [17]): \(g\) follows a running average of absolute prediction errors over all channels, scaled.
4. **Surprise, per channel**: the same, but food and \(z\) each get their own \(g\). A classical baseline that a neuromodulator could not implement.
5. **IDBD, per channel** [9]: meta-learned step size for each prediction.
6. **Homeostatic** (global): \(g = \min(2, d/d_0)\); knob \(d_0\).
7. **Homeostatic × surprise** (global): product of 6 and 3, clipped to [0, 2].

Dropped from the earlier list, with reasons: the Behrens-style volatility learner and Bayesian change-point reset. Both are heavier to implement fairly than the rest together; Pearce–Hall and IDBD stand in for the uncertainty-based family. If the homeostatic gate wins, these two are added before the result is called a whiff.

**Memory arms (Stage 2b, constant gate)**

Single table; oracle (told the season, one table per season); field bank (four tables, a dynamic neural field over them driven by each table's recent food prediction error on a log scale, as in Stage 2; one tuned knob, novelty).

**Measures**

- **Primary: food intake** (units per minute over the lifetime). This is what keeps the agent alive.
- Secondary: fraction of time starving (\(h < 0.1\)); intake in the first 60 s after a season change; for memory, intake in the first 60 s after a *returning* season.
- Tuning objective for every arm: food intake on the tuning seeds, averaged over the four conditions.

**Gate whiff, pre-registered**

In at least one condition with the irrelevant channel on, a homeostatic gate (6 or 7) has higher food intake than the best of arms 1 to 5, with the 95% interval of the paired difference above zero, on evaluation seeds. If the best of arms 1 to 5 is the per-channel surprise or IDBD and the homeostatic gate does not beat it, the result is reported as "the homeostatic gate only beats a global surprise signal", not as a whiff.

**Gate kill, pre-registered**

In all four conditions, no homeostatic gate beats the tuned constant on food intake (paired 95% interval includes zero or favours the constant).

**Memory whiff (2b), pre-registered**

In the condition with transients and irrelevant channel both off: the field bank's intake after a returning season recovers at least half of the oracle's advantage over the single table, and the paired interval of field minus single is above zero.

**Memory kill (2b), pre-registered**

The paired interval of field minus single, on intake after a returning season, includes zero or favours the single table, in that condition.

*Expectations going in, stated so they can be checked: per-channel surprise or IDBD will be the best non-homeostatic arm when the irrelevant channel is on, and the homeostatic gate will most likely not beat it, because nothing in a homeostatic signal says *which* prediction to update. A global surprise gate should be hurt by the irrelevant channel; the homeostatic gate should not be. Memory should pay here, because a season's good site takes many costly visits to rediscover; whether the field can pick the right table from sparse outcomes is the open part.*

***Changes made while building, on tuning seeds only, before the evaluation run.** (1) The field's evidence is centred, so a table whose recent error equals a reference level gets zero input; without this every site stayed active or none could switch. Its evidence filter, self-excitation and reference level were set by hand on tuning seeds, and it still picked the right table only about half the time there; that is reported, not fixed. (2) **Added control:** on tuning seeds, larger learning rates kept helping (the best constant rate sat at the top of its grid), so any gate that raises \(g\) above 1 on average could win simply by learning faster. Each gate is therefore also compared against a constant whose rate equals that gate's average effective rate ("matched-rate constant"). A gate win that does not survive this control is reported as a learning-rate effect, not a gating effect. Code frozen in the commit "Stage 3: forage model and runner, frozen before evaluation seeds".*

#### Numbers: the gates

Food eaten per minute (higher is better), 30 seeds. "g" is the gate's average value; 1 means normal speed.

| Gate | No transients, no z | Transients | Irrelevant z | Both |
| --- | --- | --- | --- | --- |
| constant | 16.3 [15.9, 16.6] g 1.00 | 14.9 [14.6, 15.3] g 1.00 | 16.3 [15.9, 16.6] g 1.00 | 14.9 [14.6, 15.3] g 1.00 |
| dead zone | 11.6 [11.3, 12.0] g 0.66 | 10.7 [10.4, 11.1] g 0.64 | 14.7 [14.3, 15.0] g 1.38 | 13.5 [13.1, 13.8] g 1.38 |
| surprise, global | 16.1 [15.7, 16.5] g 0.74 | 15.0 [14.6, 15.5] g 0.73 | 16.0 [15.6, 16.3] g 0.79 | 15.2 [14.8, 15.7] g 0.79 |
| surprise, per channel | 16.1 [15.7, 16.5] g 0.74 | 15.0 [14.6, 15.5] g 0.73 | 16.1 [15.7, 16.5] g 0.74 | 15.0 [14.6, 15.5] g 0.73 |
| IDBD, per prediction | 16.5 [16.1, 16.9] g 0.94 | 15.2 [14.6, 15.7] g 0.95 | 16.5 [16.1, 16.9] g 0.94 | 15.2 [14.6, 15.7] g 0.95 |
| homeostatic | 16.2 [15.8, 16.5] g 0.70 | 14.5 [14.1, 14.9] g 0.88 | 16.2 [15.8, 16.5] g 0.70 | 14.5 [14.1, 14.9] g 0.88 |
| homeostatic × surprise | 16.0 [15.5, 16.5] g 0.79 | 14.6 [14.2, 14.9] g 0.92 | 15.7 [15.3, 16.1] g 0.84 | 14.4 [14.1, 14.7] g 0.97 |

The planned comparisons, as differences in food per minute (positive means the hunger gate ate more):

| Comparison | No transients, no z | Transients | Irrelevant z | Both |
| --- | --- | --- | --- | --- |
| homeostatic − constant | -0.11 [-0.51, 0.30] | -0.42 [-0.91, 0.06] | -0.11 [-0.51, 0.30] | -0.42 [-0.91, 0.06] |
| homeostatic − best classical | -0.32 [-0.70, 0.07] (IDBD, per prediction) | -0.63 [-1.17, -0.09] (IDBD, per prediction) | -0.32 [-0.70, 0.07] (IDBD, per prediction) | -0.70 [-1.16, -0.25] (surprise, global) |
| homeostatic × surprise − constant | -0.27 [-0.79, 0.25] | -0.39 [-0.85, 0.08] | -0.56 [-0.99, -0.14] | -0.56 [-0.98, -0.14] |
| homeostatic × surprise − best classical | -0.48 [-1.02, 0.06] (IDBD, per prediction) | -0.59 [-1.19, 0.01] (IDBD, per prediction) | -0.77 [-1.23, -0.32] (IDBD, per prediction) | -0.84 [-1.36, -0.32] (surprise, global) |

Extra check: each gate against a constant learning rate set to that gate's own average. Positive means the gating itself helped, not just a different average speed.

| Gate − matched-rate constant | No transients, no z | Transients | Irrelevant z | Both |
| --- | --- | --- | --- | --- |
| surprise, global | +0.07 [-0.40, 0.54] | +0.13 [-0.25, 0.51] | -0.10 [-0.48, 0.28] | +0.56 [0.13, 1.00] |
| surprise, per channel | +0.07 [-0.40, 0.54] | +0.13 [-0.25, 0.51] | +0.07 [-0.40, 0.54] | +0.13 [-0.25, 0.51] |
| IDBD, per prediction | +0.26 [-0.13, 0.65] | +0.30 [-0.17, 0.76] | +0.26 [-0.13, 0.65] | +0.30 [-0.17, 0.76] |
| homeostatic | -0.02 [-0.50, 0.46] | -0.20 [-0.68, 0.28] | -0.02 [-0.50, 0.46] | -0.20 [-0.68, 0.28] |
| homeostatic × surprise | -0.05 [-0.60, 0.51] | -0.55 [-1.07, -0.02] | -0.83 [-1.35, -0.31] | -0.71 [-1.23, -0.18] |

**Stage 3 verdict: kill for the hunger gate**

In none of the four conditions did either hunger gate eat more than the constant learning rate. The differences were small and mostly negative. Against the best classic rule, both hunger gates were clearly worse in two of four conditions. The irrelevant signal, built to favour the hunger gate, did not hurt the surprise-based gate as I expected. The best classic rule was usually IDBD, which tunes a separate learning rate for each prediction [9]. One gate effect survived the extra check (global surprise, with blights and the irrelevant signal both on), but that is 1 of 20 comparisons, so I would not lean on it. **Why hunger loses:** it switches learning off while the agent is full, which is exactly when a season change goes unnoticed. It says *that* things are going badly, late, and nothing about *which* belief is wrong.

#### Stage 2b · Memory again, where re-learning is costly

**In one paragraph**

**Question:** in the foraging world, does memory of each season help? **Answer: kill** for our field-based memory, which tuned itself into never using a second table. But **perfect memory would help a lot**: an agent told the season eats 60% more in the minute after a season returns (19.9 against 12.4 per minute) and starves 3.5% of the time instead of 15%. The failure is in *knowing which season it is*.

**▸ Stage 2b numbers**

Food per minute in the first 60 s after a season returns, and the share of time starving in the plain condition:

| Memory | No transients, no z | Transients | Irrelevant z | Both | Starving (plain) |
| --- | --- | --- | --- | --- | --- |
| one table | 12.4 [11.8, 12.9] | 11.5 [11.1, 11.9] | 12.4 [11.8, 12.9] | 11.5 [11.1, 11.9] | 0.154 [0.142, 0.166] |
| oracle (told the season) | 19.9 [19.6, 20.2] | 17.9 [17.5, 18.4] | 19.9 [19.6, 20.2] | 17.9 [17.5, 18.4] | 0.035 [0.030, 0.041] |
| field bank | 12.4 [11.8, 12.9] | 11.5 [11.1, 11.9] | 12.4 [11.8, 12.9] | 11.5 [11.1, 11.9] | 0.154 [0.142, 0.166] |

### Stage 2c · Memory with a textbook Bayesian guess

**In one paragraph**

**Question:** if the agent guesses the season with proper probability (Bayesian inference, as in models of human motor learning [18]), does memory start to pay? **Answer: kill.** It did slightly *worse* than no memory (0.9 less food per minute after a return), and a field fed with its guesses did worse still. It picked the right season only about half the time.

**What goes wrong.** The memory keeps deciding that a new season has started in the middle of an unchanged one. With the fast learning rate the agent needs, one empty visit at the good site drops that site's estimate from about 0.8 to about 0.5, so the stored table looks wrong. Slower learning keeps tables steadier but makes new tables learn too slowly, and that did worse too. And the agent mostly visits the site it already believes in, so it rarely gathers the evidence that would tell seasons apart.

**▸ Stage 2c details: what was written down in advance, and the numbers**

*Written and committed before any Stage 2c code. Same world, seeds, measures and conditions as Stage 2b; constant gate with the tuned α = 0.4.*

**Arms**

1. **One table** and **oracle**, as in 2b (reused, not re-run).
2. **Bayesian bank.** Up to four tables plus a "new season" hypothesis. After each visit, the belief over hypotheses is updated by how likely each table made the observed outcome (a fresh table predicts 0.5), with a fixed chance per visit that the season changed (the hazard rate). The agent acts on the most probable table; every table learns in proportion to its probability. A simplified version of contextual inference models from motor learning [18] and of change-point detection with a model bank [10]. One tuned knob: the hazard rate, over {1/10, 1/20, 1/40, 1/80} per visit.
3. **Field fed with the Bayesian belief.** The same dynamic neural field as before, but its input for each table is the log of that table's belief instead of its recent error. This asks whether the survey's field-like state can carry a good inference, or only gets in the way. It uses the Bayesian bank's tuned hazard and tunes nothing itself.

**Whiff for memory, pre-registered**

In the plain condition, the Bayesian bank's intake in the first 60 s after a returning season recovers at least half of the oracle's advantage over one table, with the paired interval against one table above zero. If so, the field-fed arm is judged by the same test; if it passes too, the field is a workable carrier of the inference, and if not, the memory layer survives in a classical form only.

**Kill, pre-registered**

The Bayesian bank's paired interval against one table includes zero or favours one table. Then memory does not pay even with proper inference from sparse outcomes, in this world.

*Tuning picked a hazard of 1/40 per visit, which is close to the true rate (a season lasts about 40 visits). Code frozen in the commit "Stage 2c: Bayesian bank and field-fed arm, runner; frozen before evaluation seeds".*

Food per minute in the first 60 s after a season returns; the last column is how often the table in use matched the season (one table scores 0.40 by chance).

| Condition | One table | Oracle | Bayesian bank | Field fed with belief | Matches season (Bayes / field) |
| --- | --- | --- | --- | --- | --- |
| No transients, no z | 12.4 | 19.9 | 11.5 [11.2, 11.9] | 10.7 [10.1, 11.2] | 0.50 / 0.57 |
| Transients | 11.5 | 17.9 | 10.9 [10.4, 11.4] | 10.3 [9.7, 10.9] | 0.52 / 0.55 |
| Irrelevant z | 12.4 | 19.9 | 11.5 [11.2, 11.9] | 10.7 [10.1, 11.2] | 0.50 / 0.57 |
| Both | 11.5 | 17.9 | 10.9 [10.4, 11.4] | 10.3 [9.7, 10.9] | 0.52 / 0.55 |

### Stage 5 · Telling seasons apart with a slow memory

**In one paragraph**

**Question:** Stage 2c failed because the agent's stored tables kept changing too fast to be recognised. If each stored season keeps a second, *slow* summary used only for recognising it, while a fast table still drives action, does memory finally pay? **Answer: kill.** The slow summary did what it was meant to: the agent now picks the right season 68% of the time, up from 50% in Stage 2c, and starves less (12% of the time instead of 15%). But food after a season returns rose by only 0.25 per minute, and that is not distinguishable from zero. A perfect memory adds 7.5. The field-fed version did a little better (+0.45) and is also not distinguishable from zero. Per the plan, this line of tests stops here.

**The idea in plain words.** Think of recognising a friend's face versus guessing their mood. The face changes slowly and is good for recognising who it is; the mood changes fast and is good for deciding what to do now. Here each stored season gets both: a slow summary of how often each site gave food ("which season is this?") and a fast table ("where should I go next?"). One empty visit then barely moves the slow summary, so the season stays recognisable.

**▸ Stage 5 details: what was written down in advance**

*Written and committed before any Stage 5 code. Same world, seeds (tuning 101 to 110, evaluation 1 to 30), measures and four conditions as Stages 2b and 2c. Constant gate with the tuned α = 0.4. Bounded: one stage, one tuned knob with four values, then stop and report.*

**Arms**

1. **One table** and **oracle**, as in 2b and 2c (re-run with the same code).
2. **Two-speed bank.** The Stage 2c Bayesian bank (up to four seasons plus a "new season" hypothesis, hazard 1/40 per visit as tuned in 2c), with one change: the belief is updated from each season's *slow summary*, not from its fast table. The slow summary for a site is the belief-weighted average of outcomes there, learned at rate max(β, 1/(n+2)) where n is the belief-weighted number of visits. So it starts as a plain average and settles to a floor rate β. The fast table learns at α as before and is used to choose sites. A new season starts with both set to 0.5.
3. **Field fed with the two-speed belief.** As in 2c: the survey's field holds the choice of season, with the log belief as its input. Tunes nothing itself.

**Tuned knob:** the floor rate β ∈ {0.01, 0.03, 0.1, 0.3}, picked on tuning seeds by mean intake over the four conditions. Nothing else is tuned.

**Whiff for memory, pre-registered**

In the plain condition, the two-speed bank's intake in the first 60 s after a returning season recovers at least half of the oracle's advantage over one table, with the paired 95% interval against one table above zero. The field-fed arm is then judged by the same test.

**Kill, pre-registered**

The two-speed bank's paired interval against one table includes zero or favours one table. Then separating "recognise" from "act" is not enough in this world, and this line of tests stops.

*Also reported, not judged: how often the table in use matches the season, overall intake and time starving.*

*Tuning picked β = 0.01, the slowest value tried; all four values scored within 4% of each other. Code frozen in the commit "Stage 5: two-speed bank and field-fed arm, runner; tuned beta=0.01 on tuning seeds; frozen before evaluation seeds". The runner is `tools/stage5.js`; raw numbers are in `site/data/stage5.json`.*

Food per minute in the first 60 s after a season returns, mean over 30 seeds. The brackets are the paired 95% range of the difference from one table.

| Condition | One table | Oracle | Two-speed bank | Field fed with belief | Matches season (two-speed / field) | Time starving (one table / two-speed / field) |
| --- | --- | --- | --- | --- | --- | --- |
| No blights | 12.4 | 19.9 | 12.6 [−0.27, +0.77] | 12.8 [−0.16, +1.06] | 0.68 / 0.75 | 15% / 12% / 12% |
| Blights | 11.5 | 17.9 | 11.6 [−0.53, +0.71] | 11.9 [−0.31, +1.04] | 0.64 / 0.71 | 20% / 19% / 18% |

*With a constant gate the irrelevant z channel changes nothing, so those two conditions repeat the rows above and are left out.*

**Why recognising better did not turn into food (exploratory, not pre-registered).** We measured how often the agent used the returning season's own table during the first 60 s after the return. Two-speed bank: 47% of that time; field: 50%; the Stage 2c bank: 31%. So it does recognise the season eventually, but the first minute is spent noticing that the season changed and collecting enough visits to say which one it is. That first minute is exactly where the oracle's advantage lies.

**Kill, pre-registered**

The two-speed bank's paired interval against one table includes zero in every condition (plain: +0.25 [−0.27, +0.77]). Separating "recognise" from "act" makes recognition clearly better, but not enough to pay in food. This line of tests stops here, as written in advance.

### Stage 6 · Gusts, then rocks, then gusts again

**In one paragraph**

**Question:** can one model, changing only its plastic connections and with no built-in model of the world, learn a *new kind* of dynamics (rocks to steer around, not just wind to push against), keep it, and switch back when the wind returns? And does the survey's memory help it switch? **Answer: a first pass, and a kill for memory.** One model, changing only its plastic connections, learned to steer around rocks it was never told about. It touched them 70% less than classic adaptive control, kept its skill with wind, and handled both at once. When a kind of world came back it had partly forgotten it, and a perfect memory would have helped. Our memory did not: it guessed the world right only 61% of the time and gained nothing. One caveat matters: the learner that passed is an old law (the classic one) given one extra signal, a bump sensor. So the new ability comes from *what it learns from*, not from the survey's new layers.

**Why this test.** Every earlier test changed the world in only one way: a different wind, or a different good food site. Here the world changes in *kind*. Wind needs the agent to push harder in some places. Rocks need it to change its path. A classic adaptive controller only knows how to push, so it should fail on rocks. That makes this a fairer test of whether the new ideas add anything.

> **Live simulation** (runs on the page, not in this file): [open it](https://corellialab.github.io/five_fields/#sim-regimes). Source: [`site/sims/regimes.js`](https://github.com/CorelliaLab/five_fields/blob/main/site/sims/regimes.js), [`site/sims/regimes_model.js`](https://github.com/CorelliaLab/five_fields/blob/main/site/sims/regimes_model.js).

**Sim 6. Wind, rocks, or both.** Three agents live in the same world at once; only the plastic model is shown at first, and the boxes under the sim show the others. Left: the arena (rocks and wind arrows appear when that kind of world is on). Right: each agent's cost over the last two minutes, on a background shaded by the kind of world.

**Things to try**

1. **Rocks are a new kind of problem.** Tick all three agents. Wait for the first rocks period (or press *Next world now*). Blue (classic) keeps bumping into the rocks every lap. Red and green bump at first, then start swinging around them. Nobody told them where the rocks are. They learned it from the bumps.
2. **Coming back.** When a kind of world returns, red starts out a little worse than it was when that world last left: part of the old skill has faded while it learned the other one, and it relearns within seconds. This is the forgetting that memory is meant to prevent.
3. **Both at once.** In "both" periods red and green handle wind and rocks together with one set of connections.
4. **No pattern to learn.** Keep the schedule on *random*: the next world and the time it starts are drawn at random, so the agents cannot learn the order. *Fixed* shows the story in order: wind, rocks, wind, both.

**▸ Stage 6 details: what was written down in advance**

*Written and committed before any Stage 6 code. Tuning seeds 101 to 110, evaluation seeds 1 to 30, 95% paired intervals. Bounded: one stage, then stop and report.*

**The world**

The Stage 1 agent (a point mass chasing a target round a circle) lives through three kinds of world:

- **Wind:** a steady wind pattern plus random gusts. The pattern is fixed per seed, so it is the same wind each time it returns.
- **Rocks:** no wind; three rocks sit on the path (fixed per seed). Touching a rock pushes the agent back. The agent has a bump sensor that reports the push.
- **Both:** the wind and the rocks together.

**Random cycling** (used for all results): after each period the world switches to one of the other two kinds, chosen at random, and each period lasts a random 40 to 120 s. So there is no pattern in the order or timing for the agent to learn. Each lifetime has 16 periods and starts with wind. The live sim also offers a fixed order (wind, rocks, wind, both) and manual switching. *World constants (rock size and stiffness, gust strength, the agent's feature grid) are set while building, on tuning seeds only, and frozen with the code.*

**Agents (same body, same controller, same features)**

1. **No learning.**
2. **Classic adaptive control** (the 1980s gradient law with a small leak): learns only from its tracking error. Tuned knob: gain Γ.
3. **One plastic model:** the same law, but its error also includes the bump sensor ("that hurt, push the other way next time here"). One set of plastic connections for everything; nothing else changes. Tuned knob: how much a bump counts, κ. It uses the classic agent's tuned Γ. This is the direct answer to "can one model learn it with plastic connections only?"
4. **Layered (the survey's memory):** up to three copies of the plastic model's connections. A persistent winner-take-all state (the steady behaviour of the survey's field) keeps one copy in use. It remembers how well each copy did when last used, switches when the copy in use is doing worse than another copy's record, and starts a fresh copy when every copy is doing worse than a "novelty" level. It is not told which world it is in. Tuned knob: the novelty level.
5. **Oracle memory:** one copy per kind of world, told which world it is in. Upper bound for memory; tunes nothing.

Each tuned agent gets four values of its one knob, chosen by mean cost over the whole lifetime on tuning seeds.

**Measures**

**Cost** at each moment: distance from the target, plus 0.5 while touching a rock. Reported per kind of world: average cost, and the share of time touching a rock. **Return cost:** average cost in the first 20 s after the world switches to a kind already seen earlier in that lifetime.

**Test A, pre-registered: does one plastic model learn a new kind of dynamics?**

**Pass** if, in rocks periods, the one plastic model touches rocks at most half as much as classic adaptive control (paired interval of the difference below zero), and in wind periods its cost is no more than 20% above classic's. **Fail** otherwise. Classic adaptive control already learns wind, so a pass here would show something classic control does not do. But it would come from an old law given one extra signal, not from the survey's new layers.

**Test B, pre-registered: whiff for the survey's memory**

The layered agent's return cost is lower than the one plastic model's (paired interval above zero) and recovers at least half of the oracle's advantage over the one plastic model.

**Kill for memory, pre-registered**

The layered agent's paired interval against the one plastic model includes zero or favours the one plastic model.

*Also reported, not judged: forgetting (return cost compared with the cost at the end of the previous period of the same kind), and how often the layered agent's copy in use matches the world.*

**▸ Stage 6 results: the numbers**

*Tuning picked Γ = 16 for classic control (the largest value tried), bump weight κ = 1 for the plastic model, and novelty 0.10 for the layered agent (all four novelty values scored within 2% of each other). Code frozen in the commit "Stage 6: model, runner, tuning on tuning seeds; frozen before evaluation seeds". Runner: `tools/stage6.js`; raw numbers in `site/data/stage6.json`.*

Mean over 30 seeds, each a lifetime of 16 randomly ordered periods. Cost = distance from the target, plus 0.5 while touching a rock.

| Agent | Wind: cost | Rocks: cost | Rocks: time touching | Both: cost | Both: time touching | Return cost (first 20 s) | Forgetting |
| --- | --- | --- | --- | --- | --- | --- | --- |
| No learning | 0.130 | 0.229 | 27% | 0.211 | 13% | 0.185 | 0.000 |
| Classic adaptive control | 0.028 | 0.176 | 24% | 0.174 | 23% | 0.121 | +0.002 |
| One plastic model | 0.028 | 0.138 | 7.2% | 0.164 | 7.0% | 0.117 | +0.019 |
| Layered (memory) | 0.029 | 0.145 | 7.3% | 0.168 | 7.0% | 0.117 | +0.015 |
| Oracle memory | 0.026 | 0.130 | 7.1% | 0.158 | 6.9% | 0.098 | 0.000 |

*Forgetting: return cost minus the cost in the last 20 s of the previous period of the same kind. The layered agent's copy in use matched the world 61% of the time (always-right would be 100%; one copy only is 100% by definition, since it has nothing to mismatch).*

**Test A, pre-registered: pass**

In rocks periods the one plastic model touched rocks 30% as often as classic adaptive control (7.2% of the time against 24%; paired difference −16.9 points [−17.2, −16.7]). In wind periods its cost was 1% above classic's (limit 20%). It passed in "both" periods too (7.0% against 23%). One model, changing only its plastic connections, learned a different kind of dynamics without a model of it. Not new: the learning law is the classic one with a bump sensor added to its error.

**Test B, pre-registered: kill for memory**

Layered against one plastic model, return cost: −0.0005 [−0.0018, +0.0009], so no difference. A perfect memory would have cut the return cost by 0.019 [0.017, 0.020], about 16%, so there was something to win. Our memory picked the right copy only 61% of the time, the same failure as in the foraging world: it has to notice the world changed before it can switch, and by then the single model has nearly relearned.

### Stage 4 · All layers together (not run)

The plan ended with a long test comparing four agents, each adding one layer: classic retraining, plus the fast learner, plus memory, plus the gate. The plan also said: if memory and the gate both fail, stop, because the combination then reduces to known methods. Both failed, so Stage 4 was not run. Its original design is in the [original plan](https://corellialab.github.io/five_fields/#original-plan).

## What we learned

*This is a discussion, not a final verdict: small 2D worlds, our own versions of each method, one working day. It says what the evidence on this page supports and how strongly.*

### What we set out to test

The survey [1] proposed four layers for a robot that keeps learning while it works: a slow part trained in advance, a fast learner, a memory of situations, and a gate that decides when to learn (see [the diagram](https://corellialab.github.io/five_fields/#design)). The bar was not "does the agent learn?" (the classic learners already do) but "does each new layer beat a well-tuned classic learner?" Every test had its pass and fail rules written down before any code.

### What held up

**The fast learner works, as theory says it should** ([Stage 1](https://corellialab.github.io/five_fields/#stage1)). That is reassuring for the simulations but not new.

**Learning a new kind of dynamics works, if the learner has the right signal** ([Stage 6](https://corellialab.github.io/five_fields/#stage6)). Classic adaptive control learns only from "how far am I from where I should be?". That is enough for wind, which just needs a push. Rocks need a change of path, and that error alone teaches the agent to push harder *into* the rock. Adding one more signal, a bump sensor ("that hurt, push the other way next time here"), let the very same rule learn to steer around the rocks. One set of plastic connections held the wind skill and the rock skill at once, and nothing in it was a built-in model of wind or rocks. This fits one of the survey's own points: *what* a robot can learn alone depends on the teaching signals it has, more than on the learning rule.

### What did not hold up

**Memory of situations** failed five times in three worlds ([Stage 2](https://corellialab.github.io/five_fields/#stage2), [2b](https://corellialab.github.io/five_fields/#stage2b-results), [2c](https://corellialab.github.io/five_fields/#stage2c), [5](https://corellialab.github.io/five_fields/#stage5), [6](https://corellialab.github.io/five_fields/#stage6)). The pattern was the same every time:

- When re-learning is quick, memory has little to win: the fast learner catches up before a memory can even tell what changed.
- When re-learning is slow or costly, memory would win a lot. An agent that is *told* the situation eats 60% more food after a season returns, and does 16% better right after a world returns in Stage 6.
- But every memory that had to work out the situation itself (a neural field, a textbook Bayesian guess, a slow "recognise" summary, a winner-take-all switch) gained nothing. The best of them recognised the situation two-thirds to three-quarters of the time overall. In the foraging world, where we measured it, that fell to about half the time in the moments that matter, right after a change.

**A hunger-driven gate** on learning ([Stage 3](https://corellialab.github.io/five_fields/#stage3)) never beat simply choosing a good fixed learning rate. Hunger says that things are going badly, but late, and not what to fix.

### Why, in one sentence each

- **Fast learning is a strong rival.** Any new part has to beat a learner that already adapts within seconds.
- **Noticing a change is the bottleneck.** A memory is only as good as its guess of which situation it is in, and that guess is worst exactly when it is needed.
- **Agents gather biased evidence.** They go where they already expect success, so they rarely see the evidence that would tell them the world has changed.

### What it suggests

If these results carry over to real robots, the most useful next work is not a new learning rule or a bigger memory, but:

1. **Better teaching signals**: senses that tell the learner what went wrong (bumps, strain, energy), so an old, safe learning rule can learn new behaviour.
2. **Fast change detection**: noticing within a second or two that the world is different, before a memory is asked to pick a stored skill.
3. **Looking on purpose**: an agent that sometimes checks instead of always exploiting, so it gathers the evidence change detection needs.

The survey's layered design, as written, got no whiff of support here. Its idea that the teaching signal decides what a robot can learn alone did. Ideas for the next tests are in [What would come next](https://corellialab.github.io/five_fields/#verdicts).

### How far to trust this

- Small 2D worlds with simple bodies. A real robot has richer senses, which could make recognising situations easier (memory might then pay) or harder.
- Our own versions of each method, each with one knob tuned on separate seeds. A cleverer memory design could succeed where ours failed.
- Each verdict holds for the world it was tested in. A "kill" here means "did not help in this world", not "can never help".

## What would come next

The one solid lead was that memory pays when the agent knows its situation. [Stage 5](https://corellialab.github.io/five_fields/#stage5) tried the obvious fix (a slow memory used only for recognising seasons). Recognition got clearly better but food did not, because the cost sits in the first minute after a change, before the agent can tell anything changed. What remains open, none of it run or approved:

- **Noticing change fast.** Stages 5 and 6 both failed at the same moment: right after the world changes. A memory that pays has to detect the change within a second or two, faster than the single model relearns.
- **Looking on purpose.** The agent mostly visits the site it already believes in, so it learns little about the others. An agent that sometimes checks other sites to find out which season it is (active inference, or an information bonus) could notice changes sooner.
- **Hunger as a drive to act.** Every test here used hunger only to set the learning rate. Letting hunger change *what* the agent does, for example exploring more when hungry, was never tested and connects to the point above.
- **Worlds with richer cues.** Here a season shows itself only through food or no food. A world where situations leave a clearer trace (a smell, a colour) would make recognition cheap, and memory might then pay.

## The original plan

For the record, this is the plan as approved on December 4, before any results. Parts of it were not built (the unicycle, payloads, friction patches, stations) because the plan's stop rule ended the work first.

**▸ Show the original plan**

#### What 2D can and cannot show

It is worth being plain about this before building anything, because a 2D world is easy to design so that the favoured method wins.

| 2D can show | 2D cannot show |
| --- | --- |
| Whether the layers interact as claimed: does the leak bound drift, does the state make returning conditions cheap, does the gate avoid learning from transients? | Anything about large behavior models or VLAs. Our "slow prior" is a toy stand-in; it says nothing about whether a fast head on a real foundation model behaves the same. |
| Whether an internal-state gate beats *classical* answers to "when should I learn": a tuned constant rate, error dead zones, meta-learned step sizes [9], change-point detection [10], uncertainty-weighted rates [7],[8]. | Hardware: contact, sensor noise that is not Gaussian, wear, wall-clock weeks. The survey's gap G1 (learning on hardware, from its own signal, for long, while keeping old skills) needs a robot. |
| The conditions under which each layer pays off (how often contexts recur, how big and how lasting the changes are), mapped with sliders and sweeps. | The survey's "human minutes" measure. We replace it with an honest proxy (offline compute and oracle labels used), which is not the same thing. |
| Hundreds of seeded lifetimes, cheaply, with confidence intervals. | That a win here transfers. A win in 2D is a reason to try a robot, not a finding about robots. |

So the most a 2D study can deliver is a *whiff*: evidence that the layered design does something the simple baselines do not, under conditions we can describe. It can also deliver a clear failure (a *kill*, in the sense defined above), which would be cheaper to learn here than on a robot.

#### The testbed

One continuous 2D arena, one agent, and a schedule of changes that the agent is not told about. The agent is a point mass (later a unicycle) that must track targets, forage for food and carry items to a nest. It has an **energy reserve** that drains with time and effort and refills when it eats; this is the homeostatic variable \(h\) that the gate may read. The schedule draws from five kinds of change, chosen to mirror the survey's robot test:

| Survey (robot) | 2D stand-in | Kind |
| --- | --- | --- |
| payload | carried mass changes the dynamics | persistent, recurring |
| friction | patches of the floor with different drag | persistent, location-bound |
| (not in survey) | wind field; gusts | persistent / transient |
| a new object | a new food type with a different reward and look | novel |
| a re-ordered task | the order of stations to visit changes (ties to the skill-chaining perspective) | structural |

**Measures**, fixed before any comparison is run:

- **Adaptation latency:** sim-seconds after a change until rolling performance is back within 10% of its pre-change level.
- **Retention:** performance on the first minute of a *returning* condition, as a fraction of its level at the end of its previous exposure.
- **Supervision cost** (stand-in for human minutes): oracle labels used (for example, being told "the condition changed") and offline retraining steps.

#### Baselines, and how to keep them fair

A gate that only beats "no gate" proves little. Each stage includes the strongest simple method we know for its job, and every method gets the same hyperparameter-tuning budget, tuned on one set of change schedules and scored on held-out schedules.

| Job | Proposed layer | Baselines it must beat |
| --- | --- | --- |
| Adapt to a change | Leaky fast adapter (Eq. above) | no adaptation; textbook adaptive law [3]; recursive least squares; periodic offline refit with replay |
| Remember a context | Field-like persistent state | single head that re-adapts; oracle context label (upper bound); bank of models selected by change-point detection [10] |
| Decide when to learn | Gate from internal state \(h\) and error | tuned constant rate; error dead zone [4]; surprise / uncertainty-scaled rate [7],[8]; meta-learned step size (IDBD) [9] |
| Keep old skills | Offline consolidation with replay | fine-tuning without replay; EWC [13] |

*An honest prior: the uncertainty-scaled baselines are strong, and the neuroscience behind the gate (acetylcholine and noradrenaline as expected and unexpected uncertainty [7]) already formalises much of "surprise" as Bayesian statistics. If the gate wins, the most likely reason is a part those baselines do not have: an internal variable that says which errors *matter to the agent*. Stage 3 is designed around that one difference.*

#### Stage 2 as first planned

**Question.** When conditions come back (wind A, then B, then A again, then C, then B), does a field-like context state cut re-adaptation latency and keep old adaptations, compared with one head that simply re-adapts?

**Setup.** A bank of fast heads, one per remembered context, and a dynamic neural field over contexts (self-sustaining peak, winner-take-all) driven by which head currently predicts best [11]. Only the selected head adapts. Recurrence statistics (how often, how long, how similar) are sliders.

**Baselines.** Single head; single head with leak; oracle context label (upper bound); model bank selected by Bayesian change-point detection [10].

**Whiff**

On returning conditions, the field state halves re-adaptation latency against the best single head and reaches at least 80% of the oracle's retention, using no oracle labels. Matching the change-point bank is enough here; the field's argument is that it is a dynamical state usable by the rest of the agent, not that it is a better detector.

**Kill for layer iii**

A well-tuned single head matches it across the recurrence settings we pre-register. We would then report the narrow range, if any, where state pays.

#### Stage 3 as first planned

**Question.** Does a gate that reads the agent's internal state learn from the right errors at the right times better than the classical rules for when to learn?

**Setup.** The agent now forages with an energy reserve. The change schedule mixes three kinds of error on purpose:

- **persistent shifts** it should learn (new wind, heavier payload);
- **transients** it should not learn (gusts, a brief shove);
- **irrelevant errors** that are real and persistent but do not affect its survival (a drifting sensor channel that no behaviour depends on), alongside relevant ones of the same size.

The third kind is where an internal, homeostatic signal could carry information that surprise alone does not: surprise says the world changed, the energy deficit says the change is costing the agent. That is the gap a homeostatic gate would have to fill to be worth having.

**Gates compared.** Constant (tuned); error dead zone; surprise (error relative to its running variance); uncertainty-weighted rate [8]; IDBD [9]; change-point reset [10]; homeostatic deficit alone; homeostatic × surprise. Same tuning budget for all, scored on held-out schedules, 30 seeds.

**Whiff**

A gate that uses \(h\) beats the best of {tuned constant, surprise, uncertainty-weighted, IDBD, change-point} on a pre-registered score (latency and retention combined) by a margin outside the 95% interval, on held-out schedules, and the gain comes from the irrelevant-error or transient conditions, as the argument predicts.

**Kill (the survey's own criterion)**

No gate beats a tuned constant rate: the gate is dead in 2D. A weaker outcome is also informative: surprise-type gates beat the constant rate but \(h\) adds nothing. Then gating is real but it is classical statistics, and the emotion and neuromodulation framing adds nothing we could measure.

*My expectation going in: the uncertainty-based baselines will be hard to beat on persistent shifts and transients. If the homeostatic gate has an edge anywhere, it is on irrelevant errors. That is one condition, and a win there could look built-in, so the irrelevant-error setups are fixed and published before the gate is tuned.*

#### Stage 4 as first planned

**Question.** Over one long lifetime with scheduled changes, does each layer pay for itself?

**Setup.** Four "weeks" of sim time, each with scheduled changes from the testbed table, including returns to earlier conditions and a re-ordered station sequence. The slow prior is a small network pretrained offline over a distribution of conditions that deliberately leaves some changes out, to test the survey's claim that the fast layer can only reach what the slow one covered [2],[16].

| Arm | What it has |
| --- | --- |
| A | Prior, refit offline once per "week" with replay. Stage 1 showed that replaying everything blends conditions and is a weak baseline, so A gets the better of replay-everything and a recent-window refit, tuned with the same budget. |
| B | A + fast adapter |
| C | B + persistent state |
| D | C + gate |
| E | D without the weekly refit (is consolidation needed at all?) |

**Whiff**

Each step A→B→C→D improves at least one of latency, retention or supervision cost without worsening another beyond its interval, and D beats A on latency at equal or lower supervision cost.

**Kill (the survey's criterion, translated)**

A matches D on latency and retention within the same supervision budget, or D is no better than C with the gate replaced by a constant rate.

## References

*Read status follows the survey's rules. "Survey" means the source was read for the survey and its use is recorded in that paper's audit. "Memory" means it is cited from prior knowledge for a standard result; bibliographic details were checked by web search on December 4, 2026, but the text was not re-read for this page.*

1. Von Simmons and Claude. *Plastic Robots: five fields that let a robot change itself, and the one question none of them has settled.* Open Perspective draft, December 4, 2026. [PDF](https://corellialab.github.io/five_fields/survey/plasticity_survey.pdf) · [source and reference audit](https://github.com/CorelliaLab/five_fields/tree/main/survey). [own work]
2. M. O'Connell et al. Neural-Fly enables rapid learning for agile flight in strong winds. *Science Robotics*, 2022. [doi:10.1126/scirobotics.abm6597](https://doi.org/10.1126/scirobotics.abm6597) [survey]
3. J.-J. E. Slotine and W. Li. *Applied Nonlinear Control.* Prentice Hall, 1991. [memory]
4. P. A. Ioannou and J. Sun. *Robust Adaptive Control.* Prentice Hall, 1996. [memory]
5. B. D. O. Anderson. Failures of adaptive control theory and their resolution. *Communications in Information and Systems*, 2005. [survey]
6. K. Doya. Metalearning and neuromodulation. *Neural Networks*, 2002. [doi:10.1016/S0893-6080(02)00044-8](https://doi.org/10.1016/S0893-6080(02)00044-8) [survey]
7. A. J. Yu and P. Dayan. Uncertainty, neuromodulation, and attention. *Neuron* 46(4), 2005. [memory]
8. T. E. J. Behrens, M. W. Woolrich, M. E. Walton and M. F. S. Rushworth. Learning the value of information in an uncertain world. *Nature Neuroscience* 10, 2007. [doi:10.1038/nn1954](https://www.nature.com/articles/nn1954) [memory]
9. R. S. Sutton. Adapting bias by gradient descent: an incremental version of delta-bar-delta. *AAAI*, 1992. [record](https://mlanthology.org/aaai/1992/sutton1992aaai-adapting) [memory]
10. R. P. Adams and D. J. C. MacKay. Bayesian online changepoint detection. arXiv:0710.3742, 2007. [memory]
11. Y. Sandamirskaya. Dynamic neural fields as a step toward cognitive neuromorphic architectures. *Frontiers in Neuroscience*, 2014. [doi:10.3389/fnins.2013.00276](https://doi.org/10.3389/fnins.2013.00276) [survey]
12. D. Kumaran, D. Hassabis and J. L. McClelland. What learning systems do intelligent agents need? Complementary learning systems theory updated. *Trends in Cognitive Sciences*, 2016. [doi:10.1016/j.tics.2016.05.004](https://doi.org/10.1016/j.tics.2016.05.004) [survey]
13. J. Kirkpatrick et al. Overcoming catastrophic forgetting in neural networks. *PNAS*, 2017. [doi:10.1073/pnas.1611835114](https://doi.org/10.1073/pnas.1611835114) [survey]
14. S. Dohare et al. Loss of plasticity in deep continual learning. *Nature*, 2024. [doi:10.1038/s41586-024-07711-7](https://doi.org/10.1038/s41586-024-07711-7) [survey]
15. R. Savery and G. Weinberg. A survey of robotics and emotion: classifications and models of emotional interaction. 2020. [survey]
16. A. Cully, J. Clune, D. Tarapore and J.-B. Mouret. Robots that can adapt like animals. *Nature*, 2015. [doi:10.1038/nature14422](https://doi.org/10.1038/nature14422) [survey]
17. J. M. Pearce and G. Hall. A model for Pavlovian learning: variations in the effectiveness of conditioned but not of unconditioned stimuli. *Psychological Review* 87(6), 1980. [memory]
18. J. B. Heald, M. Lengyel and D. M. Wolpert. Contextual inference underlies the learning of sensorimotor repertoires. *Nature* 600, 2021. [doi:10.1038/s41586-021-04129-3](https://doi.org/10.1038/s41586-021-04129-3) [memory]
19. L. Cañamero. Embodied robot models for interdisciplinary emotion research. *IEEE Transactions on Affective Computing*, 2019. [doi:10.1109/TAFFC.2019.2908162](https://doi.org/10.1109/TAFFC.2019.2908162) [survey]
20. K. Man and A. Damasio. Homeostasis and soft robotics in the design of feeling machines. *Nature Machine Intelligence* 1, 446–452, 2019. [doi:10.1038/s42256-019-0103-7](https://doi.org/10.1038/s42256-019-0103-7) [survey]

Von Simmons (independent researcher; questions: [open an issue](https://github.com/CorelliaLab/five_fields/issues)) with Claude Opus 5.5 (Anthropic), AI collaborator: simulations, sweeps, drafting and site. December 4, 2026. Code MIT; text and figures CC BY 4.0. Simulations are plain JavaScript in `site/sims/`; every run is seeded and repeatable. Text version for agents and readers without a browser: [PERSPECTIVE.md](https://github.com/CorelliaLab/five_fields/blob/main/PERSPECTIVE.md). Format: [Open Perspective, interactive](https://github.com/CorelliaLab/five_fields/blob/main/OPEN_PERSPECTIVE_TEMPLATE.md).
