# Twilio Voice AI Hackathon — submission pack

- Hackathon: https://twilio.devpost.com/
- Deadline: 2027-01-25 17:00 PT (2027-01-26 09:00 Beijing)
- Track: Track 1 — The Voice AI Agent
- Project name: DispatchDesk
- Prizes: 1st $7,500 / 2nd $3,000 / 6× honorable mention $1,500 (cash, fiat via Devpost)
- Winners announced 2027-02-19; claim within 10 business days (tax/affidavit forms)

## Devpost description (paste)

DispatchDesk is a voice AI booking line for home-service businesses, built
on Twilio Conversation Relay. A caller dials in, describes their problem in
plain speech, and the agent books a technician in about a minute: it fills
six slots (service, problem, time, address, name, phone), reads the booking
back for confirmation, and sends a confirmation SMS through the Twilio REST
API.

The brain is two-layered. A deterministic slot-filling state machine
guarantees the call always completes — it understands multi-slot answers
("tomorrow morning, I'm Alex, 555-013-4471"), handles cancellations, and
restarts cleanly on corrections. An optional LLM layer (any
OpenAI-compatible endpoint) rephrases prompts for naturalness and falls
back silently if unavailable, because a booking line must never dead-end.

Why it matters: trades businesses lose jobs to voicemail daily.
DispatchDesk answers every call instantly, captures structured job details
a dispatcher can act on, and confirms by text — full intake at 3 AM for
pennies per call.

Tech: Node.js, Twilio Conversation Relay (WebSocket), Twilio SMS REST API,
6 unit tests, offline scripted-call demo (`npm run demo`).

## Browser / account steps for parent
1. GitHub: create public repo `steady-auditor-93/dispatchdesk`, upload this
   folder (README.md, LICENSE, package.json, src/, tests/, SUBMISSION.md).
   MIT license must show at repo top (LICENSE file does this).
2. Devpost: register account (email 1031837372@qq.com; password = user
   secure-card step), join Twilio Voice AI Hackathon.
3. Twilio: free trial signup (email + phone verification — user phone step,
   ~2 min), request the $25 promo code before 2027-01-22 (Conversation
   Relay is not on trial accounts; codes are first-come). Buy/configure a
   voice number with promo credit; set voice webhook to the deployed
   server's POST /voice.
4. Deploy server (any public HTTPS host; set PUBLIC_BASE_URL +
   TWILIO_* env vars). Record a <3 min demo video of a real call; upload
   public to YouTube (needs a Google/YouTube account — user step or
   parent-registered account).
5. Submit on Devpost: description above, repo link, YouTube link, and the
   Twilio phone number judges can dial.

## Honest limits
- Prize is fiat cash via Devpost (tax forms on win), not crypto.
- Live number depends on promo-code approval + trial verification.
- LLM layer is optional; the deterministic brain is the reliability core.
