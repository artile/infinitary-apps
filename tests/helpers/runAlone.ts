import { spawn } from "node:child_process";
import { symlinkSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "vite";
import { onTestFinished } from "vitest";
import { hostEnv } from "../../src/core/hostEnv";
import { scratchDir } from "./scratchDirs";

/**
 * Builds `modules` for plain Node and answers `runAlone`, which runs work on
 * one of them in a process of its own. A file calls it at its top level, so
 * its modules are built once, before its first test and outside every test's
 * limit: a process that loaded the TypeScript source itself transformed the
 * whole word catalog each time a module's imports reached it, 5 s of a 5 s
 * budget on a busy runner (INF-20218).
 */
export async function builtToRunAlone<const Module extends string>(...modules: Module[]) {
  const root = fileURLToPath(new URL("../..", import.meta.url));
  const built = scratchDir("infinitary-thread-built-");
  await build({
    configFile: false,
    logLevel: "silent",
    root,
    resolve: {
      alias: { "@core": resolve(root, "src/core"), "@shared": resolve(root, "src/shared") },
    },
    ssr: { noExternal: true, target: "node" },
    build: {
      ssr: true,
      outDir: built,
      emptyOutDir: false,
      minify: false,
      target: "node24",
      rollupOptions: {
        input: modules.map((module) => resolve(root, module)),
        // No language is loaded here, and parsing them all takes the build about 1 GB (axiProcessBuild.ts).
        external: [/\/i18n\/translations\/[^/]+\.generated\.ts$/],
        output: { format: "es", entryFileNames: "[name].mjs", chunkFileNames: "[name]-[hash].mjs" },
      },
    },
  });
  // The database thread finds SQLite's native module from its own file's address.
  symlinkSync(join(root, "node_modules"), join(built, "node_modules"), "junction");

  /**
   * Runs `work` in a Node process of its own once nothing else keeps the
   * process alive (Node's `beforeExit`), so only the thread it starts can
   * keep the process alive while it answers. `work` names the module's
   * exports `thread`, and what it prints is the process's output. The script
   * is a file, as the phone check's are: `--input-type=module` would reach
   * the threads' evaluated source too, where it has no `require`.
   */
  return function runAlone(module: Module, work: string) {
    const script = join(scratchDir("infinitary-thread-run-"), "run.mjs");
    writeFileSync(
      script,
      `const thread = await import(${JSON.stringify(pathToFileURL(join(built, `${basename(module, ".ts")}.mjs`)).href)});
process.once("beforeExit", async () => {
${work}
});
`,
    );
    const child = spawn(process.execPath, [script], {
      env: hostEnv(),
      stdio: ["ignore", "pipe", "pipe"],
    });
    onTestFinished(() => {
      child.kill("SIGKILL");
    });
    const ran = { output: "", errors: "", ended: undefined as unknown };
    child.stdout.on("data", (part) => {
      ran.output += part;
    });
    child.stderr.on("data", (part) => {
      ran.errors += part;
    });
    child.once("exit", (code, signal) => {
      ran.ended = { code, signal };
    });
    return ran;
  };
}
