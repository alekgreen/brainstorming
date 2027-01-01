import type { ReactElement } from "react";
import { render } from "ink";

const enter = "\x1b[?1049h\x1b[H\x1b[?1006h\x1b[?1000h";
const leave = "\x1b[?1000l\x1b[?1006l\x1b[?1049l\x1b[?25h";

/** Keep Ink frames and wheel events out of the shell's scrollback. */
export async function renderChat(element: ReactElement): Promise<void> {
  const terminal = process.stdin.isTTY && process.stdout.isTTY &&
    process.env.TERM !== "dumb" && process.env.INK_SCREEN_READER !== "true";
  if (!terminal) {
    await render(element).waitUntilExit();
    return;
  }
  const restore = () => process.stdout.write(leave);
  process.once("exit", restore);
  process.stdout.write(enter);
  try {
    // Ink 6.8 incremental updates miss the trailing newline in a rows - 1 viewport.
    // Repaint the frame so the old prompt and header cannot survive a cursor offset.
    const instance = render(element);
    const stop = () => instance.unmount();
    process.once("SIGTERM", stop);
    process.once("SIGHUP", stop);
    process.once("SIGINT", stop);
    try {
      await instance.waitUntilExit();
    } finally {
      process.off("SIGTERM", stop);
      process.off("SIGHUP", stop);
      process.off("SIGINT", stop);
    }
  } finally {
    process.off("exit", restore);
    restore();
  }
}
