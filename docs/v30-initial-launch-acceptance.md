# Evolution initial launch acceptance
Release branch: v30-development. No payments, subscription billing or payment-based locks. Preserve grant, discount, ambassador, sponsored and premium codes.
## Release gates
- Review all pending SQL against production schema; install once only after approval. M.E owner allowlist requires confirmed UUID.
- Verify signed-out, unverified, member, coach, trainer and owner access; MFA and revocation; cross-member isolation; wellness consent withdrawal.
- Exercise dashboard, planner, fitness logs, food diary/manual entry, hydration, restoration, journal, sanctuary, access codes and support on mobile and desktop.
- Verify M.E assignment, message, read receipt, programme, task, appointment conflict, media upload/playback/unpublish/delete, learning and coin claim. Verify no private health records exposed to coach.
- Confirm external food search flag and provider licensing before enabling; keep manual entry available.
- Check actual browser console/network errors, keyboard navigation, reduced motion and responsive layout. Syntax CI alone is insufficient.
- Confirm production release only after owner approval. Payments are a separate post-launch decision after owner exploration and M.E feedback.
## Deferred enhancements
Advanced AI, wearable sync, richer courses, automatic notifications, elaborate sanctuary animations and advanced analytics are not initial launch gates unless owner changes scope.

## Verified release evidence (7 December 2026)
- Owner reported 22/22 core tables present with RLS enabled; additional media/announcement installation 5/5 with RLS enabled; M.E owner activated. These are inventory checks, not policy isolation tests.
- Commit 82204c10be3bc21ac1000c0fadb4db4c7256510d: static browser smoke run 47878526532 passed; development validation 47878526177 passed. Browser tests disable JavaScript and block external requests.
- Remaining blockers: inspect deployed wellness gate and privacy event schema using docs/sql/v30-consent-policy-inspection.sql; resolve coaching withdrawal protection; review legal draft; authenticated browser and direct API role isolation tests. Do not apply earlier consent hardening without review. No production deployment authorised.
