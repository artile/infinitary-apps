import { runEnd } from "./besideRun";
import { type OwnedRun, sameRun } from "./runCommand";
import type { RunStatus } from "./runStatus";

/** One end can be a crash the service manager's next start gets past; a second in a row is a pattern. */
const KEEPS_ENDING = 2;

/**
 * The runs of the window's own agent that ended before they welcomed it, in a
 * row (docs/run.md, "When the command stops"). Each new run restarts every
 * wait the window counts, so without this count a run that is ended again and
 * again every ten seconds never reaches a notice that stays (#2940). A
 * crash and a stop signal count; a quit, an update's end and a welcome start
 * the count over.
 */
export class EndedStarts {
  private seen: OwnedRun | null = null;
  private welcomed: OwnedRun | null = null;
  private count = 0;

  /** One reading of the records, with the run they name where it is the agent's own. */
  read(status: Pick<RunStatus, "running" | "run" | "lastStop">, owned: OwnedRun | null): void {
    // Unreadable says nothing of an end.
    if (status.running === null) return;
    const seen = this.seen;
    if (seen && !(status.running === true && sameRun(status.run, seen))) {
      this.seen = null;
      // A next run may hold the folder already, so how the last one ended is read from its record alone.
      const end = runEnd({ running: false, lastStop: status.lastStop }, seen);
      // macOS stops a run it does not let go on with a signal the run records as a clean stop.
      this.count = end?.ending === "crashed" || end?.ending === "signal" ? this.count + 1 : 0;
    }
    if (status.running === true && owned && !sameRun(owned, this.welcomed)) this.seen = owned;
  }

  /** `run` welcomed the window, or the window itself is about to end it: nothing before counts. */
  startOver(run: OwnedRun | null): void {
    this.welcomed = run;
    this.seen = null;
    this.count = 0;
  }

  /** Whether any start since the last welcome ended before it welcomed the window. */
  get any(): boolean {
    return this.count > 0;
  }

  get keepsEnding(): boolean {
    return this.count >= KEEPS_ENDING;
  }
}
