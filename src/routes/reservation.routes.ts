import { Router } from "express";
import { createReservationControllers } from "../controllers/reservation.controller.js";

import { authenticateReservation } from "../middleware/auth.js";
import { sanitizeReservation } from "../middleware/sanitize.js";

export function createReservationRouter(key: Uint8Array): Router {
  const router = Router();
  const controller = createReservationControllers();
  router.use(
    "/reservations",
    authenticateReservation(key),
    sanitizeReservation,
  );
  router.post("/reservations", controller.createReservation);
  router.get("/reservations/user/:userId", controller.listUserReservations);
  router.get("/reservations/:id", controller.getReservation);
  router.patch("/reservations/:id/cancel", controller.cancelReservation);
  router.patch("/reservations/:id/confirm", controller.confirmReservation);
  router.delete("/reservations/:id", controller.cancelReservation);
  return router;
}
export default createReservationRouter;
