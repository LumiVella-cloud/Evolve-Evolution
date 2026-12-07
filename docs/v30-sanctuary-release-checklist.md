# Sanctuary release gate

Do not merge to main without owner approval. No payment changes.

- [ ] Review combined migration against actual schema and existing policies; run on test database first.
- [ ] Verify two separate wellness-consented accounts cannot read or modify each other's records.
- [ ] Verify anonymous, unverified and non-consenting users cannot access sanctuary records or RPCs.
- [ ] Test duplicate and concurrent coin claims and purchases, insufficient funds, invalid items and future dates.
- [ ] Verify partial preference upserts preserve other columns and concurrent changes do not overwrite unrelated preferences.
- [ ] Test adoption, reload, name, recovery mode, all six species, furniture visits, reduced motion and speech cancellation.
- [ ] Test all seven destinations, locked destinations, XP changes and treasure persistence.
- [ ] Test mobile Safari and desktop browser, console errors, network failures, missing migrations and midnight rollover.
- [ ] Regression test consent, login, planner, food diary, fitness, staff support and access codes.
- [ ] Review challenge day validation and lifetime XP semantics before treating rewards as permanent achievements.
- [ ] Obtain explicit owner approval before live deployment.

Automated syntax checks are not evidence of browser or database correctness.
