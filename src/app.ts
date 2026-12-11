import express, { type Express } from "express";
import { pathToFileURL } from "node:url";
import { createReservationRouter } from "./routes/reservation.routes.js";
import { createServer, type Server } from "node:http";
import { once } from "node:events";
import { describeStartupError } from "./config/startup-error.js";

import { reservationSigningKey } from "./middleware/auth.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { healthRouter } from "./routes/health.routes.js";

import { readEnvironment } from "./config/environment.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { resourceRouter } from "./routes/resource.routes.js";

export function createApp(
  key = reservationSigningKey(process.env.RESERVATION_JWT_SECRET),
): Express {
  const app = express();

  const clientOrigin = process.env.CLIENT_ORIGIN?.trim();
  if (clientOrigin) {
    app.use("/api/v1", (request, response, next) => {
      response.vary("Origin");
      if (request.get("Origin") !== clientOrigin) {
        next();
        return;
      }

      response.set("Access-Control-Allow-Origin", clientOrigin);
      if (
        request.method === "OPTIONS" &&
        request.get("Access-Control-Request-Method")
      ) {
        response.set("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE");
        response.set(
          "Access-Control-Allow-Headers",
          "Authorization, Content-Type",
        );
        response.sendStatus(204);
        return;
      }
      next();
    });
  }

  app.use(express.json());
  app.use("/api/v1/health", healthRouter);
  app.use("/api/v1/resources", resourceRouter);
  app.use("/api/v1/demo", createReservationRouter(key, true));
  app.use("/api/v1", createReservationRouter(key));
  app.use(errorHandler);

  return app;
}

export async function startServer(): Promise<Server> {
  const config = readEnvironment();
  const app = createApp();
  await connectDatabase(config.mongodbUri);
  const server = createServer(app);
  try {
    const listening = once(server, "listening");
    server.listen(config.port);
    await listening;
  } catch (error: unknown) {
    await disconnectDatabase();
    throw error;
  }
  console.log(`CampusHub API listening on port ${config.port}`);
  server.on("error", (error: Error) => {
    console.error(describeStartupError(error));
    server.close(() => {
      void disconnectDatabase().catch(() => {
        process.exitCode = 1;
      });
    });
    process.exitCode = 1;
  });
  const shutdown = (): void => {
    server.close(() => {
      void disconnectDatabase().catch(() => {
        process.exitCode = 1;
      });
    });
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
  return server;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  startServer().catch((error: unknown) => {
    console.error(`Startup failed: ${describeStartupError(error)}`);
    process.exitCode = 1;
  });
}
