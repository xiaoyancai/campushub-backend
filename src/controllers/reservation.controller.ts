import type { RequestHandler, Response } from "express";
import {
  createReservationService,
  type ReservationService,
} from "../services/reservation.service.js";
import type { AuthenticatedLocals } from "../middleware/auth.js";
import type { Reservation, ErrorResponse } from "../types/reservation.js";

type Params = Record<string, string>;
type Query = Record<string, unknown>;
type Handler<T> = RequestHandler<
  Params,
  T | ErrorResponse,
  unknown,
  Query,
  AuthenticatedLocals
>;
interface ReservationControllers {
  createReservation: Handler<Reservation>;
  listUserReservations: Handler<Reservation[]>;
  getReservation: Handler<Reservation>;
  cancelReservation: Handler<void>;
  confirmReservation: Handler<Reservation>;
}
function fail<T>(
  response: Response<T | ErrorResponse, AuthenticatedLocals>,
  status: 400 | 403 | 404,
  code: string,
  message: string,
): void {
  const body: ErrorResponse = { code, message };
  response.status(status).json(body);
}
function nonempty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
export function validDateTime(value: unknown): value is string {
  if (typeof value !== "string") return false;
  // All accepted ISO 8601 timestamps contain at most 29 characters.
  if (value.length > 29) return false;
  const match =
    /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d|\.\d\d|\.\d\d\d)?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(
      value,
    );
  if (!match) return false;
  const year = Number(match[1]),
    month = Number(match[2]),
    day = Number(match[3]);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const maxDay = days[month - 1];
  return (
    maxDay !== undefined && day <= maxDay && Number.isFinite(Date.parse(value))
  );
}
export function createReservationControllers(
  service: ReservationService = createReservationService(),
): ReservationControllers {
  return {
    async createReservation(request, response): Promise<void> {
      const body = request.body;
      if (
        !isRecord(body) ||
        Object.keys(body).some(
          (k) => !["resourceId", "userId", "startTime", "endTime"].includes(k),
        ) ||
        !nonempty(body.resourceId) ||
        !nonempty(body.userId) ||
        !validDateTime(body.startTime) ||
        !validDateTime(body.endTime)
      ) {
        fail(
          response,
          400,
          "VALIDATION_ERROR",
          "Provide resourceId, userId, startTime and endTime only, with non-empty IDs and valid ISO 8601 timestamps including a timezone.",
        );
        return;
      }
      const subject = response.locals.subject;
      if (body.userId !== subject) {
        fail(
          response,
          403,
          "FORBIDDEN",
          "You can only book for your own account.",
        );
        return;
      }
      response.status(201).json(
        await service.create({
          resourceId: body.resourceId,
          userId: subject,
          startTime: body.startTime,
          endTime: body.endTime,
        }),
      );
    },
    async confirmReservation(request, response): Promise<void> {
      const id = request.params.id;
      const reservation =
        id === undefined
          ? undefined
          : await service.confirm(id, response.locals.subject);
      if (!reservation) {
        fail(response, 404, "NOT_FOUND", "Reservation not found.");
        return;
      }
      response.status(200).json(reservation);
    },
    async cancelReservation(request, response): Promise<void> {
      const id = request.params.id;
      if (
        id === undefined ||
        !(await service.cancel(id, response.locals.subject))
      ) {
        fail(response, 404, "NOT_FOUND", "Reservation not found.");
        return;
      }
      response.status(204).end();
    },
    async getReservation(request, response): Promise<void> {
      const id = request.params.id;
      const reservation =
        id === undefined
          ? undefined
          : await service.getById(id, response.locals.subject);
      if (reservation === undefined) {
        fail(response, 404, "NOT_FOUND", "Reservation not found.");
        return;
      }
      response.status(200).json(reservation);
    },
    async listUserReservations(request, response): Promise<void> {
      const userId = request.params.userId;
      if (!nonempty(userId)) {
        fail(response, 400, "VALIDATION_ERROR", "userId must be non-empty.");
        return;
      }
      const subject = response.locals.subject;
      if (userId !== subject) {
        fail(
          response,
          403,
          "FORBIDDEN",
          "You can only read your own bookings.",
        );
        return;
      }
      response.status(200).json(await service.listForUser(subject));
    },
  };
}
