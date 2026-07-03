import { timingSafeEqual } from "node:crypto";

export type PipelineStatus = "healthy" | "unhealthy";
export interface PipelineState { ingestion: PipelineStatus; delivery: PipelineStatus }

function authorized(presented: string, configured: string): boolean {
  const left = Buffer.from(presented);
  const right = Buffer.from(configured);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function getHealthSnapshot(state: PipelineState, presentedToken: string, configuredToken: string) {
  if (!authorized(presentedToken, configuredToken)) return null;
  return {
    overall: state.ingestion === "healthy" && state.delivery === "healthy" ? "healthy" : "unhealthy",
    ingestion: state.ingestion,
    delivery: state.delivery,
  } as const;
}
