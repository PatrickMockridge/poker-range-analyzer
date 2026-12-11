# Worked 5-card draw hands

These two hands show the draw game's central contrast: a made pat hand that wants value, and
a missed draw that wants fold equity. Both use exact known cards so the arithmetic is
reproducible.

## Example 1: a pat flush against a three-card draw

### The situation

Heads-up, fixed-limit. You are on the button with an ace-high flush:
<span class="card black">A♠</span> <span class="card black">K♠</span>
<span class="card black">Q♠</span> <span class="card black">J♠</span>
<span class="card black">9♠</span>. You stand pat.

The opponent holds <span class="card red">A♥</span>
<span class="card red">A♦</span> <span class="card black">2♣</span>
<span class="card red">3♦</span> <span class="card red">4♥</span> and draws three, keeping
the aces. The exact replacements are <span class="card black">7♣</span>
<span class="card red">8♦</span> <span class="card red">T♥</span>, so the opponent ends with
a pair of aces.

<a class="open-in-analyzer" data-example="draw-pat-flush-value" href="../../?example=draw-pat-flush-value">Open this hand in the analyzer ↗</a>

### Setup

| Item      | Value                                                                                                                                                                          |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Game      | 5-card draw, fixed-limit                                                                                                                                                       |
| Players   | 2                                                                                                                                                                              |
| Stacks    | 1,000 each                                                                                                                                                                     |
| Blinds    | 10 / 20                                                                                                                                                                        |
| Button    | You                                                                                                                                                                            |
| Your hand | <span class="card black">A♠</span> <span class="card black">K♠</span> <span class="card black">Q♠</span> <span class="card black">J♠</span> <span class="card black">9♠</span> |
| Opponent  | <span class="card red">A♥</span> <span class="card red">A♦</span> <span class="card black">2♣</span> <span class="card red">3♦</span> <span class="card red">4♥</span>         |
| Draw      | You stand pat; opponent draws 3 to <span class="card black">7♣</span> <span class="card red">8♦</span> <span class="card red">T♥</span>                                        |

### Action line

| Street   | Action                             | Pot after |
| -------- | ---------------------------------- | --------: |
| Predraw  | You raise to 40, opponent calls 20 |        80 |
| Draw     | Opponent draws 3; you stand pat    |        80 |
| Postdraw | Opponent checks; you to act        |        80 |

### What the ranges say

Both hands are fixed, so the equity is exact. The generated table shows hero at 100% and the
opponent at 0%. The EV table shows the postdraw decision.

{{#include generated/draw-pat-flush-value.md}}

The value bet is profitable. The opponent's profile is Tight; the analyzer estimates a 56.3%
fold probability with a pair of aces facing a postdraw bet. That fold equity plus the called
branch produces an EV of 97.5 chips for a bet of 40, compared with 80 for checking. The exact
numbers depend on the profile; the structure is what matters.

Why would a pair of aces fold? The tight profile folds medium hands facing a bet. The opponent
does not know the hero has a flush; from their perspective, the hero's pat hand range contains
flushes, straights, and strong pairs. The fold is a range decision, not a hand decision.

### The decision

Bet the fixed size. Checking gives up value against the opponent's calling range. Betting wins
the pot immediately some of the time and gets called by worse hands the rest of the time.

The alternative — checking to induce a bluff — is weaker in fixed-limit because the opponent
is out of position and has already checked. There is no reason to give a free card.

### Tier lenses

> **Fundamentals lens —** A pat flush is a strong hand. Bet it for value.
>
> **Intermediate lens —** The opponent's draw count tells you they likely have a pair or a
> draw. The pat flush is ahead of that range.
>
> **Advanced lens —** The opponent's fold equity comes from their profile, not from their
> exact hand. A station calls; a tight player folds.
>
> **Pro lens —** In fixed-limit, the value bet is usually automatic with a pat flush. The
> interesting decision is the size of the pot you build before the draw and whether you can
> induce a bluff on the end.

## Example 2: the missed flush draw bluff

### The situation

Heads-up, fixed-limit. You hold <span class="card black">A♠</span>
<span class="card black">K♠</span> <span class="card black">Q♠</span>
<span class="card black">J♠</span> <span class="card black">2♣</span>. You draw one,
discarding the <span class="card black">2♣</span> and receiving
<span class="card red">3♦</span>. You miss the flush; your final hand is A-K-Q-J-3 with four
spades, ace-high.

The opponent stands pat with <span class="card red">A♥</span>
<span class="card red">A♦</span> <span class="card black">5♣</span>
<span class="card red">5♦</span> <span class="card red">7♥</span>: two pair, aces and
fives.

<a class="open-in-analyzer" data-example="draw-missed-flush-bluff" href="../../?example=draw-missed-flush-bluff">Open this hand in the analyzer ↗</a>

### Setup

| Item      | Value                                                                                                                                                                          |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Game      | 5-card draw, fixed-limit                                                                                                                                                       |
| Players   | 2                                                                                                                                                                              |
| Stacks    | 1,000 each                                                                                                                                                                     |
| Blinds    | 10 / 20                                                                                                                                                                        |
| Button    | You                                                                                                                                                                            |
| Your hand | <span class="card black">A♠</span> <span class="card black">K♠</span> <span class="card black">Q♠</span> <span class="card black">J♠</span> <span class="card black">2♣</span> |
| Opponent  | <span class="card red">A♥</span> <span class="card red">A♦</span> <span class="card black">5♣</span> <span class="card red">5♦</span> <span class="card red">7♥</span>         |
| Draw      | Opponent stands pat; you draw 1 to <span class="card red">3♦</span>, missing the flush                                                                                         |

### Action line

| Street   | Action                             | Pot after |
| -------- | ---------------------------------- | --------: |
| Predraw  | You raise to 40, opponent calls 20 |        80 |
| Draw     | Opponent stands pat; you draw 1    |        80 |
| Postdraw | Opponent checks; you to act        |        80 |

### What the ranges say

{{#include generated/draw-missed-flush-bluff.md}}

The equity table is brutal: hero 0%, opponent 100%. The opponent has two pair; the hero has
ace-high. The EV table is equally clear under the tight profile: checking is worth 0; betting
40 is worth −40 because the opponent never folds. The bluff has no fold equity against this
profile and this range.

The result is not a claim that bluffing is always bad. It is a claim that this bluff, against
this opponent, with this profile, is bad. Change the profile to a tight player who folds too
much, and the EV can improve. Change it to a calling station, and it gets worse.

### The decision

Check. The opponent's pat hand is two pair, and the tight profile does not fold it. The hero's
story — a missed flush draw — is not credible enough to overcome the opponent's hand strength.
The pot is small; the bluff risks the same amount as the value bet in the previous example, but
without the equity.

The broader lesson is that a missed draw is not a reason to bluff. The reason to bluff is the
opponent's folding range. In this hand, the folding range is empty.

### Tier lenses

> **Fundamentals lens —** Do not bluff a player who does not fold. Check and move on.
>
> **Intermediate lens —** Compare the bluff's fold equity with its cost. A bluff that never
> folds is worse than checking.
>
> **Advanced lens —** The opponent's pat range is strong. A credible bluff would need blockers
> to the opponent's strong hands and a story that is consistent with the hero's line.
>
> **Pro lens —** Against a station, the value of a missed draw is zero; against a folder, the
> same hand can be a profitable bluff. The hand does not change; the opponent does.

## What to take away

- A pat hand wants value; a missed draw wants fold equity.
- The draw count is public information; use it.
- The postdraw EV is a one-street decision; the opponent's profile drives the fold branch.
- Against a calling station, a missed draw is not a bluff candidate.
- The analyzer's exact-draw mode makes the arithmetic reproducible; the hidden-draw mode is
  the realistic version.

> **Try it:** Open the missed-flush example and change the opponent's profile to Bluffy. Rerun
> EV. Then change it to Calling Station. The equity does not change, but the EV does. That is
> the difference between hand strength and fold equity.
