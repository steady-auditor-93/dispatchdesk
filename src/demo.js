// Offline demo: replays a scripted call through the booking brain.
import { createSession, handleUtterance, GREETING } from "./brain.js";

const script = [
  "Hi, I need a plumber",
  "My kitchen sink is leaking under the cabinet",
  "Tomorrow morning around 9",
  "742 Evergreen Terrace, Springfield",
  "My name is Alex Rivera",
  "555 013 4471",
  "Yes, that's correct",
];

const session = createSession();
console.log("AGENT:", GREETING);
for (const line of script) {
  console.log("CALLER:", line);
  const out = handleUtterance(session, line);
  console.log("AGENT:", out.say);
  if (out.booking) console.log("BOOKING:", JSON.stringify(out.booking, null, 2));
  if (out.done) break;
}
