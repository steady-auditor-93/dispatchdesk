// DispatchDesk booking brain.
//
// Two layers:
//  1. A deterministic slot-filling state machine (service -> problem -> time
//     -> address -> name -> phone) that always works, even with no LLM key.
//  2. An optional OpenAI-compatible LLM layer that rephrases prompts and
//     extracts slots from free-form speech. If the LLM call fails or no key
//     is configured, the state machine takes over seamlessly.
//
// The brain is transport-agnostic: feed it caller utterances, it returns
// { say, done, booking } — the Conversation Relay server speaks `say`.

export const SERVICES = {
  plumbing: { label: "plumbing", keywords: ["plumb", "leak", "pipe", "drain", "faucet", "toilet", "water heater"] },
  electrical: { label: "electrical", keywords: ["electric", "outlet", "breaker", "wiring", "light", "power"] },
  hvac: { label: "heating and cooling", keywords: ["hvac", "air condition", "ac ", "heater", "furnace", "cooling"] },
  cleaning: { label: "cleaning", keywords: ["clean", "maid", "deep clean"] },
  handyman: { label: "handyman", keywords: ["handyman", "repair", "fix", "door", "drywall", "paint"] },
};

export const SLOTS = ["service", "problem", "time", "address", "name", "phone"];

const PROMPTS = {
  service: "What kind of service do you need — plumbing, electrical, heating and cooling, cleaning, or a handyman?",
  problem: "Got it. Can you describe the problem in a sentence or two?",
  time: "When would you like us to come? For example, tomorrow morning, or Friday at 2 PM.",
  address: "What is the address where the work is needed?",
  name: "And what name should I put on the booking?",
  phone: "What is the best phone number for the confirmation text?",
};

export function detectService(text) {
  const t = ` ${text.toLowerCase()} `;
  for (const [key, svc] of Object.entries(SERVICES)) {
    if (svc.keywords.some((k) => t.includes(k))) return key;
  }
  return null;
}

export function extractPhone(text) {
  const digits = text.replace(/[^\d]/g, "");
  if (digits.length >= 7 && digits.length <= 15) return digits;
  return null;
}

export function extractTime(text) {
  const t = text.toLowerCase();
  const day = t.match(/\b(today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/);
  const clock = t.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/);
  const part = t.match(/\b(morning|afternoon|evening|noon)\b/);
  if (!day && !clock && !part) return null;
  const pieces = [];
  if (day) pieces.push(day[1]);
  if (clock && clock[1]) pieces.push(`${clock[1]}${clock[2] ? ":" + clock[2] : ""}${clock[3] ? " " + clock[3] : ""}`);
  else if (part) pieces.push(part[1]);
  return pieces.join(" ");
}

export function createSession() {
  return { slots: {}, turn: 0, done: false };
}

export function nextSlot(session) {
  return SLOTS.find((s) => !session.slots[s]) || null;
}

function fillFromUtterance(session, text) {
  const s = session.slots;
  let consumed = false;
  if (!s.service) { const v = detectService(text); if (v) { s.service = v; consumed = true; } }
  if (!s.phone) { const v = extractPhone(text); if (v) { s.phone = v; consumed = true; } }
  if (!s.time) { const v = extractTime(text); if (v) { s.time = v; consumed = true; } }
  // Free-text slots only take the utterance when no structured slot claimed
  // it, so "I need a plumber" sets the service instead of becoming the
  // problem description.
  if (!consumed) {
    const slot = nextSlot(session);
    if (slot === "problem" && text.trim().length > 3) s.problem = text.trim();
    else if (slot === "address" && /\d/.test(text)) s.address = text.trim();
    else if (slot === "name" && text.trim().length > 1) {
      s.name = text.replace(/^(my name is|i am|i'm|this is)\s+/i, "").trim();
    }
  }
  for (const k of Object.keys(s)) if (!s[k]) delete s[k];
}

export function summarize(booking) {
  const svc = SERVICES[booking.service]?.label || booking.service;
  return `a ${svc} visit for "${booking.problem}", ${booking.time}, at ${booking.address}, under the name ${booking.name}`;
}

export function handleUtterance(session, text) {
  session.turn += 1;
  const t = text.trim();
  if (/\b(cancel|never mind|forget it|stop)\b/i.test(t)) {
    session.done = true;
    return { say: "No problem, I've cancelled that. Thanks for calling DispatchDesk — goodbye!", done: true, booking: null };
  }
  fillFromUtterance(session, t);
  const slot = nextSlot(session);
  if (!slot) {
    if (!session.confirmed) {
      session.confirmed = true;
      return {
        say: `Let me confirm: ${summarize(session.slots)}. We will text ${session.slots.phone} with the details. Is that all correct?`,
        done: false,
        booking: null,
      };
    }
    if (/\b(yes|correct|right|sounds good|perfect)\b/i.test(t)) {
      session.done = true;
      return {
        say: "You're booked! A confirmation text is on its way, and a technician will call before arrival. Thanks for calling DispatchDesk.",
        done: true,
        booking: { ...session.slots, bookedAt: new Date().toISOString() },
      };
    }
    session.confirmed = false;
    session.slots = {};
    return { say: "Let's start over. " + PROMPTS.service, done: false, booking: null };
  }
  const ack = session.turn === 1 ? "Thanks for calling DispatchDesk. " : "";
  return { say: ack + PROMPTS[slot], done: false, booking: null };
}

export const GREETING =
  "Thanks for calling DispatchDesk, your home-services booking line. I can book a technician for you in about a minute. What kind of service do you need?";

// Optional LLM rephrasing. Returns null on any failure so callers fall back
// to the deterministic prompt.
export async function llmRephrase(text, context, env = process.env) {
  const key = env.LLM_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch(env.LLM_BASE_URL || "https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: env.LLM_MODEL || "gpt-4o-mini",
        messages: [
          { role: "system", content: "You are DispatchDesk, a warm, concise phone booking agent. Rephrase the next thing to say so it sounds natural. Keep it under 30 words. Do not add new questions." },
          { role: "user", content: `Context: ${context}\nSay this, rephrased: ${text}` },
        ],
        max_tokens: 80,
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.choices?.[0]?.message?.content?.trim() || null;
  } catch {
    return null;
  }
}
