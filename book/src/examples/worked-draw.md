# Worked 5-card draw hands

These two hands show the draw game's central contrast: a made pat hand that wants value, and a
missed draw that wants fold equity. Both use exact known cards, so the arithmetic is
reproducible. The contrast is the fold branch: the pat hand's opponent can fold; the missed
draw's opponent has two pair and will not.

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

<a class="open-in-analyzer" data-example="draw-pat-flush-value" data-tab="ev" data-setup="0" href="../../?example=draw-pat-flush-value&amp;tab=ev&amp;setup=0">Open this hand in the analyzer ↗</a>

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

### 1. The decision

Bet or check the fixed limit of 40? Both hands are known. The opponent has a pair of aces; you
have a flush. The only uncertainty is whether the opponent calls.

### 2. The prior, counted

The hand is fixed. The draw arithmetic is still worth counting:

```
C(52,5) = 2,598,960 five-card hands
C(47,3) = 16,215 three-card replacement sets
```

The opponent's exact three replacements are known, so there is no sampling: the result is
deterministic. The 16,215 is the size of the space the draw came from, not a number the app
samples here.

### 3. The likelihood of the action

Fixed hands; the recorded actions are Carry. There is no posterior update. The fold branch in
the EV uses the opponent's profile, which is a separate model from the range update.

### 4. The posterior

The posterior is each fixed hand. The relevant object is the EV response.

### 5. Equity

{{#include generated/draw-pat-flush-value.md}}

The hero has 100% and the opponent 0%, with a 0.00pp interval. The board is not random — there
is no board — and both hands are known, so every trial is identical. That is a deterministic
sample.

### 6. The EV branches

The postdraw EV is a one-street bet:

```
Pot before the bet: 80
Bet:                40
Final pot if called: 160
```

The opponent's EV response bucket for a pair in five-card draw is **Medium**: the response
model maps two pair and better to Value, any pair to Medium, and the rest to Air. The tight
profile folds Medium hands 55% of the time and calls 42%; the fold probability is
`55/(55+42) = 56.7%`, and the sampled all-fold frequency in the table is 56.3%.

The Composition tab uses a finer made-hand classification, so its labels are not the same
scale as the response buckets:

| Bucket | Composition tab                              | EV response model (postdraw)      |
| ------ | -------------------------------------------- | --------------------------------- |
| Value  | two pair or better; pair of queens or better | two pair or better                |
| Medium | pair of jacks or lower                       | any pair                          |
| Draw   | unpaired four-flush or straight draw         | — (a missed draw is Air postdraw) |
| Air    | everything else                              | everything else                   |

The branch arithmetic:

```
Fold branch:   +80 (the pot, with the bet returned)
Called branch: +120 (hero's 100% share of 160, minus the 40 added)
EV = 0.563 × 80 + 0.437 × 120
   = 45.0 + 52.4
   = 97.5
```

Checking is worth 80: the hero wins the pot with the flush. The bet adds 17.5 chips by folding
the opponent's pair sometimes. The value comes from both branches: the hero wins when called
and wins more often when the opponent folds.

### 7. Sensitivity

The generated sensitivity block shows the profile effect:

| Profile  | Best aggressive EV | Fold equity |
| -------- | -----------------: | ----------: |
| balanced |              105.3 |       36.8% |
| tight    |               97.5 |       56.3% |
| lag      |              108.1 |       29.8% |
| bluffy   |              105.1 |       37.3% |

The trust rows are flat because both hands are fixed; trust has nothing to infer. The profile
still moves the EV because the profile controls the opponent's fold response. A lag or bluffy
opponent folds less, but the called branch is so strong that the bet remains profitable.

### 8. The decision

Bet 40. Checking gives up value against the opponent's calling range; betting wins the pot
immediately some of the time and gets called by worse hands the rest of the time. The
alternative — checking to induce a bluff — is weaker in fixed-limit because the opponent is out
of position and has already checked.

### 9. Four lenses

> **Fundamentals lens —** A pat flush is a strong hand. Bet it for value.
>
> **Intermediate lens —** The opponent's draw count tells you they likely have a pair or a
> draw. The pat flush is ahead of that range.
>
> **Advanced lens —** The fold equity comes from the profile, not from the exact hand. A
> station calls; a tight player folds. The draw variant's response bucket treats a pair as
> medium.
>
> **Pro lens —** In fixed-limit, the value bet is usually automatic with a pat flush. The
> interesting decision is the pot you build before the draw and whether you can induce a bluff
> on the end.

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

<a class="open-in-analyzer" data-example="draw-missed-flush-bluff" data-tab="ev" data-setup="0" href="../../?example=draw-missed-flush-bluff&amp;tab=ev&amp;setup=0">Open this hand in the analyzer ↗</a>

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

### 1. The decision

Bet 40 as a bluff or check and give up? The hero has ace-high; the opponent has two pair. The
bluff needs the opponent to fold.

### 2. The prior, counted

The hand is fixed. The draw arithmetic:

```
C(52,5) = 2,598,960 five-card hands
C(47,1) = 47 one-card replacements
```

The hero's exact replacement is known, so the result is deterministic. The 47 is the size of
the space the draw came from.

### 3. The likelihood of the action

Fixed hands; recorded actions are Carry. No posterior update.

### 4. The posterior

The posterior is each fixed hand. The relevant object is the fold branch.

### 5. Equity

{{#include generated/draw-missed-flush-bluff.md}}

The equity table is brutal: hero 0%, opponent 100%, interval 0.00pp. The opponent has two pair;
the hero has ace-high. The result is a deterministic sample.

### 6. The EV branches

The hero has zero equity. A pure bluff of 40 into 80 needs a fold frequency:

```
F* = B / (P + B)
   = 40 / 120
   = 33.3%
```

The opponent's two pair is a **Value** response bucket in the draw variant. The tight profile
folds Value hands 0% of the time; every profile in the sensitivity block also folds Value 0%.
The actual fold equity is 0%.

```
EV(bet) = 0 × 80 + 1 × (−40) = −40
EV(check) = 0
```

The bluff loses the full bet every time. It is not a close decision.

### 7. Sensitivity

The generated sensitivity block is flat: every profile and every trust level gives the same
0% fold equity and the same −40 EV. The opponent's two pair is in a bucket that none of the
profiles folds. More trust cannot help; the hands are fixed and the response bucket is Value.

### 8. The decision

Check. The opponent's pat hand is two pair, and the profile does not fold it. The hero's story —
a missed flush draw — does not overcome the opponent's hand strength. The pot is small; the
bluff risks the same amount as the value bet in the previous example, without the equity.

The broader lesson: a missed draw is not a reason to bluff. The reason to bluff is the
opponent's folding range. In this hand, the folding range is empty.

### 9. Four lenses

> **Fundamentals lens —** Do not bluff a player who does not fold. Check and move on.
>
> **Intermediate lens —** Compare the bluff's fold equity with its cost. A bluff that never
> folds is worse than checking.
>
> **Advanced lens —** The opponent's pat range is strong. A credible bluff would need blockers
> to the opponent's strong hands and a story consistent with the hero's line.
>
> **Pro lens —** Against a station, the value of a missed draw is zero; against a folder, the
> same hand can be a profitable bluff. The hand does not change; the opponent does.

## What to take away

- A pat hand wants value; a missed draw wants fold equity.
- The draw count is public information; use it.
- The postdraw EV is a one-street decision; the opponent's profile drives the fold branch.
- A pure bluff needs `B/(P+B)` folds; with zero fold equity, it loses the full bet.
- With fixed hands and a complete draw, the result is a deterministic sample. The 0.00pp
  interval is not an exact enumeration.

> **Try it:** Open the missed-flush example and change the opponent's profile to Bluffy. Rerun
> EV. Then change it to Calling Station. The equity does not change, but the EV does. The
> response bucket, not the hand strength, decides the fold branch.
