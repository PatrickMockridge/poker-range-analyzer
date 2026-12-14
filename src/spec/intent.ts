import type { ControlIntent } from './types';

const i = (purpose: string, visibility: string, justification: string): ControlIntent => ({
  purpose,
  visibility,
  justification,
});

/**
 * Purpose, visibility, and non-redundancy justification for every interactive control family.
 *
 * Design: the manifest row names the transition; this table names the user job (`U-PURPOSE`).
 * Duplicate purpose or justification strings are rejected so sibling families must explain
 * why both exist.
 */
export const CONTROL_INTENT: Record<string, ControlIntent> = {
  'app.mode': i(
    'Switch between the analyzer and the simulator.',
    'Both header mode buttons are always visible.',
    'Only navigation between the two application shells.',
  ),
  'app.example-select': i(
    'Load a worked example scenario into the analyzer.',
    'Visible in the header whenever examples are offered.',
    'Only entry point for curated scenarios; spot import is for user-saved state.',
  ),
  'app.precision': i(
    'Choose simulation precision and therefore trial counts.',
    'Visible in the header of both shells.',
    'Single global precision control; no per-panel duplicate.',
  ),
  'app.seed': i(
    'Enter an explicit simulation seed for reproducible jobs.',
    'Visible in the analyzer header.',
    'Only text entry for the seed; example and spot formats carry their own seeds.',
  ),
  'app.book-link': i(
    'Open the companion book documentation.',
    'Visible in the header as an external link.',
    'Only navigation link to the book from the app.',
  ),
  'app.example-book': i(
    'Open the book chapter for the currently loaded example.',
    'Visible only while a loaded example is active.',
    'Contextual deep link to the loaded example prose, distinct from the general book link.',
  ),
  'app.theme': i(
    'Open the appearance preference menu.',
    'Visible in the header on every surface.',
    'Only trigger for the ambient theme menu.',
  ),
  'app.theme.option': i(
    'Select light, dark, system, or another appearance choice.',
    'Rendered inside the open theme menu.',
    'Only control that changes the ambient theme store.',
  ),
  'app.example-error.dismiss': i(
    'Dismiss a failed example-load message.',
    'Visible only when an example fails to load.',
    'Only dismiss affordance for the example-loader error cell.',
  ),
  'review.toggle-reveal': i(
    'Toggle whether opponents are revealed in a simulated hand review.',
    'Visible in the review banner during a simulator review.',
    'Only routine that rebuilds review state with the other reveal choice.',
  ),
  'review.exit': i(
    'Leave the review and return to the simulator.',
    'Visible in the review banner during a simulator review.',
    'Only exit path from review mode back to the simulator shell.',
  ),
  'analyzer.setup.toggle': i(
    'Expand or collapse the hand setup body.',
    'Always visible in the setup panel header.',
    'Only disclosure control for setup; per-seat and spot controls live inside it.',
  ),
  'analyzer.setup.clear-actions': i(
    'Clear every recorded action while keeping seats and ranges.',
    'Visible in the setup header; disabled when no actions exist.',
    'Distinct from reset: keeps table and ranges, removes only the action line.',
  ),
  'analyzer.setup.reset': i(
    'Reset the analyzer to a fresh default hand.',
    'Visible in the setup header.',
    'Only whole-state reset; clearing actions or loading an example is intentionally narrower.',
  ),
  'analyzer.spot.export': i(
    'Download the current analyzer state as versioned JSON.',
    'Visible in the setup header.',
    'Only export path for a complete spot.',
  ),
  'analyzer.spot.import': i(
    'Load a previously exported spot JSON file.',
    'Visible in the setup header as a file input.',
    'Only file-import path for a complete spot; examples and scenarios are separate formats.',
  ),
  'analyzer.setup.variant': i(
    'Switch the analyzer between Hold’em, Omaha Hi-Lo, and five-card draw.',
    'Visible in the game selector row of setup.',
    'Only game switcher; variant replacement is a single reducer transition.',
  ),
  'analyzer.setup.betting': i(
    'Choose no-limit, pot-limit, or fixed-limit betting.',
    'Visible inside the expanded setup body.',
    'Only betting-structure selector for the analyzer.',
  ),
  'analyzer.setup.fixed-limit': i(
    'Set small bet, big bet, and raise cap for fixed-limit games.',
    'Visible only when fixed-limit betting is selected.',
    'Only editor for fixed-limit amounts; inactive in other structures.',
  ),
  'analyzer.setup.blinds': i(
    'Set the small blind, big blind, and ante.',
    'Visible inside the expanded setup body.',
    'Only blind editor; stack per seat is edited in the seat table.',
  ),
  'analyzer.setup.button': i(
    'Choose which seat holds the button.',
    'Visible inside the expanded setup body.',
    'Only button selector; positions derive from it.',
  ),
  'analyzer.setup.stack': i(
    'Edit one seat’s stack in chips.',
    'Visible per seat row in the expanded setup table.',
    'Only stack editor for a seat.',
  ),
  'analyzer.setup.profile': i(
    'Assign a betting profile to one seat.',
    'Visible per seat row in the expanded setup table.',
    'Single profile-assignment surface shared with the Profile tab rather than duplicated.',
  ),
  'analyzer.setup.edit-range': i(
    'Select a seat so its range can be edited in the inspector.',
    'Visible per seat row in the expanded setup table.',
    'Only setup shortcut to select a seat for range editing; the seat strip selects too.',
  ),
  'analyzer.setup.remove-seat': i(
    'Remove a non-hero seat before any action is recorded.',
    'Visible per removable seat; disabled with actions or at two seats.',
    'Only remove action in the setup table; the seat strip has its own compact remove.',
  ),
  'analyzer.setup.add-seat': i(
    'Add a seat up to the variant maximum before any action.',
    'Visible in the expanded setup body; disabled at the cap or with actions.',
    'Only add action in the setup table; the seat strip has its own compact add.',
  ),
  'analyzer.seat.select': i(
    'Select a seat from the analyzer seat strip.',
    'Visible per seat in the analyzer strip.',
    'Fast seat switching near the table; the setup range shortcut is the explicit edit path.',
  ),
  'analyzer.seat.remove': i(
    'Remove a seat from the compact analyzer seat strip.',
    'Visible per removable seat in the strip.',
    'Strip-side removal avoids opening setup; setup has its own table remove.',
  ),
  'analyzer.seat.add': i(
    'Add a seat from the compact analyzer seat strip.',
    'Visible in the analyzer strip when under the cap.',
    'Strip-side add avoids opening setup; setup has its own table add.',
  ),
  'variant.seat.select': i(
    'Select a seat from the Omaha or draw seat strip.',
    'Visible per seat in the variant strip.',
    'Fast seat switching for variants where setup has no per-seat range button.',
  ),
  'variant.seat.remove': i(
    'Remove a seat from the variant strip.',
    'Visible per removable seat in the variant strip.',
    'Only remove affordance on the variant surface.',
  ),
  'variant.seat.add': i(
    'Add a seat from the variant strip.',
    'Visible in the variant strip when under the cap.',
    'Only add affordance on the variant surface.',
  ),
  'hero.pick-card': i(
    'Open the card dialog for an empty hero slot.',
    'Visible per empty hero slot, two, four, or five depending on game.',
    'Trigger has only the local open transition; choosing a card is the separate card family.',
  ),
  'hero.choose-card': i(
    'Stage one card of an incomplete hero hand.',
    'Rendered as the 52 dialog cards while the hero hand is empty.',
    'Stages into the pending draft until the hand completes; replaces the replace family when locked.',
  ),
  'hero.replace-card': i(
    'Replace one card of an already locked hero hand.',
    'Rendered as the 52 dialog cards while a hero hand is locked.',
    'A locked hand replaces a slot directly; empty hands use the staging family.',
  ),
  'hero.remove-card': i(
    'Remove a filled hero card or unlock the locked hand.',
    'Visible per filled hero card slot.',
    'Only removal path for hero cards, distinct from Unlock which clears the whole hand.',
  ),
  'hero.unlock': i(
    'Clear the locked hero hand and any pending draft.',
    'Visible when a hand or pending cards exist.',
    'Whole-hand unlock; per-card removal is the separate card family.',
  ),
  'analyzer.board.clear': i(
    'Clear the flop, turn, and river.',
    'Visible when the board has at least one card.',
    'Only board-wide clear; per-card removal edits one street.',
  ),
  'analyzer.board.add-flop': i(
    'Open the card dialog to add a flop card.',
    'Visible while fewer than three flop cards exist.',
    'Trigger only opens the dialog; choosing cards is the shared board choose-card family.',
  ),
  'analyzer.board.add-turn': i(
    'Open the card dialog to add the turn card.',
    'Visible after a complete flop while no turn exists.',
    'Only turn-card dialog trigger.',
  ),
  'analyzer.board.add-river': i(
    'Open the card dialog to add the river card.',
    'Visible after a complete turn while no river exists.',
    'Only river-card dialog trigger.',
  ),
  'analyzer.board.choose-card': i(
    'Append the chosen card to the active board street.',
    'Rendered as the 52 dialog cards for flop, turn, or river pickers.',
    'Shared card-button family for board pickers; each click removes ambiguity about street from the active trigger.',
  ),
  'analyzer.board.remove-card': i(
    'Remove one board card and any later streets.',
    'Visible per board card on the street line.',
    'Only per-card removal; board clear is the separate reset.',
  ),
  'analyzer.timeline.action': i(
    'Select an action node to inspect its range.',
    'Visible per recorded action in the Hold’em timeline.',
    'Only way to select a posterior node in the Hold’em timeline.',
  ),
  'analyzer.timeline.truncate': i(
    'Truncate the action line from a chosen action onward.',
    'Visible per action in the Hold’em timeline.',
    'Only timeline truncation; clear-actions is the whole-line action.',
  ),
  'analyzer.entry.source': i(
    'Choose how the next Hold’em action’s range is derived.',
    'Visible in the next-action entry form whenever an action can be added.',
    'Draft selector for the next action only; selected-node source editing lives in the inspector.',
  ),
  'analyzer.entry.preset': i(
    'Choose the chart for a preset-sourced next action.',
    'Visible only while the entry source is preset.',
    'Only chart selector in the entry form, paired with the entry source.',
  ),
  'analyzer.entry.check': i(
    'Record a check for the next actor.',
    'Visible only when check is legal.',
    'Rendered only for legal check; no disabled state is claimed.',
  ),
  'analyzer.entry.call': i(
    'Record a call for the next actor with the exact price.',
    'Visible only when call is legal.',
    'Only call action; its lockup copy differs from generic pot sizing.',
  ),
  'analyzer.entry.fold': i(
    'Record a fold for the next actor.',
    'Visible only when fold is legal.',
    'Only fold action in the entry form.',
  ),
  'analyzer.entry.bet-fraction': i(
    'Fill the bet amount from a pot fraction.',
    'Visible only when a bet is legal, as four fraction buttons.',
    'Preset sizing for the draft input; the input allows arbitrary legal amounts.',
  ),
  'analyzer.entry.bet-input': i(
    'Type an exact bet amount.',
    'Visible only when a bet is legal.',
    'Only free numeric bet entry; fractions fill it and Confirm commits it.',
  ),
  'analyzer.entry.bet-confirm': i(
    'Commit the pending bet amount as the next action.',
    'Visible only when a bet is legal.',
    'Only commit for a bet; the input and fraction buttons edit the draft.',
  ),
  'analyzer.entry.raise-fraction': i(
    'Fill the raise-to amount from a pot fraction.',
    'Visible only when a raise is legal, as four fraction buttons.',
    'Preset raise sizing; the raise input accepts arbitrary legal totals.',
  ),
  'analyzer.entry.raise-input': i(
    'Type an exact raise-to total.',
    'Visible only when a raise is legal.',
    'Only free numeric raise entry; fractions fill it and Confirm commits it.',
  ),
  'analyzer.entry.raise-confirm': i(
    'Commit the pending raise-to total as the next action.',
    'Visible only when a raise is legal.',
    'Only commit for a raise; the input and fraction buttons edit the draft.',
  ),
  'analyzer.entry.all-in': i(
    'Commit the maximum legal all-in action for the next actor.',
    'Visible whenever the next actor has chips.',
    'One-click maximum sizing shortcut across bet, raise, or call.',
  ),
  'analyzer.inspector.tab': i(
    'Switch between Range, Composition, Profile, Equity, EV, Pots, and Coverage.',
    'Visible in the analyzer inspector tablist as seven tabs.',
    'Only tab navigation for the inspector; each panel answers a distinct question.',
  ),
  'analyzer.range.preset': i(
    'Choose the chart that supplies a Chart-basis starting range.',
    'Visible only while the starting prior basis is Chart.',
    'Prior chart selection belongs to the starting range, distinct from a selected action range.',
  ),
  'analyzer.range.source': i(
    'Choose how the selected action’s posterior range is derived.',
    'Visible in the inspector while an action node is selected.',
    'Only source selector for action ranges; the starting prior uses prior-kind.',
  ),
  'analyzer.range.chart': i(
    'Choose the chart for a Chart-sourced action range.',
    'Visible only while the selected action range source is Chart.',
    'Action-level chart choice, distinct from the starting prior chart.',
  ),
  'analyzer.range.grid-mode': i(
    'View the selected action node’s prior or posterior weights.',
    'Visible while an action node is selected.',
    'Only prior/posterior toggle for the Hold’em range grid.',
  ),
  'analyzer.range.prior-kind': i(
    'Switch the starting range between computed model, chart, and manual.',
    'Visible in the starting range panel.',
    'Only basis switcher for the starting prior; scenario basis is shown read-only.',
  ),
  'analyzer.range.prior-role': i(
    'Choose the preflop action and versus position used by the computed prior.',
    'Visible while the starting prior basis is Computed.',
    'Only role/versus input for the computed prior; chart selection is a separate basis.',
  ),
  'analyzer.range.display-mode': i(
    'Show grid cells as frequency weights or as share of range mass.',
    'Visible below the range grid.',
    'Only grid value encoding toggle; brush preview and cell text use the same mode.',
  ),
  'analyzer.range.brush': i(
    'Set the paint weight to one of five common presets.',
    'Visible when the displayed range is editable.',
    'Preset weights complement the continuous slider; each button is one fixed value.',
  ),
  'analyzer.range.brush-slider': i(
    'Set an arbitrary paint weight from zero to one hundred.',
    'Visible when the displayed range is editable.',
    'Fine-grained brush value complementing the fixed preset buttons.',
  ),
  'range.grid.cell': i(
    'Paint a starting-range hand class with the current brush weight.',
    'Rendered for all 169 cells; editable in starting-range mode.',
    'Starting-range paint family; posterior manual edits use the separate manual-cell family.',
  ),
  'range.grid.manual-cell': i(
    'Paint a pinned posterior hand class with the current brush weight.',
    'Rendered for 169 cells; editable when the selected action range is pinned.',
    'Posterior paint family; starting-range edits use the separate cell family.',
  ),
  'notation.text': i(
    'Edit a Hold’em range in compact hand notation.',
    'Visible in the starting range tab below the grid.',
    'Draft text for notation import, distinct from painting directly on the grid.',
  ),
  'notation.import': i(
    'Parse the notation draft and apply it as the starting range.',
    'Visible next to the notation draft.',
    'Only commit for notation text; merge changes how it applies.',
  ),
  'notation.copy': i(
    'Copy the current starting range as compact notation.',
    'Visible next to the notation draft.',
    'Only export/copy path for Hold’em notation.',
  ),
  'notation.merge': i(
    'Merge imported notation with the existing range instead of replacing it.',
    'Visible next to the notation draft as a checkbox.',
    'Only modifier for notation import; it holds no range data itself.',
  ),
  'policy.trust': i(
    'Blend profile likelihoods with the prior from zero to full trust.',
    'Visible on the Profile tab.',
    'Single trust value for the analyzer; every profile edit responds to it.',
  ),
  'policy.frequency': i(
    'Edit one of sixteen betting-profile action frequencies.',
    'Visible on the Profile tab as a four-by-four slider table.',
    'Only profile-frequency editor; profile assignment lives in setup.',
  ),
  'analyzer.equity.run': i(
    'Run Hold’em equity and side-pot sampling for the current state.',
    'Visible on the Equity tab when not running; disabled while inputs are invalid.',
    'Only run trigger for Hold’em equity; canceled runs return to this control.',
  ),
  'analyzer.equity.cancel': i(
    'Request cooperative cancellation of the running Hold’em equity job.',
    'Visible only while an equity job is running.',
    'Only cancel affordance for the Hold’em equity job.',
  ),
  'analyzer.ev.run': i(
    'Run Hold’em candidate EV for the acting seat.',
    'Visible on the EV tab when not running; disabled without a decision.',
    'Only run trigger for Hold’em EV.',
  ),
  'analyzer.ev.cancel': i(
    'Request cooperative cancellation of the running Hold’em EV job.',
    'Visible only while an EV job is running.',
    'Only cancel affordance for the Hold’em EV job.',
  ),
  'variant.entry.source': i(
    'Choose how the next Omaha or draw betting action’s range is derived.',
    'Visible in the variant next-action form while betting actions are available.',
    'Draft selector for the next variant action only.',
  ),
  'variant.entry.chart': i(
    'Choose the chart for a Chart-sourced next variant action.',
    'Visible only while the variant entry source is Chart.',
    'Only chart picker in the variant action entry form.',
  ),
  'variant.entry.fold': i(
    'Record a fold for the next variant actor.',
    'Visible only when fold is legal.',
    'Variant-surface fold action, separate from the Hold’em entry.',
  ),
  'variant.entry.check': i(
    'Record a check for the next variant actor.',
    'Visible only when check is legal.',
    'Variant-surface check action, separate from the Hold’em entry.',
  ),
  'variant.entry.call': i(
    'Record a call for the next variant actor.',
    'Visible only when call is legal.',
    'Variant-surface call action, separate from the Hold’em entry.',
  ),
  'variant.entry.bet-size': i(
    'Commit a bet at one of the quick pot-based sizes.',
    'Visible only when a bet is legal, as quick-size buttons.',
    'Immediate commit for common sizes; the input and confirm allow exact amounts.',
  ),
  'variant.entry.bet-input': i(
    'Type an exact bet amount for the variant entry form.',
    'Visible only when a bet is legal.',
    'Only free numeric bet entry; quick sizes commit directly.',
  ),
  'variant.entry.bet-confirm': i(
    'Commit the typed bet amount for the variant entry form.',
    'Visible when a bet is legal; disabled outside the legal range.',
    'Only commit for the typed bet amount; quick sizes bypass the draft.',
  ),
  'variant.entry.raise-size': i(
    'Commit a raise at one of the quick pot-based sizes.',
    'Visible only when a raise is legal, as quick-size buttons.',
    'Immediate commit for common raise sizes; the input and confirm allow exact totals.',
  ),
  'variant.entry.raise-input': i(
    'Type an exact raise-to total for the variant entry form.',
    'Visible only when a raise is legal.',
    'Only free numeric raise entry in the variant form.',
  ),
  'variant.entry.raise-confirm': i(
    'Commit the typed raise-to total for the variant entry form.',
    'Visible when a raise is legal; disabled outside the legal range.',
    'Only commit for the typed raise amount; quick sizes bypass the draft.',
  ),
  'variant.entry.draw-stand': i(
    'Record a stand-pat draw with zero discards.',
    'Visible in the draw round as the first draw-count button.',
    'Zero-discard shortcut distinct from choosing one through five discards.',
  ),
  'variant.entry.draw-count': i(
    'Record a draw of one through five cards, exact when discards are chosen.',
    'Visible in the draw round as five count buttons.',
    'Only direct discard-count commit; Stand pat covers zero.',
  ),
  'variant.entry.discard-toggle': i(
    'Select or deselect a known hand card to discard.',
    'Visible per hole card when the drawing seat’s hand is known.',
    'Only discard selection for an exact draw; count buttons commit without discards.',
  ),
  'variant.entry.replacement-pick': i(
    'Open the card dialog for one replacement card.',
    'Visible per discard slot when discards are selected.',
    'Trigger only opens the dialog; choosing a replacement is the choose-card family.',
  ),
  'variant.entry.choose-card': i(
    'Stage a replacement card in the draw draft.',
    'Rendered as the 52 dialog cards for replacement pickers.',
    'Only replacement-card selection into the local draw draft.',
  ),
  'variant.entry.remove-replacement': i(
    'Remove one staged replacement card from the draw draft.',
    'Visible per chosen replacement card in the draw round.',
    'Only removal path for a staged replacement; the picker trigger adds one.',
  ),
  'variant.entry.draw-exact': i(
    'Record an exact draw with all selected discards and replacements.',
    'Visible when discards are selected; disabled until every replacement is chosen.',
    'Only commit for exact known replacements; hidden replacements use the sibling button.',
  ),
  'variant.entry.draw-hidden': i(
    'Record a draw with hidden replacements for the selected discards.',
    'Visible when discards are selected.',
    'Only commit for hidden replacements; exact replacements use the sibling button.',
  ),
  'variant.timeline.action': i(
    'Select a variant action node to inspect its range.',
    'Visible per recorded action in the variant timeline.',
    'Only node-selection path on the variant timeline.',
  ),
  'variant.timeline.truncate': i(
    'Truncate the variant action line from an action onward.',
    'Visible per action in the variant timeline.',
    'Only variant timeline truncation.',
  ),
  'variant.inspector.tab': i(
    'Switch between the seven variant inspector panels.',
    'Visible in the variant inspector tablist as seven tabs.',
    'Only tab navigation for the variant inspector.',
  ),
  'variant.range.preset': i(
    'Choose the chart for a Chart-basis variant starting range.',
    'Visible only while the variant prior basis is Chart.',
    'Starting prior chart selection, distinct from the action-range chart.',
  ),
  'variant.range.prior-kind': i(
    'Switch the variant starting range between computed model, chart, and manual.',
    'Visible in the variant starting range panel.',
    'Only basis switcher for the variant prior.',
  ),
  'variant.range.prior-role': i(
    'Choose the preflop role and versus position for the variant computed prior.',
    'Visible while the variant starting prior basis is Computed.',
    'Only role input for the variant prior model.',
  ),
  'variant.range.notation': i(
    'Edit a variant range in pattern notation.',
    'Visible in the variant starting range panel.',
    'Text draft for full-range replacement, distinct from the row builder.',
  ),
  'variant.range.apply-notation': i(
    'Parse the variant notation draft and replace the starting range.',
    'Visible with the variant notation draft; disabled when parsing is not actionable.',
    'Only commit for variant notation text; row builder adds single patterns.',
  ),
  'variant.range.pattern-ranks': i(
    'Choose rank slots for a new pattern row.',
    'Visible in the pattern builder, four or five slots by game.',
    'Only rank input for the builder; it edits no range until Add pattern.',
  ),
  'variant.range.pattern-shape': i(
    'Choose the suit shape for a new pattern row.',
    'Visible in the pattern builder.',
    'Only suit-shape choice for the builder.',
  ),
  'variant.range.add-pattern': i(
    'Append the builder pattern to the starting range.',
    'Visible in the builder; disabled while the pattern is invalid.',
    'Only row-append path; notation replaces the whole range and sliders edit existing rows.',
  ),
  'variant.range.pattern-weight': i(
    'Set the relative weight of one visible pattern or class row.',
    'Visible per visible starting row.',
    'Only in-place weight editor for an existing row.',
  ),
  'variant.range.remove-pattern': i(
    'Remove one entry or pinned combo from the starting range.',
    'Visible per visible row and pinned combo.',
    'Only row removal from the variant range editor.',
  ),
  'variant.range.source': i(
    'Choose how the selected variant action’s posterior range is derived.',
    'Visible in the variant inspector while an action node is selected.',
    'Only action-range source selector for variants.',
  ),
  'variant.range.chart': i(
    'Choose the chart for a Chart-sourced variant action range.',
    'Visible only while the selected variant action source is Chart.',
    'Action-level chart choice on the variant surface.',
  ),
  'variant.range.pin': i(
    'Pin the selected node’s posterior as the action’s manual range.',
    'Visible while a variant action node is selected.',
    'Only snapshot of the posterior into the manual action range.',
  ),
  'variant.range.clear-pin': i(
    'Remove pinned manual entries from the selected action range.',
    'Visible while a variant action node is selected.',
    'Only clearing action for manual variant pins.',
  ),
  'variant.range.manual-notation': i(
    'Edit a pinned variant posterior in notation.',
    'Visible while a variant action node is selected.',
    'Draft text for manual posterior replacement, distinct from starting-range notation.',
  ),
  'variant.range.apply-manual': i(
    'Parse the manual notation draft and apply it to the selected action range.',
    'Visible with the manual notation draft; disabled when invalid.',
    'Only commit for manual posterior notation.',
  ),
  'variant.equity.run': i(
    'Run Omaha or draw equity for the current state.',
    'Visible on the variant Equity tab when not running.',
    'Only run trigger for variant equity.',
  ),
  'variant.equity.cancel': i(
    'Request cooperative cancellation of the running variant equity job.',
    'Visible only while a variant equity job is running.',
    'Only cancel affordance for variant equity.',
  ),
  'variant.ev.run': i(
    'Run Omaha or draw candidate EV for the acting seat.',
    'Visible on the variant EV tab when not running.',
    'Only run trigger for variant EV.',
  ),
  'variant.ev.cancel': i(
    'Request cooperative cancellation of the running variant EV job.',
    'Visible only while a variant EV job is running.',
    'Only cancel affordance for variant EV.',
  ),
  'sim.setup.toggle': i(
    'Open or hide simulator setup and start a new session.',
    'Visible on the setup panel, the toolbar, and the result panel as context allows.',
    'One setup-open family across three surfaces, all writing the same local cell.',
  ),
  'sim.setup.variant': i(
    'Choose the game for the simulator table draft.',
    'Visible inside the open setup panel.',
    'Only game selector for the simulator draft.',
  ),
  'sim.setup.betting': i(
    'Choose the betting structure for the simulator draft.',
    'Visible inside the open setup panel.',
    'Only betting selector for the simulator draft.',
  ),
  'sim.setup.seats': i(
    'Choose the number of seats in the simulator draft.',
    'Visible inside the open setup panel.',
    'Only seat-count control; per-seat stack and style are separate rows.',
  ),
  'sim.setup.hero': i(
    'Choose the hero seat or spectate mode.',
    'Visible inside the open setup panel.',
    'Only hero-seat selector for the simulator draft.',
  ),
  'sim.setup.blinds': i(
    'Set small blind, big blind, and ante in the simulator draft.',
    'Visible inside the open setup panel.',
    'Only blind inputs for the simulator draft; analyzer blinds are the separate analyzer setup.',
  ),
  'sim.setup.button': i(
    'Choose the initial button seat for the simulator draft.',
    'Visible inside the open setup panel.',
    'Only initial-button selector for the simulator draft.',
  ),
  'sim.setup.seed': i(
    'Enter the base seed for simulator hands.',
    'Visible inside the open setup panel.',
    'Only manual seed input for the simulator.',
  ),
  'sim.setup.seed-random': i(
    'Fill the simulator seed with a fresh random value.',
    'Visible inside the open setup panel.',
    'Only random-seed shortcut adjacent to the seed input.',
  ),
  'sim.setup.fixed-limit': i(
    'Set fixed-limit small bet, big bet, and raise cap for the simulator.',
    'Visible only when the simulator draft uses fixed-limit.',
    'Only fixed-limit amounts for the simulator; analyzer fixed-limit is separate state.',
  ),
  'sim.setup.seat-label': i(
    'Edit one simulator seat label.',
    'Visible per seat in the open setup panel.',
    'Only label editor for simulator seats.',
  ),
  'sim.setup.seat-stack': i(
    'Edit one simulator seat starting stack.',
    'Visible per seat in the open setup panel.',
    'Only stack editor for simulator seats.',
  ),
  'sim.setup.seat-style': i(
    'Choose one simulator opponent’s betting style.',
    'Visible per seat in the open setup panel.',
    'Only style selector for simulator seats.',
  ),
  'sim.setup.seat-difficulty': i(
    'Choose one simulator opponent’s difficulty.',
    'Visible per seat in the open setup panel.',
    'Only difficulty selector for simulator seats.',
  ),
  'sim.setup.start': i(
    'Validate the draft and start a simulator session.',
    'Visible in the open setup panel; disabled while validation fails.',
    'Only commit that replaces the simulator session configuration.',
  ),
  'sim.toolbar.autoplay': i(
    'Toggle automatic hero action selection.',
    'Visible in the simulator toolbar during a hand.',
    'Only auto-play toggle for the simulator.',
  ),
  'sim.toolbar.speed': i(
    'Choose the opponent action delay.',
    'Visible in the simulator toolbar during a hand.',
    'Only action-speed selector in the toolbar.',
  ),
  'sim.toolbar.show-hands': i(
    'Show or hide opponent hole cards during play.',
    'Visible in the simulator toolbar during a hand.',
    'Only card-visibility toggle; review reveals are separate.',
  ),
  'sim.toolbar.history': i(
    'Open or close the simulator hand history panel.',
    'Visible in the simulator toolbar with the history count.',
    'Only history drawer trigger; the drawer itself has a close control.',
  ),
  'sim.next-hand': i(
    'Advance to the next simulated hand once a result exists.',
    'Visible in the toolbar and result panel when a hand has a result.',
    'One next-hand family shared by toolbar and result panel.',
  ),
  'sim.toolbar.dismiss-error': i(
    'Dismiss the simulator error notice.',
    'Visible in the toolbar only when an error exists.',
    'Only error dismissal for the simulator session.',
  ),
  'sim.hero.fold': i(
    'Apply a hero fold action.',
    'Visible in hero controls when fold is legal.',
    'Only fold action for the hero decision.',
  ),
  'sim.hero.check': i(
    'Apply a hero check action.',
    'Visible in hero controls when check is legal.',
    'Only check action for the hero decision.',
  ),
  'sim.hero.call': i(
    'Apply a hero call action at the exact price.',
    'Visible in hero controls when call is legal.',
    'Only call action for the hero decision.',
  ),
  'sim.hero.bet-slider': i(
    'Set the hero bet amount continuously within legal bounds.',
    'Visible when a hero bet is legal.',
    'Continuous bet draft; fractions fill it and Confirm commits it.',
  ),
  'sim.hero.bet-fraction': i(
    'Fill the hero bet amount from a pot fraction.',
    'Visible when a hero bet is legal, as four fraction buttons.',
    'Quick pot-fraction sizing for the bet slider.',
  ),
  'sim.hero.bet-allin': i(
    'Fill the hero bet amount with the maximum stack.',
    'Visible when a hero bet is legal.',
    'One-click maximum sizing for the hero bet draft.',
  ),
  'sim.hero.bet-confirm': i(
    'Commit the drafted hero bet action.',
    'Visible when a hero bet is legal.',
    'Only commit for the hero bet draft.',
  ),
  'sim.hero.raise-slider': i(
    'Set the hero raise-to amount continuously within legal bounds.',
    'Visible when a hero raise is legal.',
    'Continuous raise draft; fractions fill it and Confirm commits it.',
  ),
  'sim.hero.raise-fraction': i(
    'Fill the hero raise-to amount from a pot fraction.',
    'Visible when a hero raise is legal, as four fraction buttons.',
    'Quick pot-fraction sizing for the raise slider.',
  ),
  'sim.hero.raise-allin': i(
    'Fill the hero raise-to amount with the maximum stack.',
    'Visible when a hero raise is legal.',
    'One-click maximum sizing for the hero raise draft.',
  ),
  'sim.hero.raise-confirm': i(
    'Commit the drafted hero raise action.',
    'Visible when a hero raise is legal.',
    'Only commit for the hero raise draft.',
  ),
  'sim.draw.card': i(
    'Toggle one hole card for discard in the draw picker.',
    'Visible per hero card in five-card draw controls.',
    'Only discard toggling for the simulator draw picker.',
  ),
  'sim.draw.stand': i(
    'Apply a stand-pat draw with no discards.',
    'Visible in the draw picker; disabled only when the draw is not ready.',
    'Zero-discard shortcut distinct from Confirm with selected cards.',
  ),
  'sim.draw.confirm': i(
    'Apply the draw with the selected discards.',
    'Visible in the draw picker; disabled when selection is illegal.',
    'Only commit for selected draw cards; Stand pat is the zero-card sibling.',
  ),
  'sim.result.review-hidden': i(
    'Open a hand review with opponents hidden.',
    'Visible on the result panel after a completed hand.',
    'Hidden-review entry; revealed review uses the sibling button.',
  ),
  'sim.result.review-revealed': i(
    'Open a hand review with opponents revealed.',
    'Visible on the result panel after a completed hand.',
    'Revealed-review entry; hidden review uses the sibling button.',
  ),
  'sim.history.incognito': i(
    'Toggle whether completed hands are saved to local history.',
    'Visible in the history panel.',
    'Only incognito toggle for simulator history.',
  ),
  'sim.history.clear': i(
    'Erase all saved simulator history.',
    'Visible in the history panel.',
    'Only clear action for stored history.',
  ),
  'sim.history.close': i(
    'Close the simulator history panel.',
    'Visible in the open history panel.',
    'Only close action inside the history drawer; the toolbar toggles it.',
  ),
  'sim.history.review': i(
    'Open a saved hand from history in the analyzer review.',
    'Visible per saved hand in the history panel.',
    'Only entry from a history row into review.',
  ),
  'coverage.metric': i(
    'Choose which improvement share the coverage grid highlights.',
    'Visible on the Coverage tab.',
    'Only coverage metric selector; per-variant options prevent invalid choices.',
  ),
  'coverage.cancel': i(
    'Request cancellation of the running coverage job.',
    'Visible only while coverage is calculating.',
    'Only cancel affordance for coverage across all games.',
  ),
};
