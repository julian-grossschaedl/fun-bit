// How far this device's clock is from the server's. Pure, so it can be tested.

/** `skew` = server clock minus mine, measured with one question and answer that took `rtt` ms. `at` = when, on my clock. */
export type Clock = { skew: number; rtt: number; at: number };
const OLD_MS = 60_000;

/** The server read its clock somewhere between asking and answering. The middle is the best guess, wrong by at most half of `rtt`. */
export const measure = (asked: number, rtt: number, server: number): Clock => ({ skew: Math.round(server - (asked + rtt / 2)), rtt, at: asked + rtt });

/** Keeps the more exact measurement, but follows at once when one of the clocks was changed. */
export function better(old: Clock | null, now: Clock): Clock {
  if (!old) return now;
  const jumped = Math.abs(now.skew - old.skew) > (now.rtt + old.rtt) / 2 + 30;
  return jumped || now.rtt <= old.rtt || now.at - old.at > OLD_MS ? now : old;
}
