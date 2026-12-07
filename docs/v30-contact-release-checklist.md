# Public enquiry release gates
The production Edge Function evolve-public-enquiry is deployed independently of this repository. Its exact deployed source must be retrieved before modifying or redeploying it.
Compare frontend v30-contact.js with deployed request field names, response ticket reference, allowed origins, CORS headers, token action and hostname checks.
Keep service role and Turnstile secret exclusively in Supabase secrets.
Test genuine challenge on the approved hostname, invalid and expired tokens, duplicate submission, email rate limit, category routing, admin reply and public reply email.
Do not send health records or credentials through public enquiries.
Retain WhatsApp fallback. Do not merge until the above tests and privacy review pass.
