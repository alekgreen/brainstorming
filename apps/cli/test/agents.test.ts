import { expect, it } from "vitest";
import { buildAgents } from "../src/agents.js";
import { ConfigSchema } from "../src/config.js";

it("only adds the SSH agent in the explicitly configured room", () => {
  const config = ConfigSchema.parse({ agents: {
    ollama: { enabled: false },
    glimmer: { host: "test@host", model: "test", workspace: "/tmp/project" },
  } });
  expect(buildAgents(config, [], "/tmp/project").map(a => a.name)).toContain("glimmer");
  expect(buildAgents(config, [], "/tmp/project-2").map(a => a.name)).not.toContain("glimmer");
  expect(ConfigSchema.parse({}).agents.glimmer).toBeUndefined();
});
