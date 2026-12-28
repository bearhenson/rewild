Rewild — project instructions

A static, browser-first cozy match-3 game for families, casual puzzle players and nature lovers. Version 0.3.0 contains 96 fixed puzzles in four connected Olympic-inspired chapters, with crochet critters and a growing oil painting in each. Read DESIGN.md and TESTING.md. Follow the shared design standard, mastered in Notion at https://app.notion.com/p/43cf3e505ea381c89983da87c3dcc117.

Run npm start and npm test; Node 22+ is sufficient. No install/build, dependencies, backend, accounts, purchases or analytics. Runtime is public/. engine.js owns deterministic matching, terrain, Rain Showers, gravity, accounting and save validation; levels.js owns fixed campaign definitions; progress.js owns saved-run validation and progression; chapters.js owns each chapter's critters; paint.js and additions.js own the paintings; app.js owns controls/presentation.

Notion is master for the public Markdown docs: Project Docs, Project = Rewild, Path begins release-docs/ and ends with the public document’s filename. This repository mirrors those documents at its root. Authoring source/private history and the release exporter are maintained in the owner’s separate private rewild-development project. Bring in master edits before work and update affected master docs before committing. If access is missing, report it; do not claim a completed sync.

Preserve explicit data validation, legacy saved games/mute, per-puzzle runs, free retries and keyboard/reduced-motion play. Each chapter has its own six critters, which must stay distinct in shape as well as color. Games should feel enjoyable as well as operable. Meaningful design changes need rendered evidence at phone, tablet and desktop sizes.

Use one assistant at a time. Changes and releases need owner review/direction. Pages deploys only via the manual Publish Rewild workflow after tests. Never include private source history, Notion plans, local screenshots, signed audio continuations or credentials in a public export. Update CHANGELOG.md and applicable documentation with observable changes.
