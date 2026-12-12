# Poker-player adversarial review — December 2026

> **Post-review status (12 December 2026):** remediation is tracked in the
> [governed improvement plan](../improvement-plan-2026-12-poker-player.md) and all 23 findings
> were implemented locally; release is pending. This document remains the pre-fix evidence
> baseline.

## Scope and method

This is a whole-product review of the Poker Range Analyzer and its companion book, written from
the two poker-player audiences the product claims to serve:

- **Intermediate range learner.** Knows position, ranges, and pot odds; is starting to see why
  range play matters; wants to learn and review their own spots without a coach.
- **Advanced analyst.** Compares lines and sizings, reasons about blockers and multiway pots, and
  wants credible analysis of Omaha Hi-Lo and five-card draw.

The review is adversarial in method, not in tone. For each area the product makes a claim, the
review tried to falsify it in the running app and in the book, then cross-checked the result in
the engine. A documented limitation is not a finding by itself; the finding is where the
presentation contradicts the limitation, hides it at the point of decision, or draws a strategic
conclusion the model cannot support.

- **Build:** `3307e26` on `main`; local production build, Chromium at 1440×1000.
- **Surface:** analyzer, simulator review, Hold'em, Omaha Hi-Lo, five-card draw, and the book
  chapters and generated examples that make player-facing claims.
- **Method:** sixteen scripted runs through `scripts/review/drive.mjs`, plus direct reading of the
  generated tables, engine, and book. Selected evidence is in
  [artifacts/2026-12/poker-player](artifacts/2026-12/poker-player).
- **Limit:** these are simulated expert lenses, not interviews with real players. There is no
  solver or GTO baseline; the review tests internal consistency, poker rules, and whether the
  numbers support the teaching. Physical accessibility, mobile layout, and load were covered by
  the earlier UI review and are not re-audited here.

## What works

The core calculator is sound where it is exact, and the product is unusually candid about where
it is not.

- **Range arithmetic and notation.** Importing `AA,KK,AKs:50` on the starting range produced 14.0
  combos (6 + 6 + 4 × 50%), exactly as hand-counting requires. Presets, weights, and combo counts
  agree.
- **Side pots and settlement.** The three-way side-pot example settles 900 main / 400 side,
  with equity 69.23% / 30.77% / 0.00% and a 0.00pp interval. The Pots tab shows the same layers,
  contributions, and uncalled returns.
  [equity](artifacts/2026-12/poker-player/sidepot-equity.png),
  [pots](artifacts/2026-12/poker-player/sidepot-pots.png).
- **Omaha Hi-Lo.** The quartering example reports 50% high / 25% low for the scooper and a
  100%-quartered low opponent, with chips 135/45 on a 180 pot. The 2+3 rule and the 8-or-better
  low agree with the book.
  [quartering](artifacts/2026-12/poker-player/omaha-quartering.png).
- **Five-card draw coverage.** The exact exchange is visible (`exact 2♣ → 3♦`), the resulting
  five-card hand is shown, and the Composition tab has the six draw-count bars plus the observed
  public count. These were the main defects in the earlier draw review and are fixed on this
  build. The all-in draw entry is a separate, live failure (R-02).
  [composition](artifacts/2026-12/poker-player/draw-postdraw-composition.png).
- **Model disclosure.** The EV panel states the one-street, fold-or-call restriction and the
  size-independent fold probability; the equity panel shows trials, seed, and a confidence
  interval; the profiles are labelled assumptions, not GTO; the simulator footer says the
  opponents use the same range/equity engine and that difficulty controls information, not a
  solver. [simulator setup](artifacts/2026-12/poker-player/simulator-setup.png).
- **The book's best chapters.** Part I diagnoses real leaks in plain language, Part II derives the
  price and EV identities, and the model-risk chapter separates sampling, parameter, and
  structural error better than most commercial study material. The problems below are mostly at
  the seams between that honest material and the worked answers.

## Task scorecard

| Area                     | Intermediate verdict | Advanced verdict | Summary                                                                                                           |
| ------------------------ | -------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------- |
| First run and setup      | Partial              | Pass             | Defaults are a heads-up BTN/BB table; the setup is discoverable, but the loaded presets are labelled “Custom.”    |
| Build and audit a range  | Pass                 | Pass             | Grid, notation, weights, and combo counts agree; Import/Merge/Export work.                                        |
| Record and repair a line | Pass                 | Partial          | Truncation and re-entry work; Hold'em EV analyses only seat 0 while variant EV follows the next actor.            |
| Equity and multiway pots | Pass                 | Pass             | Side-pot equity and the Pots tab reconcile with the hand.                                                         |
| Omaha Hi-Lo              | Partial              | Pass             | Scoop/quarter/high/low agree; the single-range design is explained.                                               |
| Five-card draw           | Partial              | Fail             | Post-draw analysis is auditable; predraw cannot be priced, and the all-in draw actor is wrong (R-02, R-05).       |
| EV and sizing            | Partial              | Fail             | The table is honest; the “Best” headline and the book's size-up drill overread a size-independent response model. |
| Study workflow           | Partial              | Fail             | No arbitrary-spot save/share or seed replay; the book's study loop assumes rebuilding from memory.                |
| Book consistency         | Partial              | Partial          | Strong teaching, but two drills contradict their own generated tables and one example names the wrong hand.       |

## Findings

### P1 — blocks or misleads

**R-01 · Known folded cards stay live in Omaha and draw equity/EV.** (Advanced; app)

A folded player's known cards are not dead in the variant equity or EV job. In a three-handed
Omaha state, the button was given a known hand, folded preflop, and the flop was left incomplete.
The captured worker configuration was:

```
{"deadCards":[],"playerIds":[1,2],"folded":[false,false],"board":[0,5,10]}
```

Seat 0 is absent and its four known cards are not in `deadCards`. The turn and river are sampled
without removing them, so a board card can be a card the folded player actually held. The same
builder omits folded fixed hands from the EV player list.

The Hold'em equity builder does the opposite: it adds a folded seat's fixed hand to the dead
cards. This is a variant-only correctness bug, not a disclosed limitation.

This changes equity whenever a folded hand is known — manual hand assignment in the analyzer is
one way to reach it. A poker player would reject an equity number that deals a card that was
already seen and folded.

Evidence: [dead-cards-config.txt](artifacts/2026-12/poker-player/dead-cards-config.txt),
[omaha-folded-dead.png](artifacts/2026-12/poker-player/omaha-folded-dead.png).
Code: `src/state/jobConfigs.ts:457-482` and `:493-522` (variant builders, `deadCards: []`),
`src/engine/equity/variantEquity.ts:327-335`, contrasted with
`src/state/jobConfigs.ts:296-303` (Hold'em dead cards).

Remediation: pass folded fixed hands into `deadCards` for both variant builders and add a test
with a folded known hand on an incomplete board. If the EV player list must omit folded seats,
carry their fixed hands separately as dead cards.

**R-02 · The all-in draw turn is offered to the wrong seat and then rejected.** (Both; app)

In a heads-up draw hand, the opponent was set to a 40-chip stack, called the hero's raise, and
went all-in. The draw street then named **You (BTN)** to act and offered the hero Stand pat and
Draw 1–5, while the all-in opponent (BB) had not drawn. After the hero recorded Draw 3, the
header switched to “Opponent (BB) to act,” but the entry showed `OUT_OF_TURN — It is not You
(BTN)'s turn to act`, and no draw controls were available for the opponent.

The book and `docs/games.md` say all-in players still draw; only folded players skip the draw
round. The engine's `findNextDrawer` includes all-in seats, but the UI's next-actor synthesis
uses `firstToActOnNewStreet`, which skips them. The entry form is built from that synthesis, so
it offers the drawer the replay will not accept. This is a rules-facing failure, not a model
limitation, and it makes the all-in draw turn unreachable.

Evidence: [draw-allin-draw.png](artifacts/2026-12/poker-player/draw-allin-draw.png),
[draw-allin-out-of-turn.txt](artifacts/2026-12/poker-player/draw-allin-out-of-turn.txt).
Code: `src/engine/hand/replay.ts:68-82` (`findNextDrawer` includes all-in),
`:285-288` (draw street starts with it), `:831-837` (`firstToActOnNewStreet` skips all-in),
`:874-888` (`nextActorContext` uses the latter when the round is closed),
`src/components/analyzer/VariantActionEntry.tsx:90-92,189`.

Remediation: make next-actor synthesis draw-aware — when the anticipated street is `draw`,
return the next drawer from `findNextDrawer` rather than `firstToActOnNewStreet`. Add a test
with an all-in seat at the draw street and assert that the entry and the replay agree.

**R-03 · The thin-value drill teaches a sizing conclusion the model cannot support.** (Both;
app and book)

The live EV table for `drill-holdem-thin-value-river` at Standard precision:

| Action  |    EV | Fold equity | Called EV |
| ------- | ----: | ----------: | --------: |
| Check   | 226.6 |        0.0% |       0.0 |
| Bet 80  | 237.4 |       75.5% |     229.5 |
| Bet 120 | 243.1 |       75.5% |     252.6 |
| Bet 180 | 250.9 |       75.5% |     284.4 |
| Bet 240 | 259.2 |       75.5% |     317.6 |
| Bet 880 | 344.2 |       75.5% |     665.3 |

The headline says “Best: Bet 880 · EV 344.2 · 85.0 chips ahead.” Every size has the same 75.5%
fold equity. The book drill reads this as “the larger sizes keep adding value… size up” and
shows the all-in as best. The model reaches that ranking because the opponent's fold/call
response is fixed by bucket and does not move with size; it is a pot-math comparison under a
fixed response, not evidence that a larger size is strategically better.

The app does print “Bet size changes the pot math, but opponent fold probability is bucket-based
in this version,” and the reference chapter explains the caveat. But the headline still says
“Best,” and the drill's “engine's answer” presents the artifact as the lesson. An intermediate
is likely to take the size-up rule to the table.

Evidence: [thin-value-ev.png](artifacts/2026-12/poker-player/thin-value-ev.png),
[ev-tables.txt](artifacts/2026-12/poker-player/ev-tables.txt).
Book: `book/src/drills/holdem-drills.md:286-292` and
`book/src/examples/generated/drill-holdem-thin-value-river.md:13-17`.
Engine: `src/engine/ev/candidateEv.ts:524-529`.

Remediation: label the comparison as “pot-math sensitivity under a fixed response” and suppress
“Best” when the candidates differ only by size; rewrite the drill to lead with the caveat and
show a case where changing the profile flips the ranking.

**R-04 · The Omaha nut-low drill says the raise wins because the opponent can fold, while every
raise has 0.0% fold equity.** (Both; book and app)

The drill prose says “raising is better because the opponent can fold” and “the raise wins more
because the opponent can fold.” The committed table and the live app both show 0.0% fold equity
for every raise; the raise's entire EV is the called branch:

| Action    |    EV | Fold equity | Called EV |
| --------- | ----: | ----------: | --------: |
| Call 40   | 28.76 |        0.0% |     28.76 |
| Raise 80  | 34.60 |        0.0% |     34.60 |
| Raise 160 | 46.28 |        0.0% |     46.28 |

The extra EV comes from putting more chips in with the nut low draw while the opponent's
range is value-heavy. The book gives the wrong causal explanation for a correct number. An
advanced player sees the contradiction immediately; an intermediate learns the wrong reason to
raise. The same 0.0% pattern appears in the preflop AK four-bet drill: every raise shows 0.0%
fold equity and 100% called, because the conditioning leaves only continuing hands in the
opponent's range. [ak-fourbet-ev.png](artifacts/2026-12/poker-player/ak-fourbet-ev.png).

Evidence: [omaha-nutlow-ev.png](artifacts/2026-12/poker-player/omaha-nutlow-ev.png),
[ev-tables.txt](artifacts/2026-12/poker-player/ev-tables.txt).
Book: `book/src/drills/omaha-drills.md:36-43`; generated table
`book/src/examples/generated/drill-omaha-nut-low-turn-price.md:19-20`.

Remediation: correct the prose to explain the called-branch edge and state that fold equity is
zero in this model; add a prose-versus-generated-table assertion to the book check.

**R-05 · Five-card draw cannot analyse the predraw decision, which is the decision the book
teaches.** (Both; app and book)

At predraw, the equity and EV panels correctly refuse to run and explain that pre-draw analysis
would require simulating the draw and the second betting round. That honesty is good. The
problem is that the draw strategy chapter teaches the predraw decision — whether a draw has the
right price to continue — and the product has no way to price it. The player's central draw
decision is outside the calculator.

The app manual and the reference state the postdraw-only limit. The draw strategy chapter does
not: it teaches the predraw price decision as the game's central skill without saying that the
calculator cannot answer it. A draw player following the strategy chapter reaches a decision the
app cannot price.

Evidence: [draw-predraw-ev.png](artifacts/2026-12/poker-player/draw-predraw-ev.png),
[draw-predraw-equity.png](artifacts/2026-12/poker-player/draw-predraw-equity.png),
[predraw-notes.txt](artifacts/2026-12/poker-player/predraw-notes.txt).
Code: `src/components/analyzer/VariantEvPanel.tsx:65-73,135-139` and
`src/components/analyzer/VariantEquityPanel.tsx:65-68,119-124`.
Book: `book/src/part-5-format-strategy/draw-strategy.md:61-63`;
`book/src/reference/assumptions-and-limits.md` states the postdraw-only limit.

Remediation: either add predraw equity/EV (simulating the draw and second betting round) or make
the book and manual route draw study to postdraw spots and state plainly that predraw decisions
are out of scope. Do not leave the strategy chapter implying the EV tab answers that question.

### P2 — comprehension and workflow

**R-06 · “Sevens full” names a set of sevens.** (Intermediate; app and book)

The example title and the book heading say “The short stack makes sevens full.” The board is
Q♥ 8♠ 3♦ 2♣ 7♠ and the short stack holds 7♣ 7♦ — three sevens, a set, with no pair on the board.
The same chapter's body correctly says “the short stack's set of sevens wins the main pot.” The
app's example selector repeats the wrong title, so the error is visible before the book opens.

Evidence: `src/examples/definitions/mixed.ts:7`;
`book/src/examples/worked-tough-spots.md:194,263`;
[book-audit.txt](artifacts/2026-12/poker-player/book-audit.txt).

**R-07 · The manual's Player control renames nothing.** (Intermediate; app and book)

The setup manual says “Rename a player with Player.” Clicking the player's name opens that
seat's starting range in the Range tab; there is no rename field and no rename action in the
reducer. A user following the manual lands in the range editor instead.

Evidence: `book/src/using-the-app/set-up-the-table.md:29`;
`src/components/analyzer/HandSetupPanel.tsx:246-253`;
[ui-labels.txt](artifacts/2026-12/poker-player/ui-labels.txt).

**R-08 · A fresh Hold'em table labels its positional presets “Custom.”** (Intermediate; app)

The default hero range is `BTN_open` (642 combos) and the opponent is `BB_defend_vs_BTN` (550
combos), but the Range tab's preset selector starts at “Custom / choose a 10-handed
baseline…”. A learner cannot tell that a named positional baseline is already loaded, and may
repaint or replace it without realising what was there. The same component starts from an empty
`useState('')`; it does not derive the label from the selected seat's preset.

Evidence: [first-run.png](artifacts/2026-12/poker-player/first-run.png);
`src/components/analyzer/RangeInspector.tsx:68,134`;
`src/state/analyzerReducer.ts:187-207`.

**R-09 · “EV” analyses seat 0 in Hold'em and the next actor in the variants.** (Advanced; app)

Hold'em EV returns a decision only when seat 0 is to act; selecting an opponent node produces
“It is X's turn.” Variant EV follows `nextActorContext` and can analyse an opponent's decision.
The same tab and label answer different questions depending on the game. An advanced player
reviewing a hand cannot evaluate the opponent's line in Hold'em, while the same action is
analysisable in Omaha or draw.

Evidence: `src/state/jobConfigs.ts:142-155`;
`src/components/analyzer/VariantEvPanel.tsx:61-75`.

**R-10 · The displayed seed cannot reproduce the run.** (Advanced; app)

The equity panel shows trials, elapsed time, and a seed. There is no seed input and no
“rerun with this seed” control; every Run calls `randomSeed()`. The engine is deterministic given
a seed, and the book says the same seed and trials reproduce the table, but the analyzer UI
cannot reuse the seed it just displayed.

Evidence: `src/components/analyzer/VariantEquityPanel.tsx:72-78`;
[range-seeds.txt](artifacts/2026-12/poker-player/range-seeds.txt);
book: `book/src/math/monte-carlo-and-uncertainty.md:124-130`.

**R-11 · A player's own spot cannot be saved, shared, or reopened.** (Both; app)

Only bundled `?example` ids are serialized; edits to ranges, actions, board, or profiles are not
in the URL and are lost on reload. The book's study loop says to rebuild a hand and revisit the
decision, but there is no save/load/share path for an arbitrary analyzer state; clipboard export
of one range is the only export. This is documented as a limitation, but it is the difference
between a demo and a study tool for an intermediate reviewing their own session.

Evidence: [range-seeds.txt](artifacts/2026-12/poker-player/range-seeds.txt);
`docs/limitations.md:60-62`.

**R-12 · The active-combination cap is below a full Omaha range.** (Advanced; app)

The cap is 250,000 active combos. A full Omaha range is 270,725, so the full game space cannot
be entered even before the editor's suit-shape patterns are considered; full draw is 2,598,960.
In the fresh Omaha table, the notation `****` produced 89,086 effective combos (32.91% of
270,725), not the full space, because the pattern does not enumerate every suit shape. The
error/documentation explains “narrow it,” but the product cannot analyse a genuinely full Omaha
range.

Evidence: [omaha-full-range.txt](artifacts/2026-12/poker-player/omaha-full-range.txt);
`src/engine/variant/types.ts:56`;
`book/src/reference/range-notation.md:111` and
`book/src/reference/assumptions-and-limits.md:16`.

**R-13 · “Fold equity” is two different estimators under one label.** (Advanced; app and book)

Hold'em reports the model's expected all-fold probability; the variants report the sampled
all-fold frequency. Both columns say “Fold equity.” The generated tables disclose the
distinction in a footer, but a player comparing a Hold'em EV table with an Omaha or draw table
is comparing an expectation with a sample frequency and a different trial budget. This matters
most when the numbers are close or when the user is checking a decision across games.

Evidence: `book/src/examples/generated/drill-holdem-thin-value-river.md:19` and
`drill-omaha-nut-low-turn-price.md:29`;
`book/src/reference/assumptions-and-limits.md:74-77`;
[ev-tables.txt](artifacts/2026-12/poker-player/ev-tables.txt).

**R-14 · Six profiles are defined; only four appear in any generated sensitivity grid.** (Both;
book)

The profiles chapter defines Balanced, Tight, LAG, Passive, Calling Station, and Bluffy. Every
sensitivity block in the generated examples uses balanced/tight/lag/bluffy. A player who wants
to know what Passive or Calling Station does to a decision has no worked calibration, despite
those styles being selectable in the app and used in the prose.

Evidence: `src/examples/checks.ts:367`;
`book/src/part-3-engine/profiles-and-trust.md`;
[book-audit.txt](artifacts/2026-12/poker-player/book-audit.txt).

**R-15 · The book points the reader to a sensitivity block the app does not have.** (Both;
book and app)

The model-risk chapter says “In the analyzer… read the sensitivity block,” then clarifies that
the reader should change profile and trust and rerun to reproduce the book's table. The EV tab
has Profile and Trust controls but no sensitivity block or sweep control. An intermediate
following the first instruction looks for a panel that is not there; the generated table is in
the book, not the app.

Evidence: [river-ev-no-sensitivity.png](artifacts/2026-12/poker-player/river-ev-no-sensitivity.png);
`book/src/math/model-risk-and-decision-stability.md:117-124`;
`book/src/introduction.md`.

**R-16 · Range and nut advantage are defined with a CDF, but the app has no CDF view.** (Both;
book and app)

The math chapter defines range advantage as first-order stochastic dominance and nut advantage
as mass above a threshold. The app's Composition tab shows four bucket shares; there is no CDF,
threshold selector, or threshold readout, and the app manual does not bridge buckets to the
definition. An advanced player cannot verify the book's central board-texture claim in the
product, and an intermediate is left with “value share” as a proxy.

Evidence: [holdem-composition.png](artifacts/2026-12/poker-player/holdem-composition.png)
(representative Composition tab); `book/src/math/ranges-as-distributions.md:80-106`;
`src/components/analyzer/CompositionPanel.tsx`.

### P3 — polish and consistency

- **R-17 · Combination support is 63 in one sentence and 71 in another.** The table above the
  first sentence sums to 63. `book/src/examples/worked-tough-spots.md:79,115`.
- **R-18 · Paper checks mix expected and sampled fold equity without a note.** The c-bet drill
  reconstructs with 67.2% while the table uses the sampled 67.85%; the thin-value drill uses
  75.0% against 75.4%. `book/src/drills/holdem-drills.md:138-140,289-292`.
- **R-19 · “Every formula is derived” is stronger than the book delivers.** The blocker score,
  draw-quality weights, and percentile bucket thresholds are model parameters, not derivations.
  `book/src/math/overview.md:121-124`.
- **R-20 · “+ Add player” is enabled at the five-seat draw cap and does nothing.** The setup
  button disables only at ten; the reducer clamps at the variant maximum. Clicking a sixth time
  leaves five seats and “5 of 5 players.”
  `src/components/analyzer/HandSetupPanel.tsx:330`; [ui-labels.txt](artifacts/2026-12/poker-player/ui-labels.txt).
- **R-21 · Draw EV and Composition use different pair thresholds under the same bucket names.**
  EV maps any pair to Medium; Composition maps a pair of queens or better to Value. The
  worked-draw chapter documents both scales, but the EV table does not link to the distinction at
  the point of use. `src/engine/ev/variantCandidateEv.ts:308-318`;
  `src/engine/belief/drawFeatures.ts:66-75`;
  `book/src/examples/worked-draw.md`.
- **R-22 · The advanced chapter says the analyzer's feature tables compute blockers; no feature
  or blocker table is exposed.** Blockers are internal to the belief/policy code. The EV tab
  shows consequences, not the blocker table, as the ace-blocker drill illustrates:
  [ace-blocker-ev.png](artifacts/2026-12/poker-player/ace-blocker-ev.png).
  `book/src/part-6-tiers/advanced-pro.md:39`; `src/engine/belief/features.ts`.
- **R-23 · The preflop Model is called a crude approximation, while preflop EV drills present
  precise fold-equity and called-EV numbers.** The drills use chart ranges, which is the
  recommended workflow, but the response model is still bucket-based; the drill text does not
  carry that caveat. `book/src/part-4-strategy/preflop.md:78-87`;
  `book/src/drills/holdem-drills.md:33-44`.

## Claim ledger

| Claim / promise                                             | Source                                                 | Tested                        | Verdict                                                  |
| ----------------------------------------------------------- | ------------------------------------------------------ | ----------------------------- | -------------------------------------------------------- |
| Range notation, weights, and combo counts are hand-accurate | `book/src/reference/range-notation.md`                 | Import `AA,KK,AKs:50`         | Pass — 14.0 combos                                       |
| Side pots settle by layer; uncalled chips return            | `book/src/math/side-pots-and-settlement.md`            | 900/400 example               | Pass — 69.23/30.77/0, 0.00pp                             |
| Omaha hi-lo uses exactly 2 hole + 3 board; 8-or-better low  | `book/src/part-2-games/omaha-hi-lo.md`                 | Quartering and split examples | Pass                                                     |
| Exact draw shows replacements and the resulting hand        | `book/src/using-the-app/record-the-action-line.md`     | Draw example                  | Pass — `exact 2♣ → 3♦`, after-draw hand                  |
| Composition shows the draw-count distribution               | `book/src/using-the-app/read-range-and-composition.md` | Draw example                  | Pass — six bars, observed count                          |
| All-in seats still draw                                     | `book/src/reference/assumptions-and-limits.md`         | All-in draw state             | Fail — UI offers the hero and rejects the action (R-02)  |
| Profiles are assumptions, not GTO                           | `book/src/part-3-engine/profiles-and-trust.md`         | UI copy, footer               | Pass — disclosed                                         |
| Fold probability is bucket-based, not size-based            | `docs/limitations.md`                                  | Thin-value EV                 | Disclosed in the app; the book drill overreads it (R-03) |
| EV analyses the player to act                               | `book/src/using-the-app/run-ev.md`                     | Hold'em vs Omaha              | Fail — Hold'em is seat 0 only (R-09)                     |
| Known folded cards are dead                                 | Poker rules and Hold'em builder                        | Folded known Omaha hand       | Fail — variant config keeps them live (R-01)             |
| Same seed and trials reproduce a run                        | `book/src/math/monte-carlo-and-uncertainty.md`         | Displayed seed                | Partial — engine yes, UI cannot reuse (R-10)             |
| Arbitrary state is not serialized                           | `docs/limitations.md`                                  | Edit then reload              | Holds — workflow gap (R-11)                              |
| Full Omaha range is 270,725                                 | `book/src/math/counting-the-sample-space.md`           | `****` notation and cap       | Partial — cap 250k; `****` covers 89,086 (R-12)          |
| Six profiles are documented and calibrated                  | `book/src/part-3-engine/profiles-and-trust.md`         | Generated sensitivity grids   | Partial — four profiles only (R-14)                      |
| Sensitivity is readable in the analyzer                     | `book/src/math/model-risk-and-decision-stability.md`   | EV tab                        | Partial — no block; manual reruns (R-15)                 |
| Range advantage is a CDF statement                          | `book/src/math/ranges-as-distributions.md`             | Composition tab               | Partial — buckets only, no CDF (R-16)                    |
| Generated prose matches generated numbers                   | Book drills                                            | Thin value, Omaha nut-low     | Fail (R-03, R-04)                                        |
| “Sevens full” describes the example hand                    | App title and book                                     | Board and hole cards          | Fail — set of sevens (R-06)                              |

## Corrections and non-findings

- **Unknown folded cards staying in the deck is correct.** Only known cards can be removed; the
  product's “folded players' unseen cards are ignored” note is not a bias.
- **Monte Carlo variation inside the interval is not a bug.** Fast gave 82.44% ±1.05pp and
  Precise gave 82.67% ±0.23pp on the same fixed-hand example; the difference is inside the
  noise and is not a finding.
- **The earlier draw defects are fixed.** The exact exchange, the after-draw five-card hand, the
  draw-count distribution, the exact-draw gating, and the mismatch alert all behave correctly on
  `3307e26`. They are recorded as passes, not re-reported.
- **The engine's all-in draw rule is correct; the UI synthesis is not.** `findNextDrawer`
  includes all-in seats, and the replay accepts their draw. The live failure in R-02 comes from
  the entry form using `firstToActOnNewStreet`, which skips all-in seats. The draw-conditioning
  stand-pat fallback is a separate code-path risk for an incomplete action line.
- **The simulator's “Pro” label is not a solver claim.** The setup footer says opponents use the
  same range/equity engine and that difficulty controls how much information they use. The book
  says the same. This is acceptable disclosure, though the labels could still invite overreading.
- **No exact-enumeration path in the Equity tab is not a defect.** The book and docs state the tab
  is Monte Carlo; the exact heads-up path exists elsewhere. A 0.00pp interval on a fixed,
  complete-board example is deterministic sampling, not proof of enumeration.
- **Fixed-limit, pot-limit, short-all-in, and heads-up conventions match the stated rules.** The
  code and book agree on the pot-limit formula, the short all-in not reopening betting, the
  fixed-limit raise cap, and the heads-up button posting the small blind and acting first
  preflop. The short-all-in reopening path was read in code, not reconstructed live.

## Recommended remediation order

1. **Fix variant dead cards (R-01).** This is a correctness bug; every other analytics finding
   can wait.
2. **Fix the all-in draw entry (R-02).** Make next-actor synthesis draw-aware and assert that the
   entry and replay agree when an all-in seat is first to draw.
3. **Fix the two book drills and the example title (R-03, R-04, R-06).** Regenerate after the
   prose changes and add a check that a drill's prose cannot contradict its own generated table.
4. **Decide the draw scope (R-05).** Either implement predraw equity/EV or change the draw
   strategy/manual to stop implying the app answers predraw decisions.
5. **Fix the player-facing labels and workflow (R-07, R-08, R-09, R-10, R-20).** Rename control,
   preset label, EV actor, seed input, and the draw-cap button.
6. **Add the missing bridge for range advantage (R-16).** A CDF or threshold readout in
   Composition, or an explicit manual explanation of which bucket shares are a proxy for it.
7. **Address the study-tool gaps (R-11, R-12, R-13).** Save/share a spot, explain the combination
   cap, and normalise or relabel the two fold-equity estimators.
8. **Book consistency sweep (R-14, R-15, R-17–R-19, R-21–R-23).** Profiles, sensitivity wording,
   rounding notes, and blocker/draw-bucket caveats.

## What was not tested

- Real intermediate or advanced players; these are simulated expert lenses.
- A solver or GTO baseline; no external equity/EV comparison.
- A successful recorded all-in opponent draw after the actor fix, and its conditioning
  downstream; a live short-all-in reconstruction; multi-street EV/implied odds beyond the
  one-street model.
- Exhaustive Omaha low edge cases (counterfeiting, wheel ties, odd-chip conventions) beyond the
  quartering and split examples.
- Physical screen readers, mobile targets, and load budgets; these were covered by the earlier
  UI review and the development load budget.
- Every sentence of the book; the audit targeted chapters and generated examples that make
  player-facing claims or supply numbers.

## Related documents

- [Five-card draw UI review — December 2026](2026-12-five-card-draw-ui-review.md)
- [Improvement plan — December 2026](../improvement-plan.md)
- [Developer documentation](../README.md)
- [Assumptions and limits](../../../book/src/reference/assumptions-and-limits.md)
