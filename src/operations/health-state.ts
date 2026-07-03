import { readFileSync, renameSync, writeFileSync } from "node:fs";

import type { PipelineState } from "./health.js";

export class FileHealthState {
  constructor(private readonly path: string) {}

  write(state: PipelineState): void {
    const temporaryPath = `${this.path}.tmp`;
    writeFileSync(temporaryPath, JSON.stringify(state), { encoding: "utf8", mode: 0o600 });
    renameSync(temporaryPath, this.path);
  }

  read(): PipelineState {
    const parsed = JSON.parse(readFileSync(this.path, "utf8")) as Partial<PipelineState>;
    if (!["healthy", "unhealthy"].includes(parsed.ingestion ?? "") ||
        !["healthy", "unhealthy"].includes(parsed.delivery ?? "")) {
      throw new Error("Invalid health state");
    }
    return parsed as PipelineState;
  }
}
