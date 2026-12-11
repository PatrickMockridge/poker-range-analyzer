# Limitations

## Model assumptions

- **Profiles are assumptions, not GTO.** The six built-in profiles are behavioral archetypes.
  The trust slider and manual range pinning are the escape hatches.
- **Independent beliefs.** Each seat is conditioned on its own actions and public cards; the
  beliefs are not a strategic equilibrium.
- **One-street EV.** Opponents fold or call; there are no re-raises, future streets, implied
  odds, or multi-street planning.
- **Bucket-based fold probability.** Bet size changes the pot math but not the opponent's fold
  probability in this version.
- **No ICM, straddles, or BB ante.** EV is chip EV.
- **Folded players' unseen cards are ignored** for removal. Only known cards are removed.
- **Manual overrides are node-local.** Editing earlier state can make downstream overrides
  unreachable; the app flags it rather than silently rewriting.

## Equity and EV

- Monte Carlo results have sampling error; the 95% interval describes that error, not model
  error.
- Sharded runs merge per-shard statistics; the pooled interval is an approximation.
- Exact heads-up equity is not sharded.
- Draw equity and EV are postdraw-only; pre-draw would require simulating the draw and the
  second betting round.
- Omaha variant profiles map the richer high/low/two-way taxonomy onto the same four policy
  buckets; this is an approximation.
- Omaha bucket percentiles and draw post-draw beliefs are sampled.
- Fixed-limit raise-cap and odd-chip rules are one documented convention; room variations and
  heads-up exceptions are simplified.

## UI and performance

- Conditioned beliefs are computed synchronously on the main thread. The heavy kernels run in
  WASM, but a very slow device may see a frame hitch on draw-precise settings.
- The WASM package is fetched on load (~100 KB gzipped); if instantiation fails, the app uses
  the TypeScript engine.
- Changing earlier state can invalidate downstream manual overrides; the UI flags them.
- The book example loader accepts only bundled scenario ids; arbitrary state is not
  serialized into URLs.

## Rules conventions

- Supports 2–10 players.
- Fixed-limit defaults: small bet = big blind, big bet = 2× big blind, raise cap 4.
- Pot-limit raises use `currentBet + potBefore + toCall`.
- Short all-in raises do not reopen betting.
- Heads-up button posts the small blind and acts first preflop.
- Omaha Hi-Lo: A–5 low, 8-or-better, five distinct ranks, exactly 2 hole + 3 board.
- Draw: all-in players are skipped and treated as standing pat; deck exhaustion is surfaced.

For the poker-facing discussion, see the book's
[Assumptions and limits](https://patrickmockridge.github.io/poker-range-analyzer/book/reference/assumptions-and-limits.html)
page and [Advanced to pro](https://patrickmockridge.github.io/poker-range-analyzer/book/part-6-tiers/advanced-pro.html).
