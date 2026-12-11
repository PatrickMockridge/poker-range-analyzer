# Setup, replay, and legal action

The analyzer is a replay machine. You give it a hand — players, stacks, cards, and actions —
and it reconstructs the state of the table from scratch every time you edit. That design
choice is why the tool can show what each action implied without storing a fragile chain of
intermediate states.

## The setup fields

The hand setup panel controls:

- **Game:** Texas Hold'em, Omaha Hi-Lo, or 5-card draw.
- **Betting structure:** no-limit, pot-limit, or fixed-limit.
- **Players:** two to ten seats, each with a label, stack, starting range, and profile.
- **Blinds and ante:** the small blind, big blind, and optional ante.
- **Button:** which seat has the button.
- **Fixed-limit settings:** small bet, big bet, and raise cap (when applicable).
- **Starting ranges:** the Hold'em grid or the variant pattern-list/notation editor.

Changing the game clears incompatible actions, hole cards, and ranges after confirmation. This
is deliberate: a Hold'em action line cannot be replayed as Omaha, and a 5-card hand cannot be
replayed as a 2-card hand.

The default setup is a two-player Hold'em hand with 1,000-chip stacks, 10/20 blinds, and the
button on seat 0. The default trust is 80%. Precision maps to fixed trial counts. Hold'em equity:
Fast 5,000, Standard 20,000, Precise 100,000. Hold'em EV: Fast 3,000; Standard 10,000 with up
to four live players or 6,000 with more; Precise 50,000. Omaha equity: 2,000 / 8,000 / 25,000.
Draw equity: 5,000 / 20,000 / 50,000. Omaha EV: 1,000 / 4,000 / 12,000. Draw EV: 2,000 /
8,000 / 20,000. The counts are fixed so a replayed job is reproducible for a given precision.

## Replay from scratch

Every edit re-runs the action list from the beginning. The replay engine derives:

- the positions from the button and seat count;
- the blinds and antes;
- whose turn it is;
- the current bet and minimum raise;
- whether the betting round is closed;
- which players are folded or all-in;
- the pot layers and uncalled returns;
- the action contexts (pot before each action, amount to call, facing a bet or all-in).

Because the state is derived, editing an earlier action automatically invalidates the later
ones in the UI. The analyzer flags unreachable manual overrides rather than silently
rewriting them.

## Decision nodes are tree nodes

Every decision in the replay is a node in the one-street tree: the acting player chooses an
action, the live opponents fold or call, and the showdown settles the pot. The EV engine samples
the chance nodes — the opponents' hands, the fold decisions, and the remaining board — instead
of enumerating them. The tree is deliberately shallow; the missing branches are the subject of
[Model risk and decision stability](../math/model-risk-and-decision-stability.md).

## Legal actions

The replay engine enforces the basics:

- You cannot act out of turn.
- You cannot check facing a bet.
- You cannot raise below the minimum.
- You cannot call more than your stack.
- You cannot act after folding or after going all-in.
- You cannot bet during the draw round.
- A short all-in raise does not reopen the betting for players who have already acted.
- Pot-limit raises use `current bet + pot before the raise + amount to call`.
- Fixed-limit rounds use the small bet on preflop/predraw and flop, the big bet on
  turn/river/postdraw, and the configured raise cap.

The **Next action** panel only offers legal controls for the player to act. If the action is
illegal, the engine will not accept it; if the action line has an error, the inspector shows
the error code and the equity/EV panels refuse to run.

## Short all-ins and re-opening the betting

Suppose the current bet is 100 and a player raises all-in to 140. The raise is only 40, below
the minimum raise of 100. Players who have already acted are not required to act again, and
the betting is not re-opened for them. A player who has not yet acted may still call the 140 or
raise if the rules allow. The analyzer implements this convention.

This rule is a frequent source of confusion in live play. The analyzer's action line makes it
visible: the pot and the action order update, and the short all-in does not create a new
betting round.

## Pot layers

When players are all-in for different amounts, replay builds the pot layers:

- the main pot, with every contributor's matched portion;
- one side pot per level of excess;
- uncalled returns for chips that no live player can match.

The Pots tab shows each layer, the eligible players, and the dead money from folded players.
The Equity tab uses the same layers when it samples showdowns, so a short stack's equity is
computed only for the pots they can win.

## Draw replay

For 5-card draw, replay also handles:

- the public draw count for each live player, including all-in players;
- exact discards and replacements for known hands;
- hidden replacements for unknown hands;
- folded players skipping the draw round;
- deck exhaustion when replacements run out; the simulator caps draw tables at five seats
  because the engine does not reshuffle.

A draw action must be recorded for each live player in draw order. Betting during the draw is
illegal. Postdraw betting cannot start until the draw round is complete.

## Variant-specific setup

- **Omaha** requires four hole cards. The board is 3/1/1. The showdown evaluator enforces
  exactly two hole + three board for both high and low.
- **5-card draw** requires five hole cards and has no board. The board panel is hidden. Equity
  and EV are postdraw-only.

The replay engine rejects a wrong hole-card count as an invalid setup. It also rejects a board
that has fewer than three cards when a flop action is recorded, and it rejects duplicate cards
across the board, fixed hands, and exact draw replacements.

## Why this matters for ranges

A range is not attached to a card; it is attached to a **decision node**. The replay engine
defines the nodes. Each action has a context: street, pot before the action, current bet,
amount to call, stack, and facing a bet or all-in. The conditioning model uses that context to
decide how likely each hand is to take the action. Without a correct replay, the posterior is
meaningless.

That is why the analyzer refuses to run equity or EV when the action line is invalid. A
beautiful equity number on an illegal hand is worse than no number at all.

> **Fundamentals lens —** Record the action line exactly as it happened. If the app rejects an
> action, the action was probably illegal in the real hand too.
>
> **Intermediate lens —** Watch the pot and the action order after a short all-in. The fact
> that betting is not re-opened changes who can raise.
>
> **Advanced lens —** Use the action contexts to understand the price each player faced, not
> just the pot size.
>
> **Pro lens —** The replay engine is a model of the rules, including house conventions. Know
> which conventions your room uses; the analyzer documents its own.
