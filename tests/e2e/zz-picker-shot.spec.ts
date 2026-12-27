import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { scratchDir } from "../helpers/scratchDirs";
import { seedAccountAuth, seedAccountRegistry, seedAccountStore } from "./accountFixtures";
import { expectClaudeConnected, launchSignedInClaude } from "./claudeAccount";
import { writeMockClaudeClient } from "./mockClaudeClient";
import { setThemeViaSettings } from "./theme";
const GROK_DISABLED = "acct_grok_off";
const GROK_PERSONAL = "acct_grok1";
const CLAUDE_PERSONAL = "acct_claude1";

function seedAccounts(userDataDir: string): void {
  seedAccountStore(userDataDir, "xai", GROK_DISABLED, { recursive: true, mode: 0o700 });
  seedAccountAuth(
    userDataDir,
    "xai",
    GROK_DISABLED,
    { xai: { type: "api_key", key: "x" } },
    {
      mode: 0o600,
    },
  );

  seedAccountStore(userDataDir, "xai", GROK_PERSONAL, { recursive: true, mode: 0o700 });
  seedAccountAuth(
    userDataDir,
    "xai",
    GROK_PERSONAL,
    { xai: { type: "api_key", key: "y" } },
    { mode: 0o600 },
  );
  seedAccountStore(userDataDir, "anthropic-claude", CLAUDE_PERSONAL, {
    recursive: true,
    mode: 0o700,
  });
  seedAccountRegistry(
    userDataDir,
    [
      {
        id: GROK_DISABLED,
        providerId: "xai",
        kind: "api_key",
        label: "Old key",
        // Signed in, but switched off: it leaves the selection pool, so it
        // leaves this section too.
        enabled: false,
        createdAt: Date.parse("2026-08-01T00:00:00Z"),
      },
      {
        id: CLAUDE_PERSONAL,
        providerId: "anthropic-claude",
        kind: "subscription_oauth",
        label: "Personal Max",
        enabled: true,
        createdAt: Date.parse("2026-08-02T00:00:00Z"),
      },
      {
        id: GROK_PERSONAL,
        providerId: "xai",
        kind: "api_key",
        label: "Personal",
        enabled: true,
        createdAt: Date.parse("2026-08-03T00:00:00Z"),
      },
    ],
    {},
    { mode: 0o600 },
  );
}
import { modelsSection } from "./modelsBoard";
import { heroShot, regionShot } from "./pictures";
import { resizeWindow } from "./layout";


test("picker find field over scrolled rows", async () => {
  const OUT = test.info().outputPath("evidence");
  mkdirSync(OUT, { recursive: true });
  const userDataDir = scratchDir("infinitary-e2e-");
  seedAccounts(userDataDir);
  const launched = await launchSignedInClaude(CLAUDE_PERSONAL, {
    withMockProvider: true,
    userDataDir,
    env: {
      INFINITARY_CLAUDE_USAGE_URL: "http://127.0.0.1:9/usage",
      INFINITARY_CLAUDE_CLI: writeMockClaudeClient(scratchDir("infinitary-claude-stub-")),
    },
  });
  try {
    const { page } = launched;
    await expectClaudeConnected(page, CLAUDE_PERSONAL);
    await resizeWindow(launched.app, page, { width: 1200, height: 900 });
    for (const theme of ["dark", "light"] as const) {
      await setThemeViaSettings(page, theme, { close: false });
      await page.getByRole("tab", { name: "Intelligence" }).click();
      const models = modelsSection(page);
      await expect(models).toBeVisible({ timeout: 20_000 });
      const head = models.getByRole("button", { name: /^Models/ });
      if ((await head.getAttribute("aria-expanded")) !== "true") await head.click();
      const high = models.locator('[data-slot-group="high"]');
      const picker = high.getByRole("group", { name: /Add a model to/ });
      if ((await picker.count()) === 0) await high.getByRole("button", { name: "Add model" }).click();
      await expect(picker).toBeVisible();
      const material = await page.evaluate(() => document.documentElement.dataset.windowMaterial);
      console.log("material", material);
      await picker.evaluate((el) => {
        el.scrollTop = 70;
      });
      await page.mouse.move(0, 0);
      await regionShot(picker, `${OUT}/picker-${theme}.png`);
      await page.evaluate(() => {
        document.documentElement.dataset.windowMaterial = "translucent";
      });
      await picker.evaluate((el) => {
        el.scrollTop = 70;
      });
      await regionShot(picker, `${OUT}/picker-${theme}-translucent.png`);
      await page.evaluate(() => {
        delete document.documentElement.dataset.windowMaterial;
      });
      if (theme === "light") {
        const lane = high;
        await heroShot(launched.app, page, {
          region: picker,
          anchors: [lane.locator(".fm-models-lane-head")],
          name: "model-picker-find-field-solid",
          dir: OUT,
          ready: async () => {
            await page.evaluate(() => {
              document.documentElement.dataset.windowMaterial = "translucent";
            });
            await picker.evaluate((el) => {
              el.scrollTop = 70;
            });
          },
        });
      }
    }
  } finally {
    await launched.close();
  }
});
