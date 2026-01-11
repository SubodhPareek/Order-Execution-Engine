import { WebSocket } from "@fastify/websocket";
import { getOrder } from "../storage/orderStore.js";
import { Order } from "../types/order.js";

// Map of orderId -> Set of connected WebSocket clients
const activeConnections = new Map<string, Set<WebSocket>>();

export function registerWebSocketClient(orderId: string, socket: WebSocket): void {
  if (!activeConnections.has(orderId)) {
    activeConnections.set(orderId, new Set());
  }
  activeConnections.get(orderId)!.add(socket);
  console.log(
    `[WebSocket Manager] Client registered for ${orderId}, total clients: ${activeConnections.get(orderId)!.size}`
  );
}

export function unregisterWebSocketClient(orderId: string, socket: WebSocket): void {
  const clients = activeConnections.get(orderId);
  if (clients) {
    clients.delete(socket);
    if (clients.size === 0) {
      activeConnections.delete(orderId);
    }
    console.log(
      `[WebSocket Manager] Client unregistered for ${orderId}, total clients: ${clients?.size || 0}`
    );
  }
}

export function broadcastOrderUpdate(order: Order): void {
  const clients = activeConnections.get(order.orderId);
  if (clients && clients.size > 0) {
    const message = JSON.stringify({
      orderId: order.orderId,
      status: order.status,
      tokenIn: order.tokenIn,
      tokenOut: order.tokenOut,
      amount: order.amount,
      txHash: order.txHash,
      executedPrice: order.executedPrice,
      error: order.error,
      timestamp: new Date().toISOString(),
    });

    clients.forEach((socket) => {
      try {
        socket.send(message);
      } catch (error) {
        console.error("[WebSocket Manager] Error sending message:", error);
      }
    });

    console.log(
      `[WebSocket Manager] Broadcast to ${clients.size} clients for ${order.orderId}: ${order.status}`
    );
  }
}

export function getActiveOrdersCount(): number {
  return activeConnections.size;
}

export function getClientsCount(orderId: string): number {
  return activeConnections.get(orderId)?.size || 0;
}
