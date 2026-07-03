const allowed = {
  level: new Set(["info", "warn", "error"]),
  component: new Set(["application", "database", "ingestion", "delivery"]),
  event: new Set(["started", "stopped", "health_changed", "operation_failed"]),
  status: new Set(["healthy", "unhealthy", "success", "failure"]),
  errorCode: new Set(["CONFIG_INVALID", "DATABASE_UNAVAILABLE", "TELEGRAM_UNAVAILABLE", "INTERNAL_ERROR"]),
} as const;

export interface SafeLogEntry {
  level: "info" | "warn" | "error";
  component: "application" | "database" | "ingestion" | "delivery";
  event: "started" | "stopped" | "health_changed" | "operation_failed";
  status?: "healthy" | "unhealthy" | "success" | "failure";
  durationMs?: number;
  errorCode?: "CONFIG_INVALID" | "DATABASE_UNAVAILABLE" | "TELEGRAM_UNAVAILABLE" | "INTERNAL_ERROR";
}

export function safeLog(fields: SafeLogEntry, write: (line: string) => void = console.log): void {
  const candidate = fields as unknown as Record<string, unknown>;
  const safe: Record<string, unknown> = {};
  for (const key of ["level", "component", "event", "status", "errorCode"] as const) {
    const value = candidate[key];
    if (typeof value === "string" && allowed[key].has(value)) safe[key] = value;
  }
  if (typeof candidate.durationMs === "number" && Number.isFinite(candidate.durationMs) && candidate.durationMs >= 0) {
    safe.durationMs = candidate.durationMs;
  }
  write(JSON.stringify(safe));
}
