# Range notation reference

The analyzer accepts range text in three notations. The notation is a compact way to describe
a weighted set of combinations. It is used in the starting-range editor, the chart presets,
and the manual range pins.

## Hold'em

Hold'em notation uses two ranks, an optional `s` or `o` for suited/offsuit, and an optional
`:weight` suffix.

```
AA           pair of aces
AKs          ace-king suited
AKo          ace-king offsuit
A2s+         A2s, A3s, ..., AQs, AKs
A5s-A2s      A5s, A4s, A3s, A2s
55-22        pairs from fives down to twos
AKo:50       offsuit ace-king at 50% weight
```

Rules:

- A pair is two identical ranks, e.g. `TT`.
- A non-pair needs a suitedness tag, `s` or `o`.
- An interval must share the high card and the suitedness. `A2s-A5s` is valid; `A2s-K5s` is
  not.
- A pair interval must run high to low. `55-22` is valid; `22-55` is not.
- The weight suffix is an integer from 0 to 100. `:0` removes the class; `:100` is full weight.
- Ranges are combined with commas or whitespace.

The 169 classes are the 13 pairs, 78 suited hands, and 78 offsuit hands. The grid displays them
in the familiar 13×13 layout.

## Omaha Hi-Lo

Omaha notation uses four rank slots. Each slot can be a rank or a `*` wildcard. An optional
suit tag selects a suit-shape partition, and an optional weight sets the pattern weight.

```
AA**         pair of aces plus any two cards
A2**         an ace, a deuce, plus any two
AA-99**      pair interval with two wildcards
AKQJ/ds      double-suited (2+2)
AKQJ/rainbow four suits (1+1+1+1)
AKK*/211     three suits (2+1+1)
AsKsQsJs     exact four-card pin
```

Suit tags:

| Tag                     | Meaning                 |
| ----------------------- | ----------------------- |
| `4`                     | all four cards one suit |
| `31`                    | 3+1                     |
| `22` or `ds`            | 2+2 (double-suited)     |
| `211`                   | 2+1+1                   |
| `1111`, `rainbow`, `rb` | one of each suit        |

A pair interval needs two wildcards: `AA-99**`. An exact pin uses specific cards, e.g.
`AsKsQsJs`; it describes one combination.

## 5-card draw

Draw notation uses five rank slots, with the same wildcard and suit-tag grammar.

```
AAK**            pair of aces, a king, plus any two
AKQJ9/flush      five-card flush by ranks
A234*/4flush     four-flush
AAKQ*/221        two-suited shape
AsKsQsJs9s       exact five-card pin
```

Suit tags:

| Tag                      | Meaning           |
| ------------------------ | ----------------- |
| `5` or `flush`           | all five one suit |
| `41` or `4flush`         | 4+1               |
| `32`                     | 3+2               |
| `311`                    | 3+1+1             |
| `221`                    | 2+2+1             |
| `2111` or `rainbow`/`rb` | 2+1+1+1           |

A pair interval needs three wildcards: `99-22***`. Exact pins use five specific cards.

## Weights and merge behavior

Every notation can take a `:weight` suffix. The weight is a relative density from 0 to 100.
The analyzer supports two import modes:

- **Replace:** the new text replaces the current range.
- **Merge:** the new text is merged with the current range. A token replaces an existing
  pattern with the same ranks and suit shape, so the last token wins. Overlapping patterns
  give a hand the highest matching weight.

A zero weight turns a pattern off but keeps its row in the editor; it adds no hands. The
Hold'em Range tab's notation editor has **Import**, **Export / copy**, and **Merge** controls.
The Omaha and 5-card draw range editors use a notation box that **replaces** the starting
range; they do not yet have separate export or merge buttons. The notation shown in that box
is the current pattern and exact-pin representation, using numeric suit tags such as `/22`
and `/1111`.

## Range size limits

Omaha and draw ranges expand to sparse combinations. A range that expands past the active
combination budget is rejected with an error instead of silently exhausting memory. The error
message tells you to narrow the range. This is a safety limit, not a strategic judgment.

The active-combination limit is 250,000 combinations. A full Omaha range (270,725) is above
the limit; a full draw range (2,598,960) is far above it. Use narrower ranges, or exact pins
when you know the hand.

## Presets

The analyzer includes positional presets:

- Hold'em: 14 presets, including `UTG_open`, `BTN_open`, `BB_defend_vs_BTN`, and
  `BB_3bet_vs_BTN`.
- Omaha Hi-Lo: namespaced `omaha_*` presets for the same ten-handed positions, including
  `omaha_UTG_open`, `omaha_BTN_open`, `omaha_BB_defend_vs_BTN`, and
  `omaha_BB_3bet_vs_BTN`.
- 5-card draw: namespaced `draw_*` presets, including `draw_UTG_open`, `draw_BTN_open`,
  `draw_BB_defend_vs_BTN`, and `draw_BB_3bet_vs_BTN`.

The presets are playable baseline assumptions, not solved ranges. The labels use `UTG+1`,
`MP+1`, etc. where the position name has a plus.

## Examples to copy

Hold'em:

```
22+,A2s+,K9s+,QTs+,JTs,T9s,98s,ATo+,KJo+     a wide button-ish range
TT+,AJs+,KQs,AKo                             a tight value range
A5s-A2s:50,AJo:50,KQo:50                     partial-weight bluffs
```

Omaha:

```
AA**,A2**,A3**,KK**,QQ**,AKK*,AQQ*,AKQJ       a tight Omaha range
AAKK/ds,AKQJ,KQJT/ds,QJT9/ds                  premium double-suited hands
A2**/ds,A3**/ds                               suited-wheel structures
```

Draw:

```
AAK**,AAQ**,KKA**,QQK**,AKQJ9/flush,AKQJT     a tight draw range
AAK**,AAKK*,KKA**,AAKQ*,AKQJ9/flush           a premium draw range
A234*/4flush,AKQJ9/flush                       draw-oriented hands
```

## Common notation errors

- `AK` without `s` or `o`: a non-pair must be suited or offsuit.
- `A2-K5s`: intervals must share the high card and suitedness.
- `22-55`: pair intervals must run high to low.
- `AA*` in Omaha: four slots are required; `AA**` is a pair plus two wildcards.
- `AKQJ` in draw: five slots are required; `AKQJ*` is a four-rank hand plus a wildcard.
- A range that expands past the active-combination limit: narrow it or use exact pins.

If the notation is rejected, the analyzer shows the error token and a message. Fix the token
and re-import; the previous range is not silently replaced.
