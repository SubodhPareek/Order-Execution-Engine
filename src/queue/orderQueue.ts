import { Queue, Worker, Job } from "bullmq";
import Redis from "ioredis";
import { Order } from "../types/order.js";
import { updateOrder } from "../storage/orderStore.js";
import { routeOrder } from "../Dex/mockDexRouter.js";

// Create a mock Redis instance for testing (fallback if Redis is not available)
let redis: Redis | null = null;

// Try to connect to Redis, but don't fail if it's not available
try {
  redis = new Redis({
    host: "localhost",
    port: 6379,
    maxRetriesPerRequest: null,
    retryStrategy: () => null,
  });

  redis.on("error", (err) => {
    console.warn("[Queue] Redis connection error:", err.message);
  });

  redis.on("connect", () => {
    console.log("[Queue] Connected to Redis");
  });
} catch (error) {
  console.warn("[Queue] Could not initialize Redis connection, continuing without queue persistence");
}

// Create the order queue (with Redis if available, or in-memory fallback)
export const orderQueue = new Queue<Order>("orders", {
  connection: (redis || { host: "localhost", port: 6379 }) as any,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 2000,
    },
    removeOnComplete: true,
    removeOnFail: false,
  },
});

// Worker to process orders
export const orderWorker = new Worker<Order>(
  "orders",
  async (job: Job<Order>) => {
    const order = job.data;
    console.log(`[Queue] Processing order: ${order.orderId}`);

    try {
      // Step 1: Routing
      updateOrder(order.orderId, { status: "routing" });
      const quote = await routeOrder(order.tokenIn, order.tokenOut, order.amount);

      // Step 2: Building transaction
      updateOrder(order.orderId, { status: "building" });
      await simulateTransactionBuilding(order.orderId);

      // Step 3: Submitting transaction
      updateOrder(order.orderId, { status: "submitted" });
      await simulateTransactionExecution(order.orderId, quote.netOutput);

      // Step 4: Settlement (success)
      const txHash = `mock_tx_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      updateOrder(order.orderId, {
        status: "confirmed",
        txHash,
        executedPrice: quote.pricePerToken,
      });

      console.log(`[Queue] Order confirmed: ${order.orderId}`);
      return { success: true, txHash };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      updateOrder(order.orderId, {
        status: "failed",
        error: errorMessage,
      });
      console.error(`[Queue] Order failed: ${order.orderId}`, errorMessage);
      throw error;
    }
  },
  {
    connection: (redis || { host: "localhost", port: 6379 }) as any,
    concurrency: 10, // Max 10 concurrent orders
  }
);

// Simulate transaction building delay
async function simulateTransactionBuilding(orderId: string): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 500 + Math.random() * 500));
  console.log(`[Execution] Built transaction for ${orderId}`);
}

// Simulate transaction execution with random success/failure
async function simulateTransactionExecution(
  orderId: string,
  amount: number
): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 2000 + Math.random() * 1000));

  // 90% success rate
  const success = Math.random() < 0.9;

  if (!success) {
    throw new Error("Insufficient liquidity on DEX");
  }

  console.log(`[Execution] Executed transaction for ${orderId}, amount: ${amount}`);
}

// Event handlers
orderQueue.on("error", (err) => {
  console.error("[Queue] Error:", err);
});

orderWorker.on("failed", (job, err) => {
  if (job) {
    console.error(`[Queue] Job ${job.id} failed:`, err.message);
  } else {
    console.error(`[Queue] Job failed:`, err.message);
  }
});

orderWorker.on("completed", (job) => {
  console.log(`[Queue] Job ${job.id} completed`);
});

export async function closeQueue(): Promise<void> {
  try {
    await orderQueue.close();
    await orderWorker.close();
    if (redis) {
      await redis.disconnect();
    }
  } catch (error) {
    console.error("[Queue] Error closing queue:", error);
  }
}
