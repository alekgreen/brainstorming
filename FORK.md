# alekgreen/brainstorming

Build locally with Node 22 and pnpm 10.

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm --filter brainstorming build
./apps/cli/dist/index.js --agents
```

The CLI entry is `apps/cli/dist/index.js`. Rebuild after edits. Use `--version` to check which installation is active.

## Chat

The header shows the fork build and the working directory. A sidebar appears at 104 columns and 23 rows. Smaller terminals list participants under the header.

- Use the wheel or PgUp/PgDn to pause following replies and read history. Press End or Esc, scroll to the bottom or send a message to follow new replies again.
- Interactive terminals use a separate screen. To select text while mouse reporting is active, hold Shift in terminals that support it.
- Use Ctrl+J for a new line, Enter to send, Tab to complete an agent or command, and Ctrl+A/E to jump to the beginning/end of the draft.
- Toggle tool activity with /tools. The underlying log stays intact.


- Plain messages go to everyone. Each agent can silently pass. An explicit mention applies to that message alone. Use @all when you want to explicitly call the whole team.
- ↑ and ↓ recall this run's inputs. ↓ past the newest input restores your draft. Ctrl+U clears the line.
- Tool activity remains in the room log. Start with `--verbose` to display it.
- Errors appear once in the conversation. A complete but silent Glimmer turn is allowed.

## Local settings

Merge the relevant keys into the existing user config at `~/.config/brainstorming/config.json` or under `$XDG_CONFIG_HOME`.

```json
{
  "agents": {
    "codex": { "enabled": true, "approvalsReviewer": "auto_review" },
    "glimmer": {
      "enabled": true,
      "workspace": "/absolute/project/path",
      "host": "user@host",
      "model": "your-llama-cpp-model",
      "personaExtra": "You have chat access only. Reply in the user's language."
    }
  }
}
```

Codex routes approval requests to its built-in reviewer when supported. The reviewer may deny a request. Choose `user` for manual review. The new thread still uses workspace-write sandboxing and on-request approvals. The reviewer is also selected on resume.

Glimmer uses noninteractive SSH and remote curl to reach llama.cpp on 127.0.0.1 port 8081. Only the configured directory enables it. When addressed, it receives conversation history, including prior chat messages. It has no file or shell tools. Keep host settings and room logs out of Git.

## Live work

The right panel shows each participant's current request, plan step or public progress update and active tool. A line marked ↳ belongs to the agent above it. The panel keeps live children and the latest 20 settled or unconfirmed entries per participant for this run. Use `/work` to expand the list on any screen, wheel or PgUp/PgDn to scroll and Esc to return to chat.

Codex provides thread and collaboration events. Antigravity reports what its stream exposes, and Claude reports subagent tasks. A tool call may lack child metadata, and a finished launch can still have an unknown child status. An unknown status is shown as `? статус`. A shortened ID is used if no name was reported. Glimmer has no tools. The work panel does not launch agents or save child event payloads in the transcript.
