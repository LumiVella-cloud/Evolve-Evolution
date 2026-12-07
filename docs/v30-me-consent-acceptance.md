# M.E consent acceptance

Apply only v30-me-consent-hardening.sql after reviewing current privacy schema and consent version. Do not rerun combined installation. The migration changes the existing permission function, not member records. Recheck whenever consent version changes.

Use synthetic accounts and records only. Test verified member with all declarations, assigned coach with MFA, unrelated coach, coach without MFA, revoked coach, owner without coach role, and anonymous session. Verify assigned coach can read and create only assigned coaching records. Withdraw wellness consent as member; coach must lose access to messages, programmes, tasks and appointments and writes must fail. Repeat for legal/adult withdrawal where supported. Reaccept current declarations and verify access only if assignment remains active. Verify owner can manage assignments without reading private coaching messages. Verify historical member records and access codes are retained. Test direct API requests as each role, not merely hidden UI. Existing downloaded content cannot be recalled. Signed media links expire independently. Separate coaching-specific consent and retention policy require review before real coaching onboarding.

Record actual outcomes; automated source checks do not prove RLS isolation. No payments or live deployment.
