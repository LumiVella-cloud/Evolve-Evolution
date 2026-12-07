# Professional access release requirements

- Keep existing trainer assignments and admin MFA checks. Do not grant nutritionists admin privileges.
- Add explicit nutritionist role only after inspecting existing role constraints and invitation functions.
- Professional inbox must expose only explicitly assigned client coaching tickets, matching professional role and category, with verified account and MFA. No public tickets or internal admin notes.
- Server-side reply RPC must recheck assignment, role, MFA and ticket status on every call. Preserve client notifications and audit sender identity; never impersonate admin.
- No automatic access to health journals, medication, measurements, meal logs or private reflections. Separate explicit consent is required for any future sharing.
- Test cross-client and cross-role denial, revoked assignments, expired sessions, and client notification delivery before launch.
- 48 hours is a service target, not an emergency response guarantee.
- Preserve access codes; no payments in this batch.

## M.E Coaching Studio — independent professional coaching division
- M.E is a separate coaching role alongside fitness trainer and nutritionist, not a marketing or community manager role.
- Scope: life coaching, empowerment, confidence building, mindset, personal development, motivational guidance and non-clinical wellbeing education. No diagnosis or psychotherapy claims.
- Owner-controlled invitations, verified identity, MFA, explicit assigned-client scope and revocation. No admin inheritance.
- Dedicated coaching inbox and private client messaging, coaching programmes, assigned exercises and tasks, appointments, progress and follow-ups. Apply assignment checks server-side; preserve authenticated sender identity in audit records.
- Upload and manage M.E videos, audio, images, PDFs, worksheets, workshops, Academy lessons and personal development challenges. Validate storage ownership, MIME, size and publishing permissions. Owner retains oversight.
- Member-facing M.E coaching destination and separate enquiry category, with 48-hour response target. No emergency service promise.
- No private health journals, measurements, meal logs, private reflections or other professional threads without separate explicit consent. No banking, payments, role administration or owner changes.
- Use M.E branding throughout user-facing studio and content. These are design requirements only; no permissions deployed.
