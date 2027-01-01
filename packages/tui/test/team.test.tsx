import React from "react";
import { expect, it } from "vitest";
import { render } from "ink-testing-library";
import { updateWork, type AgentWork } from "@brainstorming/core";
import { Team } from "../src/components/team.js";

it("keeps both parents visible, associates children by owner and limits overflow", () => {
  const view = {
    work: new Map<string, AgentWork>(),
    live: new Map<string,string>(),
    statuses: new Map([["codex","thinking"],["antigravity","thinking"],["glimmer","idle"]] as const),
  };
  for (const [owner, name] of [["codex","Render"], ["antigravity","Audio"]]) {
    let work = updateWork(undefined,{type:"task",label:"Review " + name});
    work = updateWork(work,{type:"operation",id:"t",label:"Read " + name});
    for (let i=0;i<12;i++) work = updateWork(work,{type:"subagent",child:{id:String(i),name:name+i,status:"running"}});
    view.work.set(owner,work);
  }
  const {lastFrame,unmount} = render(<Team view={view} targets={[]} height={15} width={34} />);
  const frame = lastFrame()!;
  expect(frame).toMatch(/codex[\s\S]*Read Render[\s\S]*Render11[\s\S]*antigravity[\s\S]*Audio11[\s\S]*glimmer/);
  expect(frame).toContain("/work");
  expect(frame.split("\n").length).toBeLessThanOrEqual(15);
  unmount();
});
