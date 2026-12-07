# Professional access release requirements

- Keep existing trainer assignments and admin MFA checks. Do not grant nutritionists admin privileges.
- Add explicit nutritionist role only after inspecting existing role constraints and invitation functions.
- Professional inbox must expose only explicitly assigned client coaching tickets, matching professional role and category, with verified account and MFA. No public tickets or internal admin notes.
- Server-side reply RPC must recheck assignment, role, MFA and ticket status on every call. Preserve client notifications and audit sender identity; never impersonate admin.
- No automatic access to health journals, medication, measurements, meal logs or private reflections. Separate explicit consent is required for any future sharing.
- Test cross-client and cross-role denial, revoked assignments, expired sessions, and client notification delivery before launch.
- 48 hours is a service target, not an emergency response guarantee.
- Preserve access codes; no payments in this batch.

## M.E Community Studio — Marketing and Community Manager
- Owner-controlled staff invitation and revocation; verified account and MFA required for staff actions. No admin inheritance.
- Allow media upload (images, video, audio, PDF), management of own content, community announcements, motivational posts and community challenge drafts. Validate MIME, size, storage ownership and publishing permission server-side; no arbitrary executable uploads.
- Dedicated member messaging inbox with client search limited to permitted community contacts, unread counts, conversation history and general enquiry replies. Use explicit community conversation membership, authenticated sender identity, rate limits, member blocking/reporting and audit records. No access to private trainer/nutritionist threads or internal admin notes.
- Aggregate community engagement and campaign metrics only; respect marketing opt-in. No private wellness records, payment administration, role changes or owner modification.
- Test cross-role isolation, storage access, revocation, message delivery and moderation before enabling. These are approved design requirements, not deployed permissions.

- All user-facing studio titles, navigation labels and community brand labels must use M.E, not Mia. Retain individual authenticated sender identity in private audit records.
