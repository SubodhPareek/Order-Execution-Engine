import { OrderRequest } from "../types/order.js";

export function validateOrder(order: unknown): OrderRequest {
  if (!order || typeof order !== "object") {
    throw new Error("Order must be an object");
  }

  const obj = order as Record<string, unknown>;

  // Validate tokenIn
  if (typeof obj.tokenIn !== "string" || !obj.tokenIn.trim()) {
    throw new Error("tokenIn must be a non-empty string");
  }

  // Validate tokenOut
  if (typeof obj.tokenOut !== "string" || !obj.tokenOut.trim()) {
    throw new Error("tokenOut must be a non-empty string");
  }

  // Validate amount
  if (typeof obj.amount !== "number" || obj.amount <= 0) {
    throw new Error("amount must be a positive number");
  }

  // Ensure tokenIn and tokenOut are different
  if (obj.tokenIn === obj.tokenOut) {
    throw new Error("tokenIn and tokenOut must be different");
  }

  return {
    tokenIn: obj.tokenIn.trim().toUpperCase(),
    tokenOut: obj.tokenOut.trim().toUpperCase(),
    amount: obj.amount,
  };
}

export function generateOrderId(): string {
  return `order_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}
