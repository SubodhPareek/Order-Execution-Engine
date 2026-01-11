import Fastify from "fastify";
import fastifyWebsocket from "@fastify/websocket";
import { validateOrder, generateOrderId } from "./utils/orderValidation.js";
import { saveOrder, getOrder, getAllOrders } from "./storage/orderStore.js";
import { orderQueue } from "./queue/orderQueue.js";
import {
  registerWebSocketClient,
  unregisterWebSocketClient,
  broadcastOrderUpdate,
  getActiveOrdersCount,
  getClientsCount,
} from "./routes/orders.js";

const PORT = process.env.PORT || 3000;

// Initialize Fastify server
const app = Fastify({
  logger: true,
});

// Register WebSocket plugin
await app.register(fastifyWebsocket);

// Health check route
app.get("/health", async (request, reply) => {
  return {
    status: "ok",
    timestamp: new Date().toISOString(),
    activeOrders: getActiveOrdersCount(),
  };
});

// Get all orders endpoint
app.get("/api/orders", async (request, reply) => {
  return getAllOrders();
});

// Get single order endpoint
app.get<{ Params: { orderId: string } }>("/api/orders/:orderId", async (request, reply) => {
  const order = getOrder(request.params.orderId);
  if (!order) {
    reply.code(404);
    return { error: "Order not found" };
  }
  return order;
});

// Phase 2: Order execution endpoint
app.post<{ Body: unknown }>("/api/orders/execute", async (request, reply) => {
  try {
    // Validate order input
    const orderData = validateOrder(request.body);

    // Generate order ID
    const orderId = generateOrderId();

    // Create order object
    const order = {
      orderId,
      tokenIn: orderData.tokenIn,
      tokenOut: orderData.tokenOut,
      amount: orderData.amount,
      createdAt: new Date(),
      status: "pending" as const,
    };

    // Save order to store
    saveOrder(order);

    // Add order to queue for processing
    await orderQueue.add("process" as any, order, {
      jobId: orderId,
    });

    // Log order creation
    console.log(`[Order API] New order created:`, order);

    // Return order ID and WebSocket connection info
    return {
      orderId,
      status: "pending",
      message: "Order created successfully and queued for processing",
      wsUrl: `ws://localhost:${PORT}/ws/orders/${orderId}`,
    };
  } catch (error) {
    reply.code(400);
    return {
      error: error instanceof Error ? error.message : "Invalid order",
    };
  }
});

// WebSocket endpoint for order status streaming
app.get<{ Params: { orderId: string } }>(
  "/ws/orders/:orderId",
  { websocket: true },
  async (connection, req) => {
    const { orderId } = req.params;
    const socket = connection.socket;

    console.log(`[WebSocket] Client connected for order: ${orderId}`);

    // Register client
    registerWebSocketClient(orderId, socket);

    // Send initial connection message
    socket.send(
      JSON.stringify({
        orderId,
        status: "connected",
        message: "WebSocket connection established",
        timestamp: new Date().toISOString(),
      })
    );

    // Send current order state if it exists
    const order = getOrder(orderId);
    if (order) {
      broadcastOrderUpdate(order);
    }

    // Handle incoming messages (ping/pong for keepalive)
    socket.on("message", (message: any) => {
      try {
        const data = JSON.parse(message.toString());
        if (data.type === "ping") {
          socket.send(JSON.stringify({ type: "pong", timestamp: new Date().toISOString() }));
        }
      } catch (error) {
        console.log(`[WebSocket] Received message from ${orderId}:`, message.toString());
      }
    });

    // Handle disconnection
    socket.on("close", () => {
      console.log(`[WebSocket] Client disconnected for order: ${orderId}`);
      unregisterWebSocketClient(orderId, socket);
    });

    // Handle errors
    socket.on("error", (error: any) => {
      console.error(`[WebSocket] Error for order ${orderId}:`, error);
      unregisterWebSocketClient(orderId, socket);
    });
  }
);

// Start server
const start = async () => {
  try {
    await app.listen({ port: PORT as number, host: "0.0.0.0" });
    console.log(`✅ Server running on http://localhost:${PORT}`);
    console.log(`📊 Health check: GET http://localhost:${PORT}/health`);
    console.log(`🔌 WebSocket: ws://localhost:${PORT}/ws/orders/{orderId}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
