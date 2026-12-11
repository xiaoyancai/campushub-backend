import { beforeEach, expect, test } from "@jest/globals";
import request from "supertest";
import { createApp } from "../../app.js";
import { seedResources } from "../../services/seed.service.js";
import { ReservationModel } from "../../models/Reservation.model.js";
import { slot } from "../../test/fixtures.js";
import { signTestToken, testSigningKey } from "../../test/reservation-token.js";

const app = createApp(testSigningKey);
const ownerToken = await signTestToken(slot.userId);
const otherToken = await signTestToken("other");
const base = "/api/v1";
beforeEach(seedResources);
test("POST creates, conflicts, reads history, confirms, cancels and frees slot", async () => {
  const created = await request(app)
    .post(`${base}/reservations`)
    .auth(ownerToken, { type: "bearer" })
    .send(slot)
    .expect(201);
  const record = await ReservationModel.findOne({
    userId: slot.userId,
  }).orFail();
  expect(created.body).toEqual({
    ...slot,
    id: record.publicId,
    status: "CONFIRMED",
  });
  const url = `${base}/reservations/${record.publicId}`;
  await request(app)
    .post(`${base}/reservations`)
    .auth(ownerToken, { type: "bearer" })
    .send(slot)
    .expect(409)
    .expect(({ body }) => expect(body.code).toBe("DOUBLE_BOOKING"));
  await request(app)
    .get(url)
    .auth(ownerToken, { type: "bearer" })
    .expect(200, created.body);
  await request(app)
    .get(`${base}/reservations/user/${slot.userId}`)
    .auth(ownerToken, { type: "bearer" })
    .expect(200, [created.body]);
  await request(app)
    .get(`${base}/reservations/user/other`)
    .auth(otherToken, { type: "bearer" })
    .expect(200, []);
  await request(app)
    .patch(`${url}/confirm`)
    .auth(ownerToken, { type: "bearer" })
    .expect(200);
  await request(app)
    .patch(`${url}/cancel`)
    .auth(ownerToken, { type: "bearer" })
    .expect(204);
  await request(app)
    .delete(url)
    .auth(ownerToken, { type: "bearer" })
    .expect(204);
  await request(app)
    .patch(`${url}/confirm`)
    .auth(ownerToken, { type: "bearer" })
    .expect(409);
  await request(app)
    .post(`${base}/reservations`)
    .auth(ownerToken, { type: "bearer" })
    .send(slot)
    .expect(201);
});
test.each(["get", "delete", "confirm", "cancel"])(
  "missing reservation %s is 404",
  async (action) => {
    const url = `${base}/reservations/missing`;
    const response =
      action === "get"
        ? request(app).get(url).auth(ownerToken, { type: "bearer" })
        : action === "delete"
          ? request(app).delete(url).auth(ownerToken, { type: "bearer" })
          : request(app)
              .patch(`${url}/${action}`)
              .auth(ownerToken, { type: "bearer" });
    await response
      .expect(404)
      .expect(({ body }) => expect(body.code).toBe("NOT_FOUND"));
  },
);
test.each([
  {},
  { userId: "" },
  { userId: "  " },
  { resourceId: 12 },
  { startTime: null },
  { startTime: "invalid" },
  { startTime: "2026-02-30T10:00:00Z" },
  { startTime: "2026-10-01T10:00:00" },
  { endTime: slot.startTime },
  { endTime: "2026-10-01T09:00:00Z" },
  { status: "CANCELLED" },
])("rejects malformed payload patch %j", async (patch) => {
  const payload = Object.keys(patch).length === 0 ? {} : { ...slot, ...patch };
  await request(app)
    .post(`${base}/reservations`)
    .auth(ownerToken, { type: "bearer" })
    .send(payload)
    .expect(400);
  expect(await ReservationModel.countDocuments()).toBe(0);
});
test.each(["resourceId", "userId", "startTime", "endTime"])(
  "rejects missing %s",
  async (key) => {
    const payload = Object.fromEntries(
      Object.entries(slot).filter(([field]) => field !== key),
    );
    await request(app)
      .post(`${base}/reservations`)
      .auth(ownerToken, { type: "bearer" })
      .send(payload)
      .expect(400);
  },
);
test("rejects nonobject JSON and malformed JSON", async () => {
  await request(app)
    .post(`${base}/reservations`)
    .auth(ownerToken, { type: "bearer" })
    .send([])
    .expect(400);
  await request(app)
    .post(`${base}/reservations`)
    .auth(ownerToken, { type: "bearer" })
    .set("Content-Type", "application/json")
    .send("{")
    .expect(400);
});
test("maps unknown resource and unavailable resource failures", async () => {
  await request(app)
    .post(`${base}/reservations`)
    .auth(ownerToken, { type: "bearer" })
    .send({ ...slot, resourceId: "missing" })
    .expect(400);
  await request(app)
    .post(`${base}/reservations`)
    .auth(ownerToken, { type: "bearer" })
    .send({ ...slot, resourceId: "res-104" })
    .expect(409);
});
test("concurrent HTTP booking attempts return one 201 and remaining 409", async () => {
  const responses = await Promise.all(
    Array.from({ length: 4 }, () =>
      request(app)
        .post(`${base}/reservations`)
        .auth(ownerToken, { type: "bearer" })
        .send(slot),
    ),
  );
  expect(responses.map((r) => r.status).sort()).toEqual([201, 409, 409, 409]);
  expect(await ReservationModel.countDocuments()).toBe(1);
});
test.each([
  ["", 4],
  ["type=ROOM", 2],
  ["type=EQUIPMENT", 1],
  ["type=LAB", 1],
  ["isAvailable=true", 3],
  ["isAvailable=false", 1],
  ["type=ROOM&isAvailable=false", 1],
  ["type=LAB&isAvailable=false", 0],
] as const)("resource filter %s", async (query, count) => {
  const response = await request(app)
    .get(`${base}/resources?${query}`)
    .expect(200);
  const records: unknown = response.body;
  expect(Array.isArray(records)).toBe(true);
  expect(records).toHaveLength(count);
  if (Array.isArray(records))
    for (const record of records) {
      expect(record).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          name: expect.any(String),
        }),
      );
      const params = new URLSearchParams(query);
      if (params.has("type"))
        expect(record).toHaveProperty("type", params.get("type"));
      if (params.has("isAvailable"))
        expect(record).toHaveProperty(
          "isAvailable",
          params.get("isAvailable") === "true",
        );
    }
});
test.each([
  "type=",
  "type=UNKNOWN",
  "type=ROOM&type=LAB",
  "isAvailable=",
  "isAvailable=1",
  "isAvailable=TRUE",
  "isAvailable=true&isAvailable=false",
])("rejects invalid filter %s", async (query) => {
  await request(app).get(`${base}/resources?${query}`).expect(400);
});
test("health endpoint", async () => {
  await request(app)
    .get(`${base}/health`)
    .expect(200)
    .expect(({ body }) => {
      expect(body.status).toBe("ok");
      expect(Number.isFinite(Date.parse(body.timestamp))).toBe(true);
    });
});

test("requires a valid, unexpired token and restricts every reservation action to the owner", async () => {
  const collection = `${base}/reservations`;
  const expired = await signTestToken(slot.userId, testSigningKey, 1);
  const invalidSignature = await signTestToken(slot.userId, new Uint8Array(32));
  await request(app).post(collection).send(slot).expect(401);
  for (const token of [expired, invalidSignature]) {
    await request(app)
      .post(collection)
      .auth(token, { type: "bearer" })
      .send(slot)
      .expect(401);
  }
  await request(app)
    .post(collection)
    .auth(otherToken, { type: "bearer" })
    .send(slot)
    .expect(403);
  await request(app)
    .get(`${collection}/user/${slot.userId}`)
    .auth(otherToken, { type: "bearer" })
    .expect(403);
  await request(app)
    .post(collection)
    .auth(ownerToken, { type: "bearer" })
    .send(slot)
    .expect(201);
  const record = await ReservationModel.findOne({
    userId: slot.userId,
  }).orFail();
  const url = `${collection}/${record.publicId}`;
  await request(app).get(url).auth(otherToken, { type: "bearer" }).expect(404);
  await request(app)
    .patch(`${url}/confirm`)
    .auth(otherToken, { type: "bearer" })
    .expect(404);
  await request(app)
    .patch(`${url}/cancel`)
    .auth(otherToken, { type: "bearer" })
    .expect(404);
  await request(app)
    .delete(url)
    .auth(otherToken, { type: "bearer" })
    .expect(404);
  await request(app)
    .get(url)
    .auth(ownerToken, { type: "bearer" })
    .expect(200)
    .expect(({ body }) => expect(body.status).toBe("CONFIRMED"));
});

test("rejects unsafe body keys and ambiguous reservation query parameters", async () => {
  const collection = `${base}/reservations`;
  for (const payload of [
    { ...slot, resourceId: { $eq: slot.resourceId } },
    { ...slot, "resource.id": slot.resourceId },
    JSON.parse('{"__proto__":{}}'),
  ]) {
    await request(app)
      .post(collection)
      .auth(ownerToken, { type: "bearer" })
      .send(payload)
      .expect(400);
  }
  await request(app)
    .get(`${collection}/user/${slot.userId}?userId=a&userId=b`)
    .auth(ownerToken, { type: "bearer" })
    .expect(400);
  expect(await ReservationModel.countDocuments()).toBe(0);
});

test("guest sessions isolate data, reject overlaps, and cannot access student bookings", async () => {
  const demo = `${base}/demo`;
  const guest = await request(app).post(`${demo}/session`).expect(201);
  const otherGuest = await request(app).post(`${demo}/session`).expect(201);
  const credentials = { type: "bearer" } as const;

  await request(app)
    .post(`${base}/reservations`)
    .auth(ownerToken, credentials)
    .send(slot)
    .expect(201);
  const booking = { ...slot, userId: guest.body.userId };
  const created = await request(app)
    .post(`${demo}/reservations`)
    .auth(guest.body.token, credentials)
    .send(booking)
    .expect(201);
  await request(app)
    .post(`${demo}/reservations`)
    .auth(guest.body.token, credentials)
    .send(booking)
    .expect(409);
  await request(app)
    .post(`${demo}/reservations`)
    .auth(otherGuest.body.token, credentials)
    .send({ ...booking, userId: otherGuest.body.userId })
    .expect(201);
  await request(app)
    .get(`${demo}/reservations/user/${booking.userId}`)
    .auth(guest.body.token, credentials)
    .expect(200, [created.body]);
  await request(app)
    .get(`${base}/reservations/user/${booking.userId}`)
    .auth(guest.body.token, credentials)
    .expect(401);
  await request(app)
    .get(`${demo}/reservations/user/${booking.userId}`)
    .auth(ownerToken, credentials)
    .expect(401);
  const item = `${demo}/reservations/${created.body.id}`;
  await request(app).delete(item).auth(otherGuest.body.token, credentials).expect(404);
  await request(app).delete(item).auth(guest.body.token, credentials).expect(204);
});
