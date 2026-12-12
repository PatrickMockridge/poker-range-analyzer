# 5-card draw strategy: pat hands, draws, and the draw round

Five-card draw is a game of information. The draw count is public, the exact cards are hidden,
and the betting is usually fixed-limit. The player who reads the draw counts and values pat
hands correctly has a large edge.

## Pat hands

A **pat hand** is a hand that stands pat: a straight, a flush, a full house, quads, or a strong
pair that is not worth breaking. Pat hands are the value core of the game.

The strength of a pat hand depends on:

- its category (a flush beats a straight, a full house beats a flush);
- its rank (a king-high flush beats a queen-high flush);
- the opponent's draw count (a pat hand against a three-card draw is stronger than against a
  one-card draw);
- the betting action (a pat hand that has been raised is often strong).

A pat hand is not automatically the best hand. An opponent who draws one can make a flush; an
opponent who draws three can make a full house. The public draw count tells you the risk.

## Draw counts

The draw count is the most important public information in the game:

- **Stand pat (0):** a made hand or a bluff. The range is polarized.
- **Draw 1:** often a four-flush or open-ended straight draw, or an attempt to improve two
  pair.
- **Draw 2:** often a three-card flush or straight draw with two other cards.
- **Draw 3:** often a pair hoping for trips or two pair.
- **Draw 4 or 5:** often a high-card hand with little chance.

The analyzer's draw model conditions the range on the observed count and then samples hidden
replacements. The posterior range is narrower than the predraw range because the count is
evidence. The Composition tab shows the made/draw/air mix and the draw-count distribution.

## Position

Position matters in two places:

- **Before the draw:** at a table of three or more, the button acts last predraw and can see
  the action before deciding. Heads-up, the button posts the small blind and acts first.
- **After the draw:** the first live player to the left of the button acts first postdraw,
  including heads-up, and the button acts last again.

Acting last after the draw is a large advantage because you see who drew how many cards before
you decide whether to bet, check, or fold. A pat hand in position can value-bet with more
confidence; a draw in position can take a free card or bluff with more information.

## Fixed-limit strategy

In fixed-limit draw:

- the bet size is fixed;
- the raise cap limits the number of raises;
- pot odds are easier to calculate;
- you cannot blow an opponent off a draw with a huge bet;
- multiway pots are common because the price is fixed.

The fixed-limit structure makes the draw count and the pot odds central. A draw with the right
price is worth chasing; a draw without the price is not. The analyzer's EV tab compares the
fixed-size bet with checking and calling **after the draw**. It does not price the predraw call
or draw decision: that would require simulating the draw and the second betting round, which is
outside the current model. Use the pot-odds arithmetic above for the predraw price and the
postdraw EV tab for the betting decision; the app does not produce a predraw equity or EV
number.

## Breaking a pat hand

Breaking a pat hand is usually a mistake, but there are exceptions:

- a small straight or flush against a player who stands pat and raises;
- a pair that is unlikely to win a showdown but has a chance to improve;
- a deceptive play against a player who reads pat hands as strong.

The analyzer can model a draw from a pat hand if you enter the exact discards and replacements.
The EV tab shows the postdraw value. Use it to test whether breaking the hand is justified.

## Drawing to a flush or straight

A flush draw has nine outs; a straight draw has four or eight, depending on whether it is open
or gutshot. In draw, the replacement happens all at once, and the postdraw betting is the final
street. The probability of completing a one-card draw is approximately the number of outs
divided by the remaining cards. The analyzer samples the hidden replacements and computes the
postdraw equity.

The key strategic point is that a draw is not free. You pay a bet before the draw and may face
another bet after. The implied odds depend on the opponent's tendency to pay off and the
strength of your made hand when you hit.

## Bluffing after a missed draw

A missed draw is the classic bluff candidate. The postdraw betting round is the last chance to
win the pot without a showdown. The bluff is profitable when:

- the opponent's draw count suggests a weak made hand;
- the opponent is capable of folding;
- your story is credible;
- the price is right.

The analyzer's missed-flush example shows the calculation. Against a tight opponent, the bluff
may have fold equity; against a calling station, it has almost none. The EV tab compares the
bluff with checking.

## Value betting a pat hand

A pat hand can be bet for value when the opponent's draw count suggests a worse made hand.
Against a player who draws three, a pat flush is a strong value bet. Against a player who
stands pat, the value is thinner. The analyzer's EV tab shows the called EV and the fold
equity for each candidate.

## Common draw mistakes

- **Chasing without the price.** A draw is only profitable if the pot odds and implied odds
  justify it.
- **Ignoring the draw count.** A player who draws three is not representing a flush.
- **Bluffing a calling station.** The fold equity is too low.
- **Standing pat with a weak hand and calling a bet.** If you stand pat, you are representing
  strength; calling with a weak pat hand is often worse than folding.
- **Breaking a strong pat hand for a speculative draw.** The made hand is usually worth more.

## The replacement arithmetic

The draw is a finite sample. A three-card draw has `C(47,3) = 16,215` possible replacement sets;
a two-card draw has 1,081; a one-card draw has 47. The probability of improving depends on the
hand shape:

```
Four-flush, draw 1:                 9/47 = 19.15%
Three-flush, draw 2 (both hearts):  C(9,2)/C(47,2) = 3.33%
Open-ended straight, draw 1:        8/47 = 17.02%
Two pair to full house, draw 1:     4/47 = 8.51%
```

These are card probabilities, not equity against the opponent's range. The opponent's draw count
tells you how much of their range is still drawing; the public count is information. The app
samples the actual replacement and evaluates the final hand. The derivation is in
[Probability, price, and the odds of improving](../math/probability-and-price.md).

> **Fundamentals lens —** Learn the draw counts and what they usually mean. Do not chase without
> the right price.
>
> **Intermediate lens —** Use position and the draw count together. Acting last after the
> draw is a large informational advantage.
>
> **Advanced lens —** Mix your draw counts and pat-hand frequency so the public count does not
> give away your hand.
>
> **Pro lens —** The postdraw betting round is where the information asymmetry pays. Strong
> players exploit predictable draw counts and predictable pat-hand ranges.

## Drill this

- [Two pair against a two-card draw](../drills/draw-drills.md)
- [Pair against a three-card draw](../drills/draw-drills.md)
- [Bluff-catching a two-card draw](../drills/draw-drills.md)
