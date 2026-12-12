# The notebook lab: from leak to evidence

Part I names four leaks. Each one is a decision made without a number: the price, the
combinations, the fold frequency, or the range that continues. The notebooks are the bench where
you can make those numbers yourself.

This chapter is the reading order. Each leak points to the notebook that measures it, the figure
to read first, and one parameter to change. The full reference shelf is
[Part XI](../notebooks/index.md); the Refresher labs are at the back of the book.

## The broad map

The first job is to see where a range decision is worth making. The notebooks build a designed
grid of 54 river spots: six boards, three hero range constructions, three villain ranges, and
three bet sizes, with paired trials at each spot. Notebook 01 counts the combination space;
[02 Where range edge lives](../notebooks/02-range-edge.md) measures the grid;
[03 Noise, significance, and power](../notebooks/03-significance.md) separates an edge from the
noise around it.

<figure class="screenshot">
  <img src="../images/notebooks/edge-by-board.png" alt="Heatmap of mean action edge by river board and hero construction versus villain range" />
  <figcaption>Mean action edge by river board and hero construction in a designed 54-spot grid. Cells are simulations, not population estimates. Notebook simulation, not an analyzer run.</figcaption>
</figure>

The rows are boards; the columns are hero construction and villain range; the colour is the mean
edge of the best action over checking. Notebook 02 also plots each spot's edge against its
outcome SD: the upper-right of that scatter is high edge and high variance, where the decision is
real but one session cannot confirm it. A spot with a large outcome swing and no edge is a trap,
not an opportunity.

The map is a way to ask better questions. It is not a chart of what to play, and it is not a
sample of real opponents.

## Two tracks

| Track          | Notebooks | Use it when                                                                                                                            |
| -------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Broad analysis | 01–03     | You want to know where range play creates edge, how large the outcome variance is, and whether a result is distinguishable from noise. |
| Teaching       | 04–08     | You want the chart behind a formula: EV trees, range shape, Bayes, fold equity, and variance.                                          |

The broad notebooks are the map. The teaching notebooks are the derivations behind the map's
axes. You do not have to read them in number order.

## Leak-to-lab map

| Leak                            | Broad analysis | Teaching lab | Figure to read first |
| ------------------------------- | -------------- | ------------ | -------------------- |
| All four: why results are noisy | 01, 02, 03     | —            | `edge-variance-map`  |
| Overpairs and bluff-catching    | 03             | 04, 06       | `call-ev-curve`      |
| Draw overplay                   | 02             | 04, 07       | `fold-equity-sankey` |
| Semi-bluff frequency and sizing | 02             | 07, 04       | `ev-size-curve`      |
| Wet-board big pots              | 02             | 05           | `edge-by-board`      |

The two draw leaks share [Draws and semi-bluffs you overplay](draws-and-semi-bluffs.md); its lab
covers both the call price and the bet size.

The leak chapters carry the short version of each lab. The notebook chapters carry the full
figures, the generated findings, and the lab prompts. A prompt that changes a notebook parameter
is a local experiment, not a new book result; rebuild and review the artifacts before treating it
as one.

## Refresher labs

The optional Refresher has two labs of its own. They are for checking the arithmetic, not for
learning the subject for the first time.

| Refresher chapter                                                                   | Notebooks | Figure to read first |
| ----------------------------------------------------------------------------------- | --------- | -------------------- |
| [Equity, pot odds, and EV](../part-1-foundations/equity-pot-odds-ev.md)             | 04, 07    | `bet-branch-bars`    |
| [Ranges, sizing, and the four buckets](../part-1-foundations/ranges-and-buckets.md) | 01, 06    | `equity-sensitivity` |

The rules and position refreshers do not have a lab. The notebook model is Hold'em-only and holds
position fixed; it does not model realization or future streets. Notebook 05 states that limit
directly.

## How to run a lab

1. **Read the book section.** The lab box in the leak chapter names the question and the figure.
2. **Open the executed notebook.** Each notebook chapter links to its `html/` export. It is the
   full run, with no Python installation.
3. **Download the source when you want to change something.** Each chapter links to a clean
   `.ipynb`. The broad notebooks load the committed datasets; the teaching notebooks compute
   their small examples live.
4. **Change one thing at a time.** Move the price, the trust, the range, or the board. Write down
   what you expect before you rerun. The change is the lesson.

The executed HTML is a static export. A local experiment is not a book result until the artifact
is rebuilt and reviewed. The full local workflow is in
[Part XI](../notebooks/index.md).

## The model is not the app

The notebooks use a pure-Python Hold'em teaching model. They share the analyzer's card and class
encoding, river bucket rule, and profile tables, and are parity-checked against the analyzer
engine at the evaluator, combination-count, range, feature, and exact-equity boundaries. They are
still a separate model:

- one street; opponents fold or call;
- no re-raises, future streets, implied odds, ICM, or equilibrium;
- fold probability is bucket-based and size-independent;
- Monte Carlo equity, with exact enumeration only on complete boards and small matchups;
- profiles are behavioural assumptions, not GTO and not measurements of real players.

Every notebook figure and generated table is labelled **notebook model · not an analyzer run**.
The app's own limits are in [Assumptions and limits](../reference/assumptions-and-limits.md).

## Start here

- **You fold or call too often with one pair.** Start with
  [04 Pot odds and EV trees](../notebooks/04-ev-trees.md), then
  [06 Bayesian range updating](../notebooks/06-bayes.md).
- **You overplay draws.** Start with
  [07 Fold equity and sizing](../notebooks/07-fold-equity.md), then
  [04 Pot odds and EV trees](../notebooks/04-ev-trees.md).
- **You lose big pots on wet boards.** Start with
  [05 Range advantage and equity realization](../notebooks/05-range-advantage.md), then
  [02 Where range edge lives](../notebooks/02-range-edge.md).
- **You want to know whether the result is real.** Start with
  [03 Noise, significance, and power](../notebooks/03-significance.md), then
  [08 Variance, bankroll, and win-rate significance](../notebooks/08-variance.md).
- **You are not sure which leak is yours.** Read the first figure above, then open
  [01 Combinations and the shape of equity](../notebooks/01-combinations.md) and start counting.

> **Fundamentals lens —** Count the combinations before reading the chart. A range is a count of
> hands, not a feeling.
>
> **Intermediate lens —** Separate the price from the range. The same hand can be a call at one
> size and a fold at another.
>
> **Advanced lens —** Change one assumption at a time, and name whether the movement was sampling
> noise, model sensitivity, or a different branch.
>
> **Pro lens —** A notebook result is evidence about a model, not a verdict about a player. The
> value is in knowing which assumption the answer depends on.
