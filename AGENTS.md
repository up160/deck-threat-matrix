# Deck Threat Matrix — agent instructions

A Commander matchup analyser that runs entirely in the browser: React, TypeScript and Vite in `frontend/`, published on GitHub Pages. The Python code in `backend/` is the reference the browser version is checked against, not a running service. GitHub issues are the source of truth for what to build.

## What to read

Read the issue and its pull request first, then only what matches the work.

| Working on | Read |
| --- | --- |
| What a feature should do, or scoring | The matching section of [docs/SPEC.md](docs/SPEC.md) |
| Storage, hosting or what leaves the browser | [ADR 0003](docs/adr/0003-browser-local-github-pages.md) and [Privacy and security](README.md#privacy-and-security) |
| Tag rules | [ADR 0002](docs/adr/0002-deterministic-analysis.md), then `RULES` in `backend/app/tagger.py` and its copy in `frontend/src/analysis/tagRules.json`. **Change both together:** no check notices when they differ |
| Other rules, card overrides or recommendations | [ADR 0002](docs/adr/0002-deterministic-analysis.md) and the JSON in `backend/app/config/` |
| Opponent profiles | [ADR 0004](docs/adr/0004-editable-opponent-profiles.md) |
| Setup and checks | [Development and checks](README.md#development-and-checks) |

ADR 0003 replaces the hosting and storage parts of ADR 0001 and of the older sections of the spec.

## Working rules

- One issue, one branch, one pull request. The pull request body starts `Closes #N`. Anything outside the issue becomes a new issue.
- Each acceptance criterion gets a test, written first where that is practical.
- Before opening a pull request, run the checks in the README for the parts you changed: type check, lint, tests and build in `frontend/`, and `python -m pytest -q`, `ruff check backend` and `mypy backend/app` for `backend/`. A change to shared rules or scoring needs both, plus the parity check.
- Say what you ran and the result. Never report a check you didn't run. Desktop emulation doesn't prove that iPhone or iPad Safari works, so list what needs a real device.
- Stop and ask the owner about a security concern, a new dependency, a change to the saved library or backup format, spending money, or a decision that is costly to reverse. Also ask before changing `.github/` or these instructions. Record an agreed decision in `docs/adr/`.

## Rules that matter

- **This repository and the app are public.** Tests and examples use synthetic decks. Never commit real decklists, exported libraries, databases or anything that identifies a person.
- **Decks stay on the device.** Only card names go to Scryfall. Add no analytics, accounts, server or remote scripts, and keep the Content Security Policy strict.
- **Analysis is deterministic**, with no language model. Every score shows the cards behind it. Never present readiness as a chance of winning, or a missing card as a fact.
- A failed import or save must leave the previous library intact, and is never reported as successful.
- Other apps on the same GitHub Pages address share this browser storage, so publish nothing untrusted there.
- **Never expose secrets or private decks:** not in commits, issues, pull requests, comments or logs. All of them are public here. If something leaks, tell the owner at once.
- Merging to `main` publishes the site.

## Review and merge

The reviewer is a separate session that wrote none of the change. It checks each acceptance criterion against its test, and that the change stays inside the issue. Its verdict covers only the commit it reviewed: a new commit needs a new verdict.

Don't push fixes to someone else's branch. Nobody merges their own work: once the review approves the exact commit, the coordinating session merges it.
