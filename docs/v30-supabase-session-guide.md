# Supabase session guide
Do not execute writes until read-only results have been reviewed. No payments, password resets, upgrades or main deployment.
1. Open production project SQL Editor. Run docs/sql/v30-pending-install-preflight.sql and inspect all results. Check media column types and existing RPCs.
2. Run docs/v30-staff-security-preflight.sql. Review existing role mutation paths and privately identify founder account. Do not grant roles yet.
3. If each group is entirely absent and dependencies match, run separately in order: docs/sql/v30-feature-combined-install.sql; docs/sql/v30-sanctuary-combined-install.sql; docs/sql/v30-media-combined-install.sql; docs/sql/v30-media-engagement.sql. Stop at any error; never blindly rerun.
4. Run docs/sql/v30-post-install-verification.sql and review policies and grants.
5. Test two separate member accounts and MFA admin in an isolated development preview before approving main. Verify access codes, consent, media drafts, private records, wallet concurrency and support. No production test data without approval.
6. Resolve owner protection and scoped staff permissions before granting access. Keep food search disabled until provider checks pass.
7. Record results and commit SHA in release gates. Payment implementation only after explicit approval.
