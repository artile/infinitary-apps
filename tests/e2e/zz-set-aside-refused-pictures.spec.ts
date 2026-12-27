import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import * as m from "../../src/shared/i18n/messages.generated";
import { scratchDir } from "../helpers/scratchDirs";
import { launchApp } from "./launch";
import { heroShot, regionShot } from "./pictures";
import { JOINED, seedSetAside } from "./setAsideFixtures";
import { settingRow } from "./settings";
import { pressWindowKey } from "./windowKeys";

const STATE = process.env.GITHUB_REF_NAME?.endsWith("-after") ? "after" : "before";

test("photograph Remove of an old copy that leaves a file behind", async ({}, testInfo) => {
  const userDataDir = scratchDir("infinitary-set-aside-pictures-");
  const { joined } = seedSetAside(userDataDir);
  const stuck = join(joined, "handed-over", "projects", "api", "go", "pkg");
  mkdirSync(stuck, { recursive: true });
  writeFileSync(join(stuck, "go.sum"), "h1:");
  execFileSync("sudo", ["-n", "chown", "-R", "root:root", stuck]);

  const { app, page, close } = await launchApp({ userDataDir });
  try {
    await pressWindowKey(app, ",", ["meta"]);
    const row = settingRow(page, "set-aside");
    const work = row.locator(`[data-set-aside="${JOINED}"]`);
    await expect(work).toBeVisible();
    await work.getByRole("button").click();
    await row.getByRole("button", { name: m.settingsGeneralSetAsideConfirm() }).click();
    await expect(work).toHaveCount(0);
    await expect(row.getByRole(STATE === "before" ? "status" : "alert")).toBeVisible();
    await regionShot(row, testInfo.outputPath("evidence", `set-aside-row-${STATE}.png`));
    if (STATE === "after")
      await heroShot(app, page, {
        region: row,
        name: "set-aside-refused",
        dir: testInfo.outputPath("evidence"),
      });
  } finally {
    await close();
    execFileSync("sudo", ["-n", "rm", "-rf", userDataDir]);
  }
});
