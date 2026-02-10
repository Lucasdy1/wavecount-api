// Vercel Serverless Function - Stock Price API
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  
  if (req.method === 'OPTIONS') return res.status(200).end();

  const { ticker, tickers, history, from } = req.query;

  try {
    // Historical data for a single ticker since a start date
    if (history && ticker) {
      const data = await fetchHistoricalPrices(ticker, from);
      return res.status(200).json(data);
    }

    // Single ticker current price
    if (ticker) {
      const price = await fetchStockPrice(ticker);
      if (price) return res.status(200).json({ ticker, price, timestamp: new Date().toISOString() });
      return res.status(404).json({ error: `Price not found for ${ticker}` });
    }

    // Multiple tickers current prices
    if (tickers) {
      const tickerList = tickers.split(',');
      const results = {};
      for (const t of tickerList) {
        const price = await fetchStockPrice(t.trim());
        if (price) results[t.trim()] = price;
      }
      return res.status(200).json({ prices: results, timestamp: new Date().toISOString() });
    }

    return res.status(400).json({ error: 'Missing parameters' });

  } catch (error) {
    console.error('API Error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

// Fetch current price
async function fetchStockPrice(ticker) {
  try {
    const response = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?interval=1d&range=1d`);
    const data = await response.json();
    if (data.chart?.result?.[0]?.meta?.regularMarketPrice) {
      return data.chart.result[0].meta.regularMarketPrice;
    }
  } catch (e) { console.error(e); }
  return null;
}

// Fetch historical daily prices from a start date until today
async function fetchHistoricalPrices(ticker, fromDate) {
  try {
    const startTs = fromDate ? Math.floor(new Date(fromDate).getTime() / 1000) : Math.floor(Date.now() / 1000) - 86400 * 365;
    const endTs = Math.floor(Date.now() / 1000);

    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?interval=1d&period1=${startTs}&period2=${endTs}`;
    const response = await fetch(url);
    const data = await response.json();

    if (!data.chart?.result?.[0]) return { ticker, history: [] };

    const result = data.chart.result[0];
    const timestamps = result.timestamp || [];
    const closes = result.indicators?.quote?.[0]?.close || [];

    const history = timestamps.map((ts, i) => ({
      date: new Date(ts * 1000).toISOString().split('T')[0],
      price: closes[i] ? parseFloat(closes[i].toFixed(2)) : null
    })).filter(d => d.price !== null);

    return { ticker, history };
  } catch (e) {
    console.error('History error:', e);
    return { ticker, history: [] };
  }
}
