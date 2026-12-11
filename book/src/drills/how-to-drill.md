# How to use the drills

A drill is one decision. The point is not to read an answer; it is to commit to one first, then
make the app tell you what your assumptions imply.

Each drill has the same five parts:

1. **The spot** — the variant, the stacks, your hand, and the decision.
2. **Predict** — a folded prompt with the questions to ask. Write your answer down before you
   open it.
3. **Do it in the app** — a link that loads the exact hand on the EV tab, then numbered steps
   that name the controls.
4. **The engine's answer** — a generated table committed with the book. It is not hand-written;
   it is the same engine the app runs at the same seed.
5. **Tier lenses** — one sentence at each skill level, plus a link to the concept chapter.

The app and the book use the same scenario definitions, so the numbers you see after opening a
drill are the numbers in the table. If they differ, the book is stale and `npm run book:numbers`
needs to run.

## A method that works

1. **Predict before you click.** Write one sentence: action and reason.
2. **Open the drill.** Confirm the player to act and the price.
3. **Run EV.** Do not change the profile first.
4. **Compare the ranking**, not just the best action. If your action is second by a small
   amount, your reasoning may still be right.
5. **Stress the assumption.** Change the opponent's profile or the trust slider and rerun. Ask
   which assumption the answer depends on.
6. **Write the lesson in one line.** "Against a tight range, call; against a station, raise" is
   a better takeaway than "the solver says call."

## The drill library

| #   | Drill                                    | Variant     | Decision                | Chapter                               |
| --- | ---------------------------------------- | ----------- | ----------------------- | ------------------------------------- |
| 1   | Ace-king facing a three-bet              | Hold'em     | 4-bet / call / fold     | [Hold'em drills](holdem-drills.md)    |
| 2   | King-nine suited in the big blind        | Hold'em     | call / fold / three-bet | [Hold'em drills](holdem-drills.md)    |
| 3   | Continuation bet on a dry king-high flop | Hold'em     | bet / check             | [Hold'em drills](holdem-drills.md)    |
| 4   | Combo draw facing a turn bet             | Hold'em     | call / fold / raise     | [Hold'em drills](holdem-drills.md)    |
| 5   | River bluff with the ace of spades       | Hold'em     | bet / check             | [Hold'em drills](holdem-drills.md)    |
| 6   | Thin value with top pair                 | Hold'em     | bet / check             | [Hold'em drills](holdem-drills.md)    |
| 7   | Nut low draw facing a pot bet            | Omaha Hi-Lo | call / fold / raise     | [Omaha Hi-Lo drills](omaha-drills.md) |
| 8   | Nut low on a paired board                | Omaha Hi-Lo | call / fold / raise     | [Omaha Hi-Lo drills](omaha-drills.md) |
| 9   | Quartering risk on the river             | Omaha Hi-Lo | call / fold / raise     | [Omaha Hi-Lo drills](omaha-drills.md) |
| 10  | Two pair against a two-card draw         | 5-card draw | bet / check             | [5-card draw drills](draw-drills.md)  |
| 11  | Pair against a three-card draw           | 5-card draw | bet / check             | [5-card draw drills](draw-drills.md)  |
| 12  | Bluff-catching a two-card draw           | 5-card draw | call / fold / raise     | [5-card draw drills](draw-drills.md)  |

## If a drill feels too easy

Raise the difficulty by changing the assumption, not the hand:

- set the opponent to the profile that most punishes your answer;
- move trust to 0% and then 100%;
- load the same drill again and pick the opposite action, then run EV and explain the gap.

The eight fuller worked examples in [Part VIII](../examples/worked-holdem.md) show the same
method with a complete hand: setup, action line, ranges, composition, equity, EV, and pots.
