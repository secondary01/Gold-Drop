# Contributing and quality checks

## Prerequisites

Use Git and Node.js 22 or 24 (the CI matrix). Run commands from the repository root.
The checks below need no dependency installation, credentials, browser, or live service.

```sh
npm run quality          # JavaScript syntax + JSON parsing + tooling regression tests
npm run check            # Syntax/JSON checks only
npm run test:tooling     # Offline tooling tests only
```

The checker covers Git-tracked and non-ignored untracked `.js`, `.mjs`, `.cjs`, and
`.json` files, including nested applications. It runs `node --check`, never imports
application modules, and reports all failures before returning a nonzero exit code.
Ignored local runtime data and credentials are not inspected. Files already tracked
by Git remain checked even when an ignore rule matches them.

This is a lightweight baseline, **not** a linter, TypeScript compiler, import-resolution
check, or full application test suite. `.ts`, Python, YAML, Docker, and shell files
are not validated by `npm run check`. Syntax success does not prove runtime correctness.

## Existing application tests

The imported `npm test` and `npm --prefix toing-railway test` commands are unchanged.
They are separate from the offline tooling gate: inspect their setup and isolation
before running them. Install dependencies in an isolated environment with no
production credentials or data. The new quality workflow does not start bots,
contact application services, or run these legacy suites.

## Dependency review

```sh
npm run audit:dependencies
# Or inspect each lockfile independently:
npm audit --package-lock-only --ignore-scripts --omit=dev --audit-level=high
npm --prefix toing-railway audit --package-lock-only --ignore-scripts --omit=dev --audit-level=high
```

Audits require npm registry network access, but do not install packages or execute
package lifecycle scripts. The combined command stops on the first failing audit;
the GitHub Actions matrix checks both lockfiles independently. High/critical
findings fail the audit job. Do not suppress failures or run `npm audit fix --force`
without understanding compatibility and reviewing the lockfile diff.

See [the initial audit baseline](docs/dependency-audit-baseline.md) for known findings.
The workflow covers the two committed lockfiles. Packages without lockfiles are
not included in that reproducible audit; Dependabot is configured for all package
manifests and GitHub Actions.

## Automation

- **Code quality:** pushes, pull requests, and manual runs; Node 22 and 24;
  dependency-free, read-only repository permissions, bounded runtime.
- **Dependency audit:** dependency-related pull requests, weekly scheduled runs,
  and manual runs; separate results for each committed lockfile.
- **Dependabot:** weekly dependency and GitHub Actions update pull requests.

Workflow files take effect after they are pushed to GitHub. Scheduled workflows and
Dependabot normally run from the default branch. Configure required status checks
in repository branch protection after the first workflow runs; this change does
not alter GitHub repository settings. Existing deployment/live-bot workflows are
unchanged and remain separate from the new quality checks.

## Before opening a pull request

1. Keep each change focused and add regression tests for tooling changes.
2. Run `npm run quality` and `git diff --check`.
3. Review dependency changes and audit output, if applicable.
4. Never commit `.env` files, tokens, session files, account data, or runtime databases.
5. Describe what was tested and any checks that were not run.
