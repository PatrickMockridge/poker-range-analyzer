# Executive summary: the three games compared

The three formats share the same deck and the same five-card rankings, but they ask different
questions. This is the format map: the differences that change a range decision. Read it after
the Omaha and draw chapters, and again after you have played each format in the analyzer.

## At a glance

|                       | Texas Hold'em                     | Omaha Hi-Lo                               | 5-card draw               |
| --------------------- | --------------------------------- | ----------------------------------------- | ------------------------- |
| **Hole cards**        | 2                                 | 4                                         | 5                         |
| **Board**             | 5, dealt 3/1/1                    | 5, dealt 3/1/1                            | none                      |
| **Showdown rule**     | best five of seven                | exactly 2 hole + 3 board for high and low | best five hole cards      |
| **Low half**          | no                                | A–5, 8-or-better, five distinct ranks     | no                        |
| **Default betting**   | no-limit                          | pot-limit                                 | fixed-limit               |
| **Public draw count** | no                                | no                                        | yes, 0–5                  |
| **Typical strength**  | range advantage and board texture | two-way value and quartering              | draw counts and pat hands |
| **Common mistake**    | overvaluing top pair              | overvaluing a bare low                    | chasing without the price |

## What changes

### Hand values

In Hold'em, a pair of aces is a premium hand and a flush is a monster. In Omaha Hi-Lo, a bare
pair of aces may be a high-only hand on a low board, and a flush may be worthless if the low
half is live and the board pairs. In draw, a pat flush is a made hand, but a player who draws
three may still make a full house or quads.

The same five-card ranking does not imply the same strategic value. The **other half of the
pot** and the **public draw count** change the value of the hand.

### Information

Hold'em and Omaha reveal the board and the betting. Draw reveals the draw count. That public
count is the draw game's board texture: it tells you what kind of hand the opponent is
building, even when the exact cards are hidden.

### Betting

No-limit Hold'em lets you apply maximum pressure with a single bet. Pot-limit Omaha caps the
bet relative to the pot, which makes pot geometry and commitment thresholds central. Fixed-limit
draw caps the bet size, which makes pot odds and multiway calling more important and makes it
harder to blow an opponent off a draw.

### Multiway pots

Omaha Hi-Lo is often a multiway game because low draws and high hands can both have equity. A
three-way pot with a low and two high hands has three different ways to win. Hold'em multiway
pots are more about shared board cards and the risk of being dominated. Draw multiway pots are
about the number of live players, the draw counts, and the chance that someone stands pat with
a monster.

## What stays the same

- **Position matters.** Acting last is an advantage in every format.
- **Ranges are beliefs.** Every action changes what a player can hold.
- **Equity is not enough.** Price and fold equity decide whether a hand is worth continuing.
- **Blockers matter.** Card removal changes the number of combinations in every range.
- **Assumptions matter.** A profile is a model of a player, not a fact.

## How the analyzer switches formats

The analyzer's setup panel has a game selector. Changing the game clears incompatible actions,
hole cards, and ranges after confirmation, and sets the variant's default betting structure:
no-limit Hold'em, pot-limit Omaha Hi-Lo, fixed-limit 5-card draw. You can then change the
betting structure for any hand.

The inspector tabs stay the same in name, but their contents adapt:

- **Range:** Hold'em uses the 13×13 grid; Omaha and draw use pattern rows and notation.
- **Composition:** Hold'em shows value/medium/draw/air; Omaha splits high and low; draw shows
  made/draw/air and the draw-count distribution.
- **Equity:** Omaha adds high, low, scoop, and quartered; draw adds the postdraw-only rule.
- **EV:** Omaha adds high/low shares; draw is postdraw-only.

That consistency is deliberate. Once you understand the belief model, the format is a change
of inputs, not a change of method.

## The three sample spaces

| Game        | Hole combinations | Five-card subsets per showdown | Split market |
| ----------- | ----------------: | -----------------------------: | ------------ |
| Hold'em     |             1,326 |          21 best-five of seven | No           |
| Omaha Hi-Lo |           270,725 |          60 (2 hole + 3 board) | High and low |
| 5-card draw |         2,598,960 |                1 postdraw hand | No           |

The numbers are why the games feel different. Hold'em's 1,326 combinations make exact
enumeration plausible in simple spots; Omaha's 60 evaluations per player make each trial
expensive; draw's 2,598,960 hands make the draw itself the uncertainty. The belief model is the
same in all three; the sample space and the settlement are not. The derivations are in
[Counting the sample space](../math/counting-the-sample-space.md) and
[Side pots, split pots, and settlement](../math/side-pots-and-settlement.md).

> **Fundamentals lens —** Pick one format and learn its rules cold before switching. The same
> words mean different things in different games.
>
> **Intermediate lens —** Compare the same hand across formats. A hand that is strong in
> Hold'em may be a fold in Omaha Hi-Lo.
>
> **Advanced lens —** Use the format's structure to choose your study focus: board texture in
> Hold'em, quartering and two-way value in Omaha, draw counts in draw.
>
> **Pro lens —** Format selection is a table-selection decision. Play the game where your edge
> is largest, and do not import assumptions from one format into another.
