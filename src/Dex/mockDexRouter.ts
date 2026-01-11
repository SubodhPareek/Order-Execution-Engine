export interface DexQuote {
  dex: "raydium" | "meteora";
  inputAmount: number;
  outputAmount: number;
  pricePerToken: number;
  fee: number;
  netOutput: number;
}

// Mock Raydium quote
export async function getRaydiumQuote(
  tokenIn: string,
  tokenOut: string,
  amount: number
): Promise<DexQuote> {
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, Math.random() * 200 + 100));

  // Mock pricing with some randomness
  const basePrice = 100;
  const variance = (Math.random() - 0.5) * 10;
  const price = basePrice + variance;
  const outputAmount = amount * price;
  const fee = outputAmount * 0.003; // 0.3% fee

  return {
    dex: "raydium",
    inputAmount: amount,
    outputAmount,
    pricePerToken: price,
    fee,
    netOutput: outputAmount - fee,
  };
}

// Mock Meteora quote
export async function getMeteoraQuote(
  tokenIn: string,
  tokenOut: string,
  amount: number
): Promise<DexQuote> {
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, Math.random() * 200 + 100));

  // Mock pricing with some randomness (slightly different from Raydium)
  const basePrice = 100;
  const variance = (Math.random() - 0.5) * 10;
  const price = basePrice + variance;
  const outputAmount = amount * price;
  const fee = outputAmount * 0.0025; // 0.25% fee (cheaper)

  return {
    dex: "meteora",
    inputAmount: amount,
    outputAmount,
    pricePerToken: price,
    fee,
    netOutput: outputAmount - fee,
  };
}

// Route order to best DEX
export async function routeOrder(
  tokenIn: string,
  tokenOut: string,
  amount: number
): Promise<DexQuote> {
  console.log(`[DEX Router] Routing order: ${amount} ${tokenIn} -> ${tokenOut}`);

  const [raydiumQuote, meteoraQuote] = await Promise.all([
    getRaydiumQuote(tokenIn, tokenOut, amount),
    getMeteoraQuote(tokenIn, tokenOut, amount),
  ]);

  console.log(`[DEX Router] Raydium: ${raydiumQuote.netOutput.toFixed(2)}`);
  console.log(`[DEX Router] Meteora: ${meteoraQuote.netOutput.toFixed(2)}`);

  const bestQuote =
    raydiumQuote.netOutput > meteoraQuote.netOutput ? raydiumQuote : meteoraQuote;
  console.log(
    `[DEX Router] Selected: ${bestQuote.dex.toUpperCase()} with output ${bestQuote.netOutput.toFixed(2)}`
  );

  return bestQuote;
}
