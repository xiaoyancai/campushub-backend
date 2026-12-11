import { Router } from "express";
import { createReservationControllers } from "../controllers/reservation.controller.js";

import { demoAudience } from "../contracts/reservation-auth.contract.js";
import { createDemoSessionController } from "../controllers/demo-session.controller.js";
import { createReservationService } from "../services/reservation.service.js";
import { authenticateReservation } from "../middleware/auth.js";
import { sanitizeReservation } from "../middleware/sanitize.js";

export function createReservationRouter(key: Uint8Array, demo = false): Router {
  const router = Router();
  const controller = createReservationControllers(createReservationService(demo));
  if (demo) router.post("/session", createDemoSessionController(key));
  router.use(
    "/reservations",
    authenticateReservation(key, demo ? demoAudience : undefined),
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
