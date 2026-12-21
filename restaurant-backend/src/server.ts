import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { formatMongoConnectionError } from "./config/mongoDiagnostics.ts";
import { setServers } from "node:dns";
import { createServer } from "node:http";
import { Server as SocketServer } from "socket.io";
import { getStaffSocketTenant, staffSocketRoom } from "./lib/staffSocketToken.ts";

// Resolve .env beside the backend package, even when the command is launched elsewhere.
dotenv.config({
  path: fileURLToPath(new URL("../.env", import.meta.url)),
  quiet: true,
});

const dnsServers = process.env.MONGODB_DNS_SERVERS?.split(",")
  .map((server) => server.trim())
  .filter(Boolean);
if (dnsServers && dnsServers.length > 0) {
  setServers(dnsServers);
}
// Import modules that read environment configuration only after dotenv has run.
const [{ default: app }, { connectToDatabase }] = await Promise.all([
  import("./app.ts"),
  import("./config/database.ts"),
]);

const port = Number(process.env.PORT ?? 4000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

try {
  await connectToDatabase();
  const httpServer = createServer(app);
  const allowedOrigins = (process.env.FRONTEND_URL ?? "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const io = new SocketServer(httpServer, {
    cors: { origin: allowedOrigins, methods: ["GET", "POST"] },
  });
  io.use((socket, next) => {
    const tenantSlug = getStaffSocketTenant(socket.handshake.auth?.token, process.env.STAFF_API_KEY);
    if (!tenantSlug) {
      next(new Error("Unauthorized staff socket"));
      return;
    }
    socket.data.restaurantSlug = tenantSlug;
    next();
  });
  io.on("connection", (socket) => {
    socket.join(staffSocketRoom(socket.data.restaurantSlug as string));
  });
  app.set("staffSocket", io);

  httpServer.listen(port, () => {
    console.info(`Restaurant API listening on port ${port}`);
  });
} catch (error) {
  const details = formatMongoConnectionError(error);
  console.error(
    `Unable to connect to MongoDB (${details.category}). ${details.message}`,
  );
  if (details.code) console.error(`MongoDB error code: ${details.code}`);
  process.exitCode = 1;
}
