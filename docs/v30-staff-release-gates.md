# Staff release gates
No role grants or production changes in this batch.
1. Verify live schema using v30-staff-security-preflight.sql and identify founder UUID privately. Never infer owner from email or first account.
2. Owner-only staff grants/revocations; protect founder from deletion, demotion and self-lockout through every existing mutation path. Require MFA and audit actor/target/action.
3. Invitations: single use, expiry, verified intended email, server-side acceptance and revocation; no client-side role assignment.
4. Trainer/nutritionist: explicit assignment and matching category, verified identity and MFA, no public tickets or internal notes; no blanket wellness data access.
5. Marketing: content drafts and aggregate catalogue metrics only; no member records, support tickets, health data, staff grants or payment settings. Publishing remains owner-approved.
6. Test direct API denial for ordinary members, cross-role access, revoked staff, expired sessions, and founder demotion attempts. Confirm notification delivery and preserve all access codes.
7. Do not enable new staff access until database policies and existing RPCs are inspected and tested.
