Rewild — verification

Version 0.3.0

## Passed for 0.3.0

- Eighteen Node tests, including the 96 winning paths, painting progress, and every art file being present and saved for offline play.
- All 96 puzzles won through the real interface in headless Chromium, including the finale.
- 60 frames a second with no frame over 34 ms during six live moves in Safari's engine on a Mac, at desktop and phone sizes.
- Rendered play, wins and Atlas at phone, tablet and desktop sizes in both orientations, with no measured horizontal overflow. Text at 200%, reduced motion and offline reload also passed.
- A phone-size contrast scan found no text under 4.5:1, or 3:1 for large text.

## Passed for 0.2.0

- Fourteen Node tests, including all 96 distinct fixed designs replayed to victory within normal budgets. Intermediate boards settle, remain playable when unfinished and pass save validation; all cleared resources are credited once.
- Rain Shower creation and chained row/column overlaps; dry-ground irrigation; litter clearing; Water-only channel opening; terrain/mask/special validation; gentle-mode budgets; sequential unlocks; replay not skipping progress; per-level runs and legacy muted-save migration.
- Chromium campaign walkthrough: all 96 victories, chapter transitions, 16 milestone reveals, the ocean-to-watershed finale, replay and saved progress. No page errors in the primary walkthrough.
- Five representative mechanics at five viewports: iPhone 13 mini portrait/landscape, iPad mini 6 portrait/landscape and MacBook Air. No measured horizontal document overflow. Atlas, options, reveals and finale were also rendered.
- Per-puzzle resume across visits to other levels; gentle mode preserving current runs; independent audio/mute; synthetic background pause requiring resume; scrollable 2× settings font stress; preserved Quiet Creek prototype; offline v5 campaign reload.
- Audio file decoding, measured levels and actual browser playback events. Measurements do not establish subjective sound quality, loop naturalness or a recognizable musical theme.

## Not verified

Physical-device Safari/VoiceOver, actual browser zoom and OS interruption handling, compact phone touch accuracy, family comprehension/enjoyment, chapter-wide difficulty balance, and subjective audio. Viewport testing is emulation, not real-device evidence. Winning fixtures establish solvability, not human play balance. No accessibility-conformance claim.

Release publication is checked separately against the exact deployed commit; passing local tests alone does not establish that a site is live.
