**Street:** turn · **Pot:** 280 chips · **Actions:** 6 · **To act:** You (BTN)

**Seed:** 20261212 · **Trials:** 10,000

| Player | Equity | Chips | Win | Tie | ±95% |
| --- | ---: | ---: | ---: | ---: | ---: |
| You (BTN) | 37.8% | 105.8 | 35.1% | 5.4% | 0.92pp |
| Opponent (BB) | 62.2% | 174.2 | 59.5% | 5.4% | 0.92pp |

| Action | EV | Expected all-fold | Called EV | Required | ±95% (chips) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Check | 105.8 | — | — | — | ±2.6 |
| Bet 93 | 188.9 | 56.3% | 70.4 | — | ±3.5 |
| Bet 140 | 184.8 | 56.3% | 67.3 | — | ±4.1 |
| Bet 210 | 177.7 | 56.3% | 44.6 | — | ±4.9 |
| Bet 280 | 166.8 | 56.3% | 23.3 | — | ±5.8 |
| Bet 860 | 97.9 | 56.3% | -138.7 | — | ±13.0 |

### Same decision, different opponent assumptions

| Villain profile | Call EV | Check EV | Best aggressive EV | Aggressive action | Fold equity |
| --- | ---: | ---: | ---: | --- | ---: |
| balanced | — | 106.1 | 174.9 | Bet 93 | 47.0% |
| tight | — | 105.8 | 188.9 | Bet 93 | 56.3% |
| lag | — | 108.4 | 171.2 | Bet 93 | 42.5% |
| passive | — | 97.3 | 134.5 | Bet 93 | 35.4% |
| station | — | 101.6 | 112.8 | Bet 93 | 19.1% |
| bluffy | — | 104.3 | 168.8 | Bet 93 | 43.5% |

| Trust | Call EV | Check EV | Best aggressive EV | Aggressive action | Fold equity |
| --- | ---: | ---: | ---: | --- | ---: |
| 0% | — | 98.0 | 152.5 | Bet 93 | 43.3% |
| 25% | — | 100.2 | 162.5 | Bet 93 | 46.9% |
| 50% | — | 102.5 | 173.4 | Bet 93 | 50.9% |
| 80% | — | 105.8 | 188.9 | Bet 93 | 56.3% |
| 100% | — | 104.6 | 191.1 | Bet 93 | 57.0% |

### Seed sweep: noise versus the interval

| Seed | Check EV | Call EV | Best aggressive EV | Aggressive action | Fold equity | ±95% (chips) |
| --- | ---: | ---: | ---: | --- | ---: | ---: |
| 20261212 | 105.8 | — | 188.9 | Bet 93 | 56.3% | ±3.5 |
| 20261213 | 103.2 | — | 186.2 | Bet 93 | 55.8% | ±3.5 |
| 20261214 | 105.9 | — | 192.4 | Bet 93 | 57.0% | ±3.5 |
| 20261215 | 107.8 | — | 191.7 | Bet 93 | 56.0% | ±3.5 |
| 20261216 | 105.3 | — | 191.9 | Bet 93 | 56.6% | ±3.5 |

Hold'em fold equity is the model's expected all-fold probability; variant fold equity is the sampled all-fold frequency. The EV identity uses the sampled all-fold probability.

Monte Carlo estimates at the seed and trial count shown; another seed moves these values within the 95% interval.
