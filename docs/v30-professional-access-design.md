# Professional access release requirements

- Keep existing trainer assignments and admin MFA checks. Do not grant nutritionists admin privileges.
- Add explicit nutritionist role only after inspecting existing role constraints and invitation functions.
- Professional inbox must expose only explicitly assigned client coaching tickets, matching professional role and category, with verified account and MFA. No public tickets or internal admin notes.
- Server-side reply RPC must recheck assignment, role, MFA and ticket status on every call. Preserve client notifications and audit sender identity; never impersonate admin.
- No automatic access to health journals, medication, measurements, meal logs or private reflections. Separate explicit consent is required for any future sharing.
- Test cross-client and cross-role denial, revoked assignments, expired sessions, and client notification delivery before launch.
- 48 hours is a service target, not an emergency response guarantee.
- Preserve access codes; no payments in this batch.
