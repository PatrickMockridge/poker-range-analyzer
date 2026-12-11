# Set the profile and trust

A profile is the model's assumption about how a player bets with each kind of hand. Trust says
how much of the posterior should come from that assumption rather than from the previous range.
These are the two controls that decide what "the range" means in every tab.

## Before you start

<a class="open-in-analyzer" data-example="holdem-river-second-pair" data-tab="policy" data-setup="0" href="../../?example=holdem-river-second-pair&amp;tab=policy&amp;setup=0">Open the river bluff-catcher on the Profile tab ↗</a>

## Do this

1. Open the **Profile** tab.
2. Choose a built-in profile for each seat with
   <span class="ui" data-control="policy.profile">Profile</span>. The app ships balanced, tight,
   lag, passive, station, and bluffy.
3. Move <span class="ui" data-control="policy.trust">Trust the model</span> from 0% to 100%.
   At 0% the posterior follows the previous range; at 100% it follows the profile.
4. Adjust the sixteen frequency sliders with
   <span class="ui" data-control="policy.frequency">Value / Medium / Draw / Air × Bet / Fold / Call / Raise</span>.
   Each slider changes how likely the profile is to take that action with that bucket.
5. Read the profile description and the trust percentage beside the slider.

<figure class="screenshot">
  <img src="../images/app/05-profile-tab.png" alt="The Profile tab showing the opponent profile, trust slider, and per-bucket frequency sliders." />
  <figcaption>Profile and trust. The frequencies are per bucket and per facing action; trust controls how strongly the posterior follows them.</figcaption>
</figure>

## What the app did

Changing a profile replaces that seat's frequency table. Moving trust reweights the likelihood
used at every action for that seat. Neither control edits the action line or the prior range:
they change the interpretation of the actions that are already recorded.

This is why the same hand can produce different ranges for a tight opponent and a station. The
cards did not change. The assumption about what the bet means did.

## Try it

1. Open the river example on the Profile tab.
2. Set the opponent to Tight and note the call EV on the EV tab.
3. Change the profile to Station and rerun EV.
4. Move trust from 100% to 0% and rerun again. The three answers show how much of the decision
   rests on the profile.

## Common mistakes

- **Treating a profile as a solver.** It is a stated assumption with hand-tuned frequencies, not
  a game-theoretic equilibrium.
- **Changing trust without rerunning.** Equity and EV results on screen were computed at the old
  trust; rerun to see the new posterior.
- **Tuning sixteen sliders to force an answer.** Prefer a built-in profile and a trust level,
  then use the sensitivity tables to see how fragile the answer is.

## Related concepts

- [Profiles, trust, and the posterior](../part-3-engine/profiles-and-trust.md)
- [Bayes, likelihood, and the posterior range](../math/bayes-and-beliefs.md)
- [Advanced to pro: exploitation, assumptions, and model risk](../part-6-tiers/advanced-pro.md)
