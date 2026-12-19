import { test } from "node:test";
import assert from "node:assert/strict";
import { createSession, handleUtterance, detectService, extractPhone, extractTime } from "../src/brain.js";
import { twimlFor, handleRelayMessage } from "../src/server.js";

test("detects services from keywords", () => {
  assert.equal(detectService("my pipe is leaking"), "plumbing");
  assert.equal(detectService("the breaker keeps tripping"), "electrical");
  assert.equal(detectService("AC stopped cooling"), "hvac");
  assert.equal(detectService("hello there"), null);
});

test("extracts phone and time", () => {
  assert.equal(extractPhone("call me at 555 013 4471"), "5550134471");
  assert.equal(extractPhone("no number here"), null);
  assert.match(extractTime("tomorrow morning"), /tomorrow/);
  assert.match(extractTime("Friday at 2 pm"), /friday/);
});

test("full booking flow completes", () => {
  const s = createSession();
  const lines = [
    "I need a plumber",
    "Kitchen sink leaking under the cabinet",
    "Tomorrow morning around 9",
    "742 Evergreen Terrace",
    "My name is Alex Rivera",
    "555 013 4471",
  ];
  let out;
  for (const line of lines) out = handleUtterance(s, line);
  assert.match(out.say, /confirm/i);
  out = handleUtterance(s, "Yes correct");
  assert.equal(out.done, true);
  assert.equal(out.booking.service, "plumbing");
  assert.equal(out.booking.phone, "5550134471");
});

test("cancel ends the call politely", () => {
  const s = createSession();
  const out = handleUtterance(s, "never mind, cancel");
  assert.equal(out.done, true);
  assert.equal(out.booking, null);
});

test("relay handler maps prompts to speech", () => {
  const s = createSession();
  const out = handleRelayMessage(s, { type: "prompt", voicePrompt: "I need cleaning" });
  assert.ok(out.say.length > 0);
  assert.equal(handleRelayMessage(s, { type: "setup" }), null);
});

test("TwiML wires Conversation Relay to the websocket", () => {
  const xml = twimlFor("https://example.com");
  assert.match(xml, /ConversationRelay/);
  assert.match(xml, /wss:\/\/example\.com\/relay/);
});
