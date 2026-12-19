# DispatchDesk — Voice AI booking agent for home services

Call the number, describe your problem, and DispatchDesk books a technician
in about a minute — then texts you the confirmation. No phone trees, no hold
music, no "press 1 for…".

Built for the **Twilio Voice AI Hackathon** (Track 1: The Voice AI Agent)
on **Twilio Conversation Relay**.

## How it works

1. A caller dials the DispatchDesk Twilio number.
2. Twilio opens a Conversation Relay WebSocket to this server (`/relay`).
3. The booking brain fills six slots from natural speech — service,
   problem, time, address, name, phone — asking one friendly question at a
   time. Callers can answer several slots in one sentence.
4. The agent reads the booking back for confirmation, then sends a
   confirmation SMS via the Twilio REST API and logs the job for dispatch.

The brain is two-layered: a deterministic slot-filling state machine that
always works, plus an optional LLM layer (any OpenAI-compatible endpoint)
that rephrases prompts for naturalness. If the LLM is unavailable, the call
continues seamlessly — a booking line must never dead-end.

## Run it

```bash
npm install
npm test          # 6 unit tests
npm run demo      # offline scripted call, no Twilio account needed
npm start         # live server on :8080
```

For a live number: deploy anywhere with a public HTTPS URL, set
`PUBLIC_BASE_URL`, point your Twilio number's voice webhook at
`POST /voice`, and set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`,
`TWILIO_FROM_NUMBER` for confirmation texts. Optionally set `LLM_API_KEY`
(+ `LLM_BASE_URL`, `LLM_MODEL`) for LLM-rephrased prompts.

Endpoints: `POST /voice` (TwiML), `WS /relay` (Conversation Relay),
`GET /bookings` (JSON job log), `GET /health`.

## Why it matters

Home-service businesses lose jobs to voicemail every day. DispatchDesk
answers every call instantly, captures structured job details, and confirms
by text — the whole intake a human dispatcher does, at 3 AM, for pennies.

## License

MIT
