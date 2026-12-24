# Ikilem roadmap

Work is done one item at a time: an issue, a branch with small focused commits, a pull request, green CI, then a merge commit. Every change keeps all tests passing, and saved simulations replay unchanged (the legacy and pinned fixtures guard this; outcome changes need a version bump).

## Done
- [x] CI: typecheck, tests and build on every push and PR (#1)
- [x] Determinism guard for engine code; exact `powInt`/`expExact`/`tanhExact` (#2)
- [x] Cross-engine replay check: Node vs Chromium, Firefox and WebKit (#3)
- [x] Stricter event library validation; fixed a skip-marker collision (#4)
- [x] Golden replay fixtures for every library version v1–v5 (#11)
- [x] Property-based tests for state invariants over random characters and decisions (#13)
- [x] Limit clusters of major negative events within a decade, with a tail test; library v6 (#15)
- [x] End-to-end test: skipping a sensitive event from the timeline, desktop and mobile (#17)
- [x] Lock the character once lives start advancing; editing forks a new simulation (M3) (#19)
- [x] Revising a decision discards later decisions in that life (M6) (#21)
- [x] Publish the seed variety report as a CI artifact (#23)
- [x] Recurring dilemmas keyed by age, so an archetype can return with new circumstances (M2): mechanism and six archetypes, library v7 (#25)
- [x] Keyboard and screen-reader support for the cause-and-effect graph (#27)

## Next
Quality and safety

Product
- [ ] Better cause-and-effect graph on narrow screens (zoom or vertical layout)

Content (small batches, each with tests)
- [ ] More return scenarios, toward ~20 decision points a life (14.7 on average now): the ones for later archetypes, e.g. startup-invitation, lucrative-offer, marriage-proposal
- [ ] Five new event archetypes with scenarios: later life
- [ ] Five new event archetypes with scenarios: early adulthood
- [ ] Five new event archetypes with scenarios: work and money
- [ ] Narrative variants for archetypes that still have only one wording

Performance and build
- [ ] Split the three.js chunk and lazy-load the landing gallery
- [ ] Memoise per-life progress so stepping a year recomputes less

Docs
- [ ] README: screenshots, feature tour and how replays work
