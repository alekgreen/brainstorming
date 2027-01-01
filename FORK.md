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

- The input shows recipients for messages without mentions. A new mention overrides them.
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
