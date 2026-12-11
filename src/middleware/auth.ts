import { jwtVerify, errors } from "jose";
import type { RequestHandler } from "express";
import { ConfigurationError } from "../config/environment.js";

import { reservationAudience, reservationIssuer } from "../contracts/reservation-auth.contract.js";
export { reservationAudience, reservationIssuer };

export interface AuthenticatedLocals {
  subject: string;
}

export function reservationSigningKey(secret: string | undefined): Uint8Array {
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new ConfigurationError(
      "RESERVATION_JWT_SECRET must be at least 32 bytes.",
    );
  }
  return new TextEncoder().encode(secret);
}

export function authenticateReservation(
  key: Uint8Array,
  audience = reservationAudience,
): RequestHandler {
  return async (request, response, next): Promise<void> => {
    const token = request
      .get("Authorization")
      ?.match(/^Bearer ([\w.-]+)$/i)?.[1];
    if (token) {
      try {
        const { payload } = await jwtVerify(token, key, {
          algorithms: ["HS256"],
          issuer: reservationIssuer,
          audience,
          requiredClaims: ["sub", "exp"],
        });
        if (typeof payload.sub === "string" && payload.sub.trim()) {
          response.locals.subject = payload.sub;
          next();
          return;
        }
      } catch (error: unknown) {
        if (!(error instanceof errors.JOSEError)) throw error;
      }
    }
    response.set("WWW-Authenticate", "Bearer").status(401).json({
      code: "UNAUTHORIZED",
      message: "A valid reservation access token is required.",
    });
  };
}
