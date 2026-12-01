import type { RequestHandler } from "express";

const reservedKeys = new Set(["__proto__", "constructor", "prototype"]);

function hasUnsafeKeys(value: unknown): boolean {
  const pending: unknown[] = [value];
  while (pending.length > 0) {
    const current = pending.pop();
    if (typeof current !== "object" || current === null) continue;
    for (const [key, child] of Object.entries(current)) {
      if (key.startsWith("$") || key.includes(".") || reservedKeys.has(key)) {
        return true;
      }
      pending.push(child);
    }
  }
  return false;
}

export const sanitizeReservation: RequestHandler = (
  request,
  response,
  next,
) => {
  if (Object.keys(request.query).length > 0 || hasUnsafeKeys(request.body)) {
    response.status(400).json({
      code: "VALIDATION_ERROR",
      message:
        "Reservation endpoints do not accept query parameters or unsafe body keys.",
    });
    return;
  }
  next();
};
