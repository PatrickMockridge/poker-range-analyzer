# Run EV and compare candidate actions

EV answers a different question from equity: what is each legal action worth right now? The
job evaluates the candidates for the player to act—fold, check, call, and a set of bet or raise
sizes—including fold equity and the called portion.

## Before you start

<a class="open-in-analyzer" data-example="holdem-turn-semi-bluff" data-tab="ev" data-setup="0" href="../../?example=holdem-turn-semi-bluff&amp;tab=ev&amp;setup=0">Open the turn semi-bluff on the EV tab ↗</a>

## Do this

1. Open the **EV** tab.
2. Read the decision line. It names the street, the player to act, the pot, and the amount to
   call. If no decision exists, the hint explains why: the hand is over, another player is to
   act, the round is closed, or a street is missing.
3. Press <span class="ui" data-control="analyzer.ev.run">Run EV</span>.
4. Press <span class="ui" data-control="analyzer.ev.cancel">Cancel</span> to stop a run; the
   previous result stays visible.
5. Read the candidate table: action, EV, fold equity, called EV, required equity, and the 95%
   interval. Compare the best size with check or call.
6. Read the breakdown to see how fold equity and called equity combine, and the footer for the
   model assumptions.
7. The variant analyzers use <span class="ui" data-control="variant.ev.run">Run EV</span> and
   <span class="ui" data-control="variant.ev.cancel">Cancel</span>. Omaha adds high and low
   shares; draw reports postdraw EV only. Predraw draw pricing is out of scope: it requires
   simulating the draw and the second betting round. Use the draw strategy chapter's pot-odds
   arithmetic for the predraw price.
8. Set an optional seed with <span class="ui" data-control="app.seed">Seed</span> before running;
   leave it blank for a fresh random seed. The result footer shows the seed used.

<figure class="screenshot">
  <img src="../images/app/07-ev-tab.png" alt="EV candidates for a turn semi-bluff, showing fold equity, called EV, and required equity." />
  <figcaption>EV candidates. The best row is not always the largest size; fold equity and called EV move in opposite directions.</figcaption>
</figure>

## What the app did

The run fixes the current decision, enumerates the legal candidates, and samples opponent hands
from the posteriors. Each candidate is evaluated twice: the times the opponent folds, and the
times the opponent continues. The EV is the weighted sum, and the interval reflects the Monte
Carlo trials.

The decision is recomputed from the replay before the run. If you change the action line, the
selected actor, or the board, the old table becomes stale and the panel says so. The result
belongs to one street; it does not model future betting.

## Try it

1. Run EV on the semi-bluff and compare the best bet size with check.
2. Change the opponent from Tight to Station and rerun; fold equity falls, so the best size may
   change.
3. Move trust and rerun; the ranking can flip when the posterior moves.
4. Load a river hand and compare call with fold at different sizes.

## Common mistakes

- **Running EV before a decision exists.** Record the prior action first.
- **Comparing EV across streets.** Each run is one street with no re-raises or future betting.
- **Ignoring required equity.** A call can have positive EV and still be worse than folding
  when the price is wrong.
- **Trusting a single seed.** The interval tells you how much the estimate can move.

## Related concepts

- [EV, fold equity, and required equity](../part-3-engine/ev-and-fold-equity.md)
- [Expectation and the decision tree](../math/expectation-and-decision-trees.md)
- [Probability, price, and the odds of improving](../math/probability-and-price.md)
- [Semi-bluffing: draws that bet](../part-4-strategy/semi-bluffing.md)
