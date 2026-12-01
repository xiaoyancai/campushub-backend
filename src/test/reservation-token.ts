import { randomBytes } from "node:crypto";
import { SignJWT } from "jose";
import { reservationAudience, reservationIssuer } from "../middleware/auth.js";

export const testSigningKey = Uint8Array.from(randomBytes(32));

export function signTestToken(
  subject: string,
  key: Uint8Array = testSigningKey,
  expiresAt: string | number = "5m",
): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(reservationIssuer)
    .setAudience(reservationAudience)
    .setSubject(subject)
    .setExpirationTime(expiresAt)
    .sign(key);
}
