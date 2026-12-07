# V30 database checkpoint — 7 December 2026

Owner reported successful execution of docs/sql/v30-combined-install.sql.
Read-only verification returned installed_tables=18, rls_enabled=18,
food_function_ready=true, training_function_ready=true.

Do not reapply the eight component migrations manually. Migration history
must be reconciled before any future CLI deployment. This is structural
verification only, not proof of policy isolation or functional correctness.
Full database backup remains outstanding. Production frontend remains unchanged.

Before release: test owner versus other member, anonymous access, withdrawn
consent, admin isolation, service-only rate budget, atomic training saves,
privacy export/deletion, and expanded sensitive-data consent. Keep food
search disabled until deployed edge code and frontend are aligned.
No payment changes.
