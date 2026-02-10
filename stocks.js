// Vercel Serverless Function - Stock Price API
// This avoids CORS issues by fetching from backend

export default async function handler(req, res) {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const { ticker, tickers } = req.query;
  
  try {
    // Handle single ticker
    if (ticker) {
      const price = await fetchStockPrice(ticker);
      if (price) {
        return res.status(200).json({ 
          ticker, 
          price,
          timestamp: new Date().toISOString()
        });
      } else {
        return res.status(404).json({ error: `Price not found for ${ticker}` });
      }
    }
    
    // Handle multiple tickers
    if (tickers) {
      const tickerList = tickers.split(',');
      const results = {};
      
      for (const t of tickerList) {
        const price = await fetchStockPrice(t.trim());
        if (price) {
          results[t.trim()] = price;
        }
      }
      
      return res.status(200).json({
        prices: results,
        timestamp: new Date().toISOString()
      });
    }
    
    return res.status(400).json({ error: 'Missing ticker or tickers parameter' });
    
  } catch (error) {
    console.error('API Error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

async function fetchStockPrice(ticker) {
  try {
    // Try Yahoo Finance first
    const yahooUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?interval=1d&range=1d`;
    const response = await fetch(yahooUrl);
    const data = await response.json();
    
    if (data.chart && data.chart.result && data.chart.result[0]) {
      const price = data.chart.result[0].meta.regularMarketPrice;
      console.log(`Fetched ${ticker}: $${price}`);
      return price;
    }
    
    // Fallback to alternative APIs if Yahoo fails
    console.log(`Yahoo failed for ${ticker}, trying alternatives...`);
    
    // Try Finnhub (free tier)
    const finnhubKey = 'demo'; // Replace with actual key if needed
    const finnhubUrl = `https://finnhub.io/api/v1/quote?symbol=${ticker}&token=${finnhubKey}`;
    const finnhubResponse = await fetch(finnhubUrl);
    const finnhubData = await finnhubResponse.json();
    
    if (finnhubData.c && finnhubData.c > 0) {
      console.log(`Fetched ${ticker} from Finnhub: $${finnhubData.c}`);
      return finnhubData.c;
    }
    
  } catch (error) {
    console.error(`Error fetching ${ticker}:`, error);
  }
  
  return null;
}
