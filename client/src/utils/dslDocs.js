/**
 * SHARED DSL VARIABLE & FUNCTION DOCUMENTATION (dslDocs.js)
 *
 * Single source of truth for variable and function definitions used across:
 * - ReferencePage.jsx (Strategy Reference manual)
 * - Editor.jsx (Hover definitions on Available Variables & Functions chips)
 * - monacoSetup.js (In-editor Monaco hover tooltips & autocomplete details)
 */

export const VARIABLE_DOCS = {
  // Price data
  open: { category: 'Price Data', description: 'Opening price of the current day' },
  high: { category: 'Price Data', description: 'Highest price during the current day' },
  low: { category: 'Price Data', description: 'Lowest price during the current day' },
  close: { category: 'Price Data', description: 'Closing price of the current day' },
  volume: { category: 'Price Data', description: 'Trading volume for the current day' },

  // Simple Moving Averages
  sma20: { category: 'Moving Averages', description: 'Simple Moving Average over 20 days' },
  sma50: { category: 'Moving Averages', description: 'Simple Moving Average over 50 days' },
  sma100: { category: 'Moving Averages', description: 'Simple Moving Average over 100 days' },
  sma200: { category: 'Moving Averages', description: 'Simple Moving Average over 200 days' },

  // Exponential Moving Averages
  ema20: { category: 'Moving Averages', description: 'Exponential Moving Average over 20 days' },
  ema50: { category: 'Moving Averages', description: 'Exponential Moving Average over 50 days' },
  ema100: { category: 'Moving Averages', description: 'Exponential Moving Average over 100 days' },

  // Technical Indicators
  rsi: { category: 'Indicators', description: 'Relative Strength Index (0-100). Values < 30 suggest oversold, > 70 suggest overbought' },
  macd: { category: 'Indicators', description: 'MACD value (difference between 12-day and 26-day EMA). Positive = bullish, Negative = bearish' },
  atr: { category: 'Indicators', description: 'Average True Range - measures market volatility' },

  // 52-week ranges
  high_52w: { category: '52-Week Range', description: 'Highest price in the last 52 weeks' },
  low_52w: { category: '52-Week Range', description: 'Lowest price in the last 52 weeks' },

  // Monthly ranges
  high_1m: { category: 'Monthly Range', description: 'Highest price in the last 1 month' },
  low_1m: { category: 'Monthly Range', description: 'Lowest price in the last 1 month' },

  // Weekly ranges
  high_1w: { category: 'Weekly Range', description: 'Highest price in the last 1 week' },
  low_1w: { category: 'Weekly Range', description: 'Lowest price in the last 1 week' },

  // Portfolio state variables
  cash: { category: 'Portfolio', description: 'Current available cash in your portfolio' },
  portfolio_value: { category: 'Portfolio', description: 'Total portfolio value (cash + positions)' },
};

export const FUNCTION_DOCS = {
  buy: {
    signature: 'buy(qty)',
    description: 'buy(qty) - Buy the specified quantity of shares at market price (executes at next day open)',
  },
  sell: {
    signature: 'sell(qty)',
    description: 'sell(qty) - Sell the specified quantity of shares at market price (executes at next day open)',
  },
  buy_all: {
    signature: 'buy_all()',
    description: 'buy_all() - Invest all available cash to buy as many shares as possible at next day open',
  },
  sell_all: {
    signature: 'sell_all()',
    description: 'sell_all() - Sell all holdings of the current stock at next day open',
  },
  shares_owned: {
    signature: 'shares_owned()',
    description: 'shares_owned() - Returns the number of shares you currently own',
  },
  current_cash: {
    signature: 'current_cash()',
    description: 'current_cash() - Returns your available cash balance',
  },
  portfolio_value: {
    signature: 'portfolio_value()',
    description: 'portfolio_value() - Returns total portfolio value (cash + positions)',
  },
};
