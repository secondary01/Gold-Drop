# Initial dependency audit baseline

Checked on 2026-11-29 with Node.js 22.22.3 / npm 10.9.8 using:

```sh
npm audit --package-lock-only --ignore-scripts --omit=dev --audit-level=high
```

| Lockfile | Result |
| --- | --- |
| `package-lock.json` | Failed: 10 high-severity findings, including transitive dependents |
| `toing-railway/package-lock.json` | Passed: 0 reported vulnerabilities |

The root report identified `basic-ftp`, `extract-zip`, and `zod`, plus packages
that depend on affected versions, primarily within the imported
`puppeteer-real-browser` / `rebrowser-puppeteer-core` dependency tree.

The report suggested a breaking downgrade of `puppeteer-real-browser` to 1.3.12
for some findings. No automatic fixes, overrides, or downgrades have been applied:
audit success alone would not establish compatibility or make an older browser
stack safe. Remediation requires a separately reviewed dependency update and
appropriate compatibility tests. The audit workflow deliberately remains failing
while high-severity findings exist.

This is a point-in-time baseline, not a guarantee about current advisory counts or
runtime exploitability. Re-run both audits for current results. Packages without
committed lockfiles were not audited in this baseline. No application was started
and no production credentials were used.
