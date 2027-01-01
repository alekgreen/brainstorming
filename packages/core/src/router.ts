/** Explicit recipients apply to one user message. Plain text always reaches the room. */
export function resolveTargets(args: { mentions: string[]; roster: string[] }): string[] {
  return [...(args.mentions.length ? args.mentions : args.roster)];
}
