# V30 integration release gates

No main publication or payments until explicit owner approval.

## Database
- Verify existing objects before running either pending combined migration; do not rerun installed components.
- Feature combined: nine migrations; sanctuary combined: six migrations. Verify RLS, grants, RPC signatures and dependencies after installation.
- Inspect staff schema using v30-staff-security-preflight.sql. Owner protection, nutritionist and marketing roles remain blockers.

## Browser and security acceptance
- Test verified login, MFA, consent acceptance and withdrawal, logout, session expiry, back navigation and two-account isolation.
- Test desktop and mobile navigation, light/dark, reduced motion, keyboard access and empty/error states.
- Test fitness saved plans, cardio, training logs, food diary, groceries, meal prep, restoration audio/timers, health journal/schedule, planner and goals.
- Test sanctuary adoption, inventory, coins idempotency, concurrent purchases, preferences, discoveries and no permanent loss during breaks.
- Test Academy completion and certificate download, announcements draft visibility and audit read denial for ordinary members.
- Test support first reply and notifications, public Turnstile genuine submission and worker recovery.
- Verify all five access-code kinds and existing manual booking workflows. No payment integration.
- External food search stays disabled until provider attribution, accuracy, privacy and quota tests pass.

## Evidence
Record device/browser, account role, expected and observed result, date and commit for each test. Automated syntax/unit validation is not browser or production database evidence.

## Consolidated installation order
1. Run read-only pending-install preflight and staff preflight; review partial installations before any writes.
2. Feature combined (9 tables), sanctuary combined (6 tables), media combined (3 tables plus existing content columns), then media engagement RPC. Never rerun individual components after combined installation.
3. Run post-install verification; review grants, policies and security-definer functions. Test ordinary member and MFA admin sessions separately.
4. Verify media drafts and scheduled releases, private bookmarks/playback, signed URLs, episode navigation, aggregate reporting denial for members.
5. Record explicit pass/fail for every gate; no production release while critical gates fail or remain untested.
