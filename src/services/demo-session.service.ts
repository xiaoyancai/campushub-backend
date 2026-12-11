import { randomUUID } from "node:crypto";
import { SignJWT } from "jose";
import type { DemoSession } from "../contracts/reservation.contract.js";
import { demoAudience, reservationIssuer } from "../contracts/reservation-auth.contract.js";

export async function issueDemoSession(key: Uint8Array): Promise<DemoSession> {
  const userId = `guest-${randomUUID()}`;
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(reservationIssuer)
    .setAudience(demoAudience)
    .setSubject(userId)
    .setExpirationTime("8h")
    .sign(key);
  return { userId, token };
}
