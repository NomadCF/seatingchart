# Security Policy

## Classroom files and sharing

The build hashes the application script for the content security policy. The protected standalone viewer hashes its own script. Rebuild from source after editing. Keep the generated files together at the same revision.

Treat anyone with a full copy and the password as able to read the underlying records. Planner roles control the interface. Use Drive permissions to restrict file access and a limited export when someone only needs the chart. Review artwork and labels before sharing. Existing Drive files require a strong revision tag for conditional writes. If that check fails, preserve an encrypted local backup while reconciling copies.

## Supported version

Security fixes target the current hosted and portable Classroom edition. See the [release history](CHANGELOG.md) for the version and release date.

## Reporting a vulnerability

Do not open a public issue containing student data, encryption material, OAuth tokens, passwords, recovery keys, or an exploit that exposes private classroom information.

Report security concerns privately to the repository owner through an appropriate private contact channel. Include the application version, browser, reproduction steps, expected behavior, observed behavior, and a sanitized proof of concept when possible.

## Security model

Classroom Seating Planner is a browser application. Classroom data is intended to remain local unless a user explicitly saves, exports, prints, shares, or connects an external service. Encryption protects supported data at rest. Unlocked data exists in browser memory while the application is in use.

The application does not treat client-side OAuth identifiers or restricted browser API keys as secrets. OAuth access tokens, encryption passwords, derived keys, and decrypted student data must never be committed to this repository or included in support bundles.

## Supported disclosure expectations

Please allow a reasonable remediation window before public disclosure of a vulnerability that could expose private classroom information. Security fixes should include a regression test whenever practical.
