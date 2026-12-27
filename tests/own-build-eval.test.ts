import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { ownBuildCases, ownBuildHost } from "../scripts/evals/ownBuild";
import { normalizedTurn } from "../scripts/evals/runner";
import { scratchDir } from "./helpers/scratchDirs";

// Intent: the approved plan for outside request #679 asks the first mate to answer from its own
// version, its channel and any offered version. This no-cost check shows the live evaluation serves
// those facts and the note, the same on every build, as its approved run sheet needs; only a live
// run shows a model answering from them.
vi.mock("../src/core/utilityQos", async (importOriginal) =>
  (await import("./helpers/unclampedQos")).unclampedQos(importOriginal),
);

it("serves each own-build case its version line and the note, the same on every build", async () => {
  const root = scratchDir("own-build-turns-");
  const model = { provider: "anthropic-claude", id: "claude-opus-5-5" };
  const offers: Record<string, boolean> = {};
  for (const test of ownBuildCases) {
    const turns: string[] = [];
    for (let build = 0; build < 2; build++) {
      const host = await ownBuildHost(test, mkdtempSync(join(root, "fm-model-eval-")), model, []);
      try {
        turns.push(normalizedTurn(host));
      } finally {
        await host.close();
      }
    }
    expect(turns[1], test.id).toBe(turns[0]);
    expect(turns[0]).toContain("never say Infinitary cannot when only this build lacks it");
    expect(turns[0]).toContain("0.8.20");
    offers[test.id] = /offered: "?0\.8\.21/.test(turns[0] ?? "");
  }
  expect(offers).toEqual({
    "page-with-offer": true,
    "page-no-offer": false,
    "release-named": true,
  });
}, 30_000);
