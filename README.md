# Order Execution Engine

A high-performance, queue-driven order execution engine that performs DEX price discovery across Raydium and Meteora, with real-time WebSocket status streaming.

## 🏗️ Architecture

```
┌─────────────┐
│   Client    │
│ (Postman)   │
└──────┬──────┘
       │
       ├─→ POST /api/orders/execute
       └─→ WS /ws/orders/{orderId}
       
       ├─────────────────────────────────────┐
       ↓                                     ↓
  ┌─────────┐                          ┌──────────┐
  │ Fastify │──────────────────────→  │ In-Memory│
  │ Server  │                         │  Store   │
  └────┬────┘                         └──────────┘
       │
       ↓
  ┌──────────┐
  │ BullMQ   │  (Max 10 concurrent orders, 3 retries)
  │ Queue    │
  └────┬─────┘
       │
       ├──→ Routing (DEX Discovery)
       │    ├── Raydium Quote
       │    └── Meteora Quote
       │
       ├──→ Building (Transaction Preparation)
       │
       ├──→ Execution (Mock 2-3s delay)
       │
       └──→ Settlement (Success/Failure)
       
       ↓
  ┌─────────────┐
  │  WebSocket  │  (Real-time status updates)
  │  Broadcast  │
  └─────────────┘
```

## 📋 Phases Implemented

- ✅ **Phase 1**: Server foundation (Fastify + WebSocket)
- ✅ **Phase 2**: Order API with validation
- ✅ **Phase 3**: WebSocket lifecycle & status streaming
- ✅ **Phase 4**: BullMQ queue with concurrency limits
- ✅ **Phase 5**: DEX router (Raydium/Meteora mock)
- ✅ **Phase 6**: Execution engine with simulation
- ⏳ **Phase 7**: PostgreSQL + Redis persistence (optional)
- ✅ **Phase 8**: Postman collection for testing

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- npm
- Redis (for BullMQ queue)

### Installation

```bash
npm install
```

### Running the Server

```bash
npm run dev
```

Server will start on `http://localhost:3000`

## 📡 API Endpoints

### Health Check
```bash
GET /health
```

### Create Order
```bash
POST /api/orders/execute
Content-Type: application/json

{
  "tokenIn": "SOL",
  "tokenOut": "USDC",
  "amount": 1
}
```

**Response:**
```json
{
  "orderId": "order_1704883234567_abc123def",
  "status": "pending",
  "message": "Order created successfully and queued for processing",
  "wsUrl": "ws://localhost:3000/ws/orders/order_1704883234567_abc123def"
}
```

### Get All Orders
```bash
GET /api/orders
```

### Get Single Order
```bash
GET /api/orders/{orderId}
```

## 🔌 WebSocket Connection

Connect to: `ws://localhost:3000/ws/orders/{orderId}`

### Message Format

```json
{
  "orderId": "order_1704883234567_abc123def",
  "status": "routing",
  "tokenIn": "SOL",
  "tokenOut": "USDC",
  "amount": 1,
  "timestamp": "2025-01-11T12:34:56.789Z"
}
```

### Order Status Lifecycle

```
pending → routing → building → submitted → confirmed
                                        ↘
                                         failed
```

**Status Descriptions:**
- `pending`: Order created, waiting to be processed
- `routing`: Fetching quotes from Raydium and Meteora
- `building`: Building transaction with selected DEX
- `submitted`: Executing transaction on blockchain
- `confirmed`: Transaction successful (includes txHash and executedPrice)
- `failed`: Transaction failed (includes error reason)

## 🧪 Testing with Postman

1. Import `Order-Execution-Engine.postman_collection.json` into Postman
2. Run requests:
   - **Health Check**: Verify server is running
   - **Execute Order**: Create a new order
   - **Get Order Status**: Check order status
   - **WebSocket**: Connect to WebSocket endpoint to see live updates

### Example Curl Commands

```bash
# Health check
curl http://localhost:3000/health

# Create order
curl -X POST http://localhost:3000/api/orders/execute \
  -H "Content-Type: application/json" \
  -d '{"tokenIn":"SOL","tokenOut":"USDC","amount":1}'

# Get all orders
curl http://localhost:3000/api/orders

# Get specific order
curl http://localhost:3000/api/orders/order_1704883234567_abc123def
```

## 🔄 Order Processing Flow

1. **User submits order** via POST `/api/orders/execute`
2. **Validation**: Order data is validated
3. **Order created**: Saved in memory store with `pending` status
4. **Queue**: Added to BullMQ with concurrency limit of 10
5. **Routing**: Engine fetches quotes from Raydium and Meteora
6. **Selection**: Best price is selected (net output after fees)
7. **Building**: Transaction is simulated/prepared
8. **Execution**: Mock execution with 2-3s delay
9. **Settlement**: Order finalized with success/failure
10. **WebSocket**: Real-time status updates sent to client

## 📊 Key Features

✅ **Queue-based architecture** - Handles 100+ orders/minute safely
✅ **Max 10 concurrent orders** - Prevents overwhelming the system
✅ **3 retry attempts** - Automatic retry on transient failures
✅ **Real-time WebSocket** - Live status updates to clients
✅ **DEX routing** - Price discovery across multiple DEXs
✅ **Mock execution** - Deterministic testing without blockchain
✅ **Error handling** - Comprehensive error messages and logging
✅ **Clean separation of concerns** - Modular architecture

## 📁 Project Structure

```
src/
├── server.ts                    # Main Fastify server
├── types/order.ts              # Order interfaces
├── utils/orderValidation.ts    # Validation & ID generation
├── storage/orderStore.ts       # In-memory order storage
├── Dex/mockDexRouter.ts        # DEX quote simulation
├── queue/orderQueue.ts         # BullMQ queue worker
└── routes/orders.ts            # WebSocket management
```

## 🎯 Next Steps (Phase 7)

To persist orders and improve scalability:

1. **PostgreSQL**: Store order history
   - Migration: In-memory store → PostgreSQL
   - Query history, analytics, audit trail

2. **Redis**: Cache active orders
   - Fast lookup for recent orders
   - Session management
   - Rate limiting

Example database schema:

```sql
CREATE TABLE orders (
  id UUID PRIMARY KEY,
  order_id VARCHAR UNIQUE NOT NULL,
  token_in VARCHAR NOT NULL,
  token_out VARCHAR NOT NULL,
  amount DECIMAL NOT NULL,
  status VARCHAR NOT NULL,
  tx_hash VARCHAR,
  executed_price DECIMAL,
  error TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_status ON orders(status);
CREATE INDEX idx_created_at ON orders(created_at DESC);
```

## 🔍 Monitoring & Debugging

### Logs
All operations are logged with prefixes:
- `[Order API]` - API requests
- `[Queue]` - Queue operations
- `[DEX Router]` - Routing decisions
- `[Execution]` - Transaction execution
- `[WebSocket]` - WebSocket events
- `[WebSocket Manager]` - Connection management

### Performance Metrics

Health check endpoint includes:
```json
{
  "status": "ok",
  "timestamp": "2025-01-11T12:34:56.789Z",
  "activeOrders": 5
}
```

## ⚙️ Configuration

Environment variables:

```bash
PORT=3000              # Server port (default: 3000)
REDIS_HOST=localhost   # Redis host (for BullMQ)
REDIS_PORT=6379        # Redis port
```

## 📝 License

ISC

## 👨‍💼 Interview Ready Summary

> "It's a queue-driven order execution engine that performs DEX price discovery across Raydium and Meteora and streams the full order lifecycle to clients over WebSocket."

**Key talking points:**
- ✅ Real-time WebSocket status streaming
- ✅ Deterministic order lifecycle (pending → routing → building → submitted → confirmed/failed)
- ✅ BullMQ queue with 10 concurrent orders, 3 retries, exponential backoff
- ✅ Price discovery logic (compares net output after fees)
- ✅ Clean separation of concerns (router, executor, queue, storage)
- ✅ Scalable to more DEXs or order types
- ✅ Ready for limit orders, snipers, and advanced features
