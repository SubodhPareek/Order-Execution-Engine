export interface OrderRequest {
  tokenIn: string;
  tokenOut: string;
  amount: number;
}

export interface Order extends OrderRequest {
  orderId: string;
  createdAt: Date;
  status: "pending" | "routing" | "building" | "submitted" | "confirmed" | "failed";
  txHash?: string;
  executedPrice?: number;
  error?: string;
}

export interface OrderResponse {
  orderId: string;
  status: string;
  message: string;
}
