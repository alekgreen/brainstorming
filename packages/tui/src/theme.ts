export const BUILD = "0.1.2-alekgreen.4";
export const mint = "#50E3BB";
export const slate = "#8495AE";
export const edge = "#475A76";
const colors: Record<string, string> = {
  user: "#F3C879", codex: "#71AEFF", glimmer: "#F499CD",
  antigravity: mint, claude: "#F79A70", ollama: "#B7A3FF",
};
export function authorColor(name: string): string {
  return colors[name] ?? slate;
}
