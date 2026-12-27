# Development and review workflow
- Main is the stable reviewed baseline. Implement changes on feature/fix branches; open a PR referencing its issue. No force push, branch deletion, or unrelated edits.
- Keep original V1 and V2 backups outside experimental changes.
- Include change summary, issue link, test results and real browser evidence. Report what was not verified.
- Run lint, unit tests and production build. Run relevant Playwright scenarios including desktop and mobile emulation. Compare performance under the same device/settings.
- Preserve chess rules and state. Keep reproducible source and assets; never commit secrets, personal paths, dependency/build directories or unreviewed private content.
- Maintain third-party attribution and licenses; only original or licensed assets. Ask owner before major creative changes, paid resources or public playable deployment.
