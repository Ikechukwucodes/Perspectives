import dns from "node:dns";
import { createServer } from "node:http";

dns.setServers(["8.8.8.8", "8.8.4.4"]);

import { createApp } from "./app.js";
import { connectDatabase } from "./config/database.js";
import { env } from "./config/env.js";
import { MongoAuthStore } from "./auth/store.js";
import {
  createMessagingGateway,
  MongoMessagingRepository,
} from "./routes/messaging.js";
import { setNotificationRealtimePublisher } from "./services/notifications.js";

await connectDatabase();
const authStore = new MongoAuthStore();
await authStore.initialize();
const messagingRepository = new MongoMessagingRepository();
const app = createApp({ authStore, messagingRepository });
const server = createServer(app);
const { io } = createMessagingGateway(server, authStore, messagingRepository);
setNotificationRealtimePublisher((userId, notification) => {
  io.to(`user:${userId}`).emit("notification_received", notification);
});
server.listen(env.API_PORT, () => {
  console.log(`PERSPECTIVES API listening on port ${env.API_PORT}`);
});
