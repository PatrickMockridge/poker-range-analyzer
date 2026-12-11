# One hand at four levels

The same hand can be understood at four different depths. The cards do not change; the
questions do. This chapter takes one turn decision and looks at it as a beginner, an
intermediate player, an advanced player, and a pro.

## The hand

You are on the button with <span class="card black">A♠</span>
<span class="card black">5♠</span>. The big blind is a tight player.

- Blinds 10/20. You raise to 60; the big blind calls.
- Flop: <span class="card black">K♠</span> <span class="card black">7♠</span>
  <span class="card red">2♥</span>. The big blind checks; you bet 80; the big blind calls.
- Turn: <span class="card black">9♣</span>. The big blind checks. You are to act.
- Pot: 280 chips. You have the nut flush draw and an ace overcard.

The analyzer's posterior for the big blind is not the preflop range; it is the range that
called preflop, checked and called the flop, and checked the turn. That range is narrower and
more value-heavy than the starting range. The hero's exact hand is fixed.

<a class="open-in-analyzer" data-example="holdem-turn-semi-bluff" href="../../?example=holdem-turn-semi-bluff">Open this hand in the analyzer ↗</a>

## The numbers

The generated table below uses a fixed seed and trial count. The browser uses a different random
seed when you press Run, so the numbers will move slightly within the confidence interval.

{{#include ../examples/generated/holdem-turn-semi-bluff.md}}

## Fundamentals lens

A beginner sees: "I have a flush draw. I have nine outs. Should I call or bet?"

The beginner questions are the right ones:

- **What is my hand?** Ace-high with a flush draw. Not a pair, not a made hand.
- **How many outs?** Nine spades make the flush. The ace may also be an out if the opponent has
  a pair of kings and no ace; that is not guaranteed, so do not count it as a full out.
- **What is the price?** The opponent has checked; there is no bet to call. Checking is free.
- **What can I win?** The pot is 280. A bet can win it now if the opponent folds.

At this level, the key insight is that a draw is not a made hand. You are not betting because
you are ahead. You are betting because you might win immediately or improve.

The beginner should notice the difference between checking and betting:

- Checking keeps the pot small and sees a free river.
- Betting risks chips to win the pot now, and can also win if the draw hits.

## Intermediate lens

An intermediate player asks: "What is my fold equity, and what size should I use?"

The opponent's range after the flop call is not the same as the preflop range. It contains more
kings, more pairs, and some draws. The turn check does not remove much; the opponent could be
checking a medium hand, a draw, or a strong hand planning to check-raise.

The semi-bluff EV formula:

```
EV(bet) = F × P + (1 − F) × [E × (P + 2B) − B]
```

The analyzer's EV table shows the fold equity and the called EV for each size. The best size in
this example is the one that balances the fold branch and the called branch. The exact number
depends on the profile; the structure is the lesson.

The intermediate player should also notice:

- The fold equity is the same for every size in the current model (a documented limitation).
  In reality, a larger bet folds more.
- The called EV is positive for the smaller sizes because the draw has equity.
- The all-in size has a worse EV because it risks too much for the additional fold equity.

## Advanced lens

An advanced player asks: "What is the composition of the opponent's range, and what does my bet
do to it?"

The Composition tab shows the posterior after the turn check. The range is value-heavy, with
some draws and air. The hero's nut flush draw has two important properties:

- **Nut potential:** if the flush comes, the hero has the nut flush, which wins the maximum.
- **Blocker:** the <span class="card black">A♠</span> blocks the opponent's nut-flush
  combinations. That makes the hero's draw stronger and the opponent's folding range
  slightly different.

The advanced player also considers the turn card:
<span class="card black">9♣</span> is a blank for the board texture; it does not complete a
straight or a flush. It may improve a hand like T9 or 98, but it does not change the range
dramatically. The hero's draw is still live, and the opponent's range is still capped by the
turn check (though not empty of strong hands).

The bet is not just a semi-bluff; it is a **range bet** with a strong draw. It puts pressure on
the opponent's medium hands and builds a pot for the times the draw hits. The advanced player
plans the river:

- If the flush hits, bet for value.
- If the board pairs, reassess; the opponent's full houses are possible.
- If the river is a blank, decide whether to barrel again based on the opponent's range and
  folding tendency.

## Pro lens

A pro asks: "What assumptions are doing the work, and what would a strong, adaptable opponent
do?"

The one-street EV is a local number. The pro knows:

- The model excludes re-raises. A strong opponent can check-raise the turn, which changes the
  value of the bet.
- The model excludes future streets. The turn bet is part of a three-street plan.
- The profile is an assumption. A tight player who check-raises turns is not well described by
  the tight profile's turn check.
- The size-independent fold probability is a limitation. A larger bet should fold more in
  reality.

The pro tests the decision across profiles and trust levels. If the bet is the best action
against a tight profile but not against a bluffy profile, the decision is exploitative. If it
is best across a range of assumptions, it is robust.

The pro also considers **blockers and range coverage**:

- The <span class="card black">A♠</span> blocks the nut flush, which is good for the hero's
  draw and for the bluff.
- The hero's hand does not block the opponent's top pair or sets, so the opponent's calling
  range is still wide.
- The bet represents a strong hand (a king, a set, or a flush draw). The hero's actual hand is
  consistent with the story.

Against a strong player, the pro may choose a size that keeps the opponent's range wide on the
river, or may check to realize equity and avoid the check-raise. The right answer depends on the
opponent's tendencies, the stack depth, and the hero's image.

## The four levels in one table

| Level            | Question                                 | Answer in this hand                                                    |
| ---------------- | ---------------------------------------- | ---------------------------------------------------------------------- |
| **Beginner**     | What do I have?                          | Ace-high with a flush draw; not a made hand.                           |
| **Intermediate** | What is the price and fold equity?       | Check is free; a bet can win now or improve. Compare sizes.            |
| **Advanced**     | What is the range composition?           | Value-heavy opponent range; nut draw + blocker; plan the river.        |
| **Pro**          | What assumptions and adjustments matter? | Profile, trust, re-raise risk, multi-street plan, opponent adaptation. |

The hand does not get a different answer at each level. It gets a deeper understanding of the
same decision. That is the progression the book is trying to teach.

> **Fundamentals lens —** If you can answer the beginner question correctly, you are already ahead
> of most players. The deeper questions build on it.
>
> **Intermediate lens —** Learn the fold-equity structure. It is the bridge between equity and
> EV.
>
> **Advanced lens —** Read composition and plan the river. The turn bet is not the end of the
> hand.
>
> **Pro lens —** Test the assumptions. The best line is the one that survives the opponent's
> adjustment, not the one that maximizes EV against a single profile.

## Drill this

- [Combo draw facing a turn bet](../drills/holdem-drills.md)
