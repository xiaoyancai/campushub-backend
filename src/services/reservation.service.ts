import { randomUUID } from "node:crypto";
import {
  DemoResourceLockModel,
  ResourceModel,
  type ResourceRecord,
} from "../models/Resource.model.js";
import {
  DemoReservationModel,
  ReservationModel,
  type ReservationRecord,
} from "../models/Reservation.model.js";
import type {
  CreateReservationRequest,
  Reservation,
} from "../types/reservation.js";

export class ReservationFailure extends Error {
  constructor(
    public readonly code:
      | "UNKNOWN_RESOURCE"
      | "RESOURCE_UNAVAILABLE"
      | "DOUBLE_BOOKING"
      | "VALIDATION_ERROR"
      | "INVALID_TRANSITION",
    message: string,
  ) {
    super(message);
  }
}
export interface ReservationService {
  create(input: CreateReservationRequest): Promise<Reservation>;
  listForUser(userId: string): Promise<Reservation[]>;
  getById(id: string, userId: string): Promise<Reservation | undefined>;
  cancel(id: string, userId: string): Promise<boolean>;
  confirm(id: string, userId: string): Promise<Reservation | undefined>;
}
type PopulatedReservation = Omit<ReservationRecord, "resourceId"> & {
  resourceId: ResourceRecord | null;
};
function toResponse(record: PopulatedReservation): Reservation {
  if (!record.resourceId) throw new Error("Reservation resource is missing");
  return {
    id: record.publicId,
    resourceId: record.resourceId.publicId,
    userId: record.userId,
    startTime: record.startTime.toISOString(),
    endTime: record.endTime.toISOString(),
    status: record.status,
  };
}
export function createReservationService(demo = false): ReservationService {
  const reservations = demo ? DemoReservationModel : ReservationModel;
  return {
    async create(input: CreateReservationRequest): Promise<Reservation> {
      const startTime = new Date(input.startTime),
        endTime = new Date(input.endTime);
      if (
        !Number.isFinite(startTime.getTime()) ||
        !Number.isFinite(endTime.getTime()) ||
        endTime <= startTime
      ) {
        throw new ReservationFailure(
          "VALIDATION_ERROR",
          "endTime must be after startTime.",
        );
      }

      const resourceFilter = { publicId: { $eq: input.resourceId } };
      const demoResource = demo && await ResourceModel.findOne(resourceFilter);
      if (demoResource) {
        await DemoResourceLockModel.updateOne(
          { _id: demoResource._id },
          { $setOnInsert: { bookingVersion: 0 } },
          { upsert: true },
        );
      }

      return ResourceModel.db.transaction(
        async (session): Promise<Reservation> => {
          const resource = demo
            ? demoResource
            : await ResourceModel.findOneAndUpdate(
                resourceFilter,
                { $inc: { bookingVersion: 1 } },
                { returnDocument: "after", session },
              );
          if (!resource)
            throw new ReservationFailure(
              "UNKNOWN_RESOURCE",
              "Unknown resourceId.",
            );
          if (!resource.isAvailable)
            throw new ReservationFailure(
              "RESOURCE_UNAVAILABLE",
              "Resource is currently unavailable.",
            );
          if (demo) {
            await DemoResourceLockModel.updateOne(
              { _id: resource._id },
              { $inc: { bookingVersion: 1 } },
              { session },
            );
          }
          const overlap = await reservations.exists({
            resourceId: resource._id,
            ...(demo ? { userId: input.userId } : {}),
            status: { $in: ["PENDING", "CONFIRMED"] },
            startTime: { $lt: endTime },
            endTime: { $gt: startTime },
          }).session(session);
          if (overlap)
            throw new ReservationFailure(
              "DOUBLE_BOOKING",
              "Resource is already reserved for this time slot.",
            );
          const record = new reservations({
            publicId: randomUUID(),
            resourceId: resource._id,
            userId: input.userId,
            startTime,
            endTime,
            status: "CONFIRMED",
          });
          await record.save({ session });
          return toResponse({
            ...record.toObject(),
            resourceId: resource.toObject(),
          });
        },
      );
    },
    async confirm(
      id: string,
      userId: string,
    ): Promise<Reservation | undefined> {
      // Conditional update makes cancellation terminal, even during concurrent requests.
      const record = await reservations.findOneAndUpdate(
        {
          publicId: { $eq: id },
          userId: { $eq: userId },
          status: { $in: ["PENDING", "CONFIRMED"] },
        },
        { $set: { status: "CONFIRMED" } },
        { returnDocument: "after" },
      )
        .populate<{ resourceId: ResourceRecord | null }>("resourceId")
        .lean();
      if (record) return toResponse(record);
      if (
        await reservations.exists({
          publicId: { $eq: id },
          userId: { $eq: userId },
        })
      ) {
        throw new ReservationFailure(
          "INVALID_TRANSITION",
          "Cancelled reservations cannot be confirmed.",
        );
      }
      return undefined;
    },
    async cancel(id: string, userId: string): Promise<boolean> {
      const result = await reservations.updateOne(
        { publicId: { $eq: id }, userId: { $eq: userId } },
        { $set: { status: "CANCELLED" } },
      );
      return result.matchedCount > 0;
    },
    async getById(
      id: string,
      userId: string,
    ): Promise<Reservation | undefined> {
      const record = await reservations.findOne({
        publicId: { $eq: id },
        userId: { $eq: userId },
      })
        .populate<{ resourceId: ResourceRecord | null }>("resourceId")
        .lean();
      return record ? toResponse(record) : undefined;
    },
    async listForUser(userId: string): Promise<Reservation[]> {
      const records = await reservations.find({
        userId: { $eq: userId },
      })
        .sort({ startTime: 1, publicId: 1 })
        .populate<{ resourceId: ResourceRecord | null }>("resourceId")
        .lean();
      return records.map(toResponse);
    },
  };
}
