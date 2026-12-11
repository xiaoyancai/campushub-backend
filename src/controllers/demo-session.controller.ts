import type { RequestHandler } from "express";
import type { DemoSession } from "../contracts/reservation.contract.js";
import { issueDemoSession } from "../services/demo-session.service.js";

export function createDemoSessionController(
  key: Uint8Array,
): RequestHandler<Record<string, string>, DemoSession> {
  return async (_request, response) => {
    const session = await issueDemoSession(key);
    response.set("Cache-Control", "no-store").status(201).json(session);
  };
}
