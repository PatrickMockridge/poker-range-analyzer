# Developer documentation

This directory documents how the Poker Range Analyzer is built. Poker rules and strategy live
in the companion book:

- **Live book:** https://patrickmockridge.github.io/poker-range-analyzer/book/
- **Book source:** [`book/src`](../book/src)
- **Live app:** https://patrickmockridge.github.io/poker-range-analyzer/

## Read by task

| Task                                                | Start here                                  |
| --------------------------------------------------- | ------------------------------------------- |
| Understand the app's data flow                      | [Architecture](architecture.md)             |
| Understand state formally (λ/π) and the spec audit  | [State management](state-management.md)     |
| Work on a game format                               | [Games](games.md)                           |
| Work on the AI hand simulator                       | [Hand simulator](simulator.md)              |
| Work on ranges, notation, profiles, or conditioning | [Range model](range-model.md)               |
| Work on the Rust/WASM engine or worker pool         | [Calculation engine](calculation-engine.md) |
| Add or change a one-click book example              | [Scenarios](scenarios.md)                   |
| Run, test, or debug locally                         | [Development](development.md)               |
| Understand the test and verification suite          | [Testing](testing.md)                       |
| Publish the app and book                            | [Deployment](deployment.md)                 |
| Manage a change, approval, or rollback              | [Change control](change-control.md)         |
| Edit the book                                       | [Book authoring](book.md)                   |
| Work on the statistical notebooks or Part XI        | [Statistical notebooks](notebooks.md)       |
| Check model assumptions                             | [Limitations](limitations.md)               |

## Reviews and improvement plans

- [Five-card draw UI review — December 2026](reviews/2026-12-five-card-draw-ui-review.md)
- [Poker-player adversarial review — December 2026](reviews/2026-12-poker-player-adversarial-review.md)
- [Improvement plan — five-card draw (December 2026)](improvement-plan.md)
- [Improvement plan — poker-player review (December 2026)](improvement-plan-2026-12-poker-player.md)

## Poker background

When a technical topic depends on poker rules or strategy, the docs link to the corresponding
book chapter. Reader-facing links use the deployed book; source links in [Book authoring](book.md)
point at `book/src`.

Useful starting points:

- [Where you're losing](https://patrickmockridge.github.io/poker-range-analyzer/book/where-youre-losing/overview.html)
- [Using the app: open and load](https://patrickmockridge.github.io/poker-range-analyzer/book/using-the-app/open-and-load.html)
- [Hold'em drills](https://patrickmockridge.github.io/poker-range-analyzer/book/drills/holdem-drills.html)
- [Texas Hold'em conventions](https://patrickmockridge.github.io/poker-range-analyzer/book/part-2-games/texas-holdem.html)
- [Omaha Hi-Lo: what changes](https://patrickmockridge.github.io/poker-range-analyzer/book/part-2-games/omaha-hi-lo.html)
- [5-card draw: what changes](https://patrickmockridge.github.io/poker-range-analyzer/book/part-2-games/five-card-draw.html)
- [How ranges become beliefs](https://patrickmockridge.github.io/poker-range-analyzer/book/part-3-engine/ranges-to-beliefs.html)
- [Profiles and trust](https://patrickmockridge.github.io/poker-range-analyzer/book/part-3-engine/profiles-and-trust.html)
- [EV and fold equity](https://patrickmockridge.github.io/poker-range-analyzer/book/part-3-engine/ev-and-fold-equity.html)
