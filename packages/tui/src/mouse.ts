/** Ink strips the leading Escape. Consume clicks as well so they cannot enter a draft. */
export function mouseDelta(input: string): number | undefined {
  const event = /^\[<(\d+);\d+;\d+([Mm])$/.exec(input);
  if (!event) return undefined;
  if (event[2] === "m") return 0;
  const button = Number(event[1]) & ~28; // ignore shift, alt and ctrl
  return button === 64 ? -3 : button === 65 ? 3 : 0;
}
