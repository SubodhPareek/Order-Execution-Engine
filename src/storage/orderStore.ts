import { Order } from "../types/order.js";

// In-memory store for orders (Phase 7 will move this to PostgreSQL + Redis)
const orders = new Map<string, Order>();

export function saveOrder(order: Order): void {
  orders.set(order.orderId, order);
}

export function getOrder(orderId: string): Order | undefined {
  return orders.get(orderId);
}

export function updateOrder(orderId: string, updates: Partial<Order>): void {
  const order = orders.get(orderId);
  if (order) {
    orders.set(orderId, { ...order, ...updates });
  }
}

export function getAllOrders(): Order[] {
  return Array.from(orders.values());
}

export function clearOrders(): void {
  orders.clear();
}
