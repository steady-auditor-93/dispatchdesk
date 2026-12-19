// DispatchDesk — Twilio Conversation Relay server.
//
// Twilio calls your number, opens a WebSocket to /relay, and exchanges JSON:
//   <- { type: "setup", callSid, from, to, ... }
//   <- { type: "prompt", voicePrompt: "...", last: true }
//   -> { type: "text", token: "...", last: true }   (spoken to caller)
//   <- { type: "interrupt", ... }                   (caller barged in)
//   <- { type: "error", description: "..." }
//
// On a completed booking we send a confirmation SMS through the Twilio REST
// API (plain fetch, no SDK needed) and log the booking as JSON.
//
// Env: PORT, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER,
//      PUBLIC_BASE_URL (https://your-host), LLM_API_KEY (optional).

import http from "node:http";
import { WebSocketServer } from "ws";
import { createSession, handleUtterance, GREETING, llmRephrase } from "./brain.js";

const PORT = process.env.PORT || 8080;
export const bookings = [];

export async function sendConfirmationSms(booking, env = process.env) {
  const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token, TWILIO_FROM_NUMBER: from } = env;
  if (!sid || !token || !from) return { sent: false, reason: "twilio-not-configured" };
  const body = new URLSearchParams({
    To: booking.phone.startsWith("+") ? booking.phone : `+1${booking.phone}`,
    From: from,
    Body: `DispatchDesk: booked ${booking.service} (${booking.problem}) ${booking.time} at ${booking.address}. Reply CANCEL to cancel.`,
  });
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(`${sid}:${token}`).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
  return { sent: res.ok, status: res.status };
}

export function twimlFor(baseUrl) {
  const wsUrl = baseUrl.replace(/^http/, "ws") + "/relay";
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Connect>
    <ConversationRelay url="${wsUrl}" welcomeGreeting="${GREETING}" voice="en-US-Neural2-F" />
  </Connect>
</Response>`;
}

export function handleRelayMessage(session, msg) {
  if (msg.type === "prompt") {
    return handleUtterance(session, msg.voicePrompt || "");
  }
  return null;
}

export function createServer() {
  const server = http.createServer((req, res) => {
    if (req.url === "/voice" && req.method === "POST") {
      const base = process.env.PUBLIC_BASE_URL || `http://localhost:${PORT}`;
      res.writeHead(200, { "Content-Type": "text/xml" });
      res.end(twimlFor(base));
      return;
    }
    if (req.url === "/bookings") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(bookings, null, 2));
      return;
    }
    if (req.url === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, bookings: bookings.length }));
      return;
    }
    res.writeHead(404).end();
  });

  const wss = new WebSocketServer({ server, path: "/relay" });
  wss.on("connection", (ws) => {
    const session = createSession();
    ws.on("message", async (raw) => {
      let msg;
      try { msg = JSON.parse(raw.toString()); } catch { return; }
      const out = handleRelayMessage(session, msg);
      if (!out) return;
      let say = out.say;
      const nicer = await llmRephrase(say, `slots so far: ${JSON.stringify(session.slots)}`);
      if (nicer) say = nicer;
      ws.send(JSON.stringify({ type: "text", token: say, last: true }));
      if (out.booking) {
        bookings.push(out.booking);
        const sms = await sendConfirmationSms(out.booking);
        console.log(JSON.stringify({ event: "booking", booking: out.booking, sms }));
      }
      if (out.done) ws.send(JSON.stringify({ type: "end", handoffData: JSON.stringify({ booked: !!out.booking }) }));
    });
  });
  return server;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  createServer().listen(PORT, () => console.log(`DispatchDesk listening on :${PORT} (POST /voice, WS /relay)`));
}
