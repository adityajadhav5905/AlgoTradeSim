/**
 * GLOBAL PERFORMANCE LEADERBOARD COMPONENT (LeaderboardPage.jsx)
 * 
 * For Beginners:
 * This page displays public strategy backtest results in a ranked leaderboard.
 * Strategies are ranked based on their profitability (Return %) and their risk profiles
 * (Sharpe Ratio). This gamified view helps students compete to write the best trading algorithm.
 * 
 * Concepts Covered:
 * 1. Responsive Tables (hidden columns):
 *    Using responsive CSS classes like `hidden md:table-cell` and `hidden lg:table-cell` allows us to
 *    hide columns (like stock list or backtest date ranges) on smaller mobile screens, keeping the table readable.
 */

import { useEffect, useState } from 'react';
import { Trophy, Medal } from 'lucide-react';
import { useUser } from '../context/UserContext';
import { getLeaderboard } from '../services/api';
import { formatPercent, getReturnColor } from '../utils/format';
import LoadingSpinner from '../components/LoadingSpinner';
import LoginRequiredOverlay from '../components/LoginRequiredOverlay';

const PREVIEW_ENTRIES = [
  { backtestId: 'p1', rank: 1, userName: 'Arjun', strategyName: '52 Week Breakout', returnPercent: 31.4, sharpeRatio: 1.85, drawdown: -8.2, stocks: ['RELIANCE', 'TCS'], startDate: '2022-01-01', endDate: '2025-05-31' },
  { backtestId: 'p2', rank: 2, userName: 'Priya', strategyName: 'Moving Average Crossover', returnPercent: 26.2, sharpeRatio: 1.62, drawdown: -9.5, stocks: ['INFY'], startDate: '2022-01-01', endDate: '2025-05-31' },
  { backtestId: 'p3', rank: 3, userName: 'Rohan', strategyName: 'RSI Reversal', returnPercent: 18.7, sharpeRatio: 1.41, drawdown: -11.3, stocks: ['HDFCBANK'], startDate: '2022-01-01', endDate: '2025-05-31' },
  { backtestId: 'p4', rank: 4, userName: 'Ananya', strategyName: 'Mean Reversion', returnPercent: 14.9, sharpeRatio: 1.24, drawdown: -12.8, stocks: ['ICICIBANK'], startDate: '2022-01-01', endDate: '2025-05-31' },
];

export default function LeaderboardPage() {
  const { isRecruiter } = useUser();
  const [entries, setEntries] = useState([]); // Holds active leaderboard rows array
  const [loading, setLoading] = useState(!isRecruiter);

  // Fetch entries from the server database on page mount (authenticated users only)
  useEffect(() => {
    if (isRecruiter) {
      setLoading(false);
      return;
    }

    getLeaderboard()
      .then(res => setEntries(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [isRecruiter]);

  if (loading) return <LoadingSpinner />;

  const displayEntries = isRecruiter ? PREVIEW_ENTRIES : entries;

  const content = (
    <div className="p-4 md:p-6 space-y-6 animate-fade-in">
      <div className="flex items-center gap-3">
        <Trophy className="w-7 h-7 text-accent" />
        <div>
          <h1 className="text-2xl font-bold text-theme-primary">Global Leaderboard</h1>
          <p className="text-muted text-sm">Ranked by Return % then Sharpe Ratio · Min 2-year backtest</p>
        </div>
      </div>

      {/* Render placeholder empty state card if no backtests have been saved yet */}
      {displayEntries.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <Medal className="w-12 h-12 text-muted mx-auto mb-4" />
          <p className="text-muted">No entries yet. Run a backtest to claim the top spot!</p>
        </div>
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-theme-secondary text-xs font-semibold uppercase bg-bg-secondary">
                  <th className="text-left p-4 w-16">Rank</th>
                  <th className="text-left p-4">Trader</th>
                  <th className="text-left p-4">Strategy</th>
                  <th className="text-right p-4">Return %</th>
                  <th className="text-right p-4">Sharpe</th>
                  <th className="text-right p-4">Max DD</th>
                  {/* These columns hide on mobile devices automatically */}
                  <th className="text-left p-4 hidden md:table-cell">Stocks</th>
                  <th className="text-left p-4 hidden lg:table-cell">Period</th>
                </tr>
              </thead>
              <tbody>
                {displayEntries.map(entry => (
                  <tr key={entry.backtestId}
                    className="border-b border-border/50 hover:bg-bg-hover transition-colors">
                    <td className={`p-4 font-mono font-bold ${entry.rank <= 3 ? 'text-accent' : 'text-theme-primary'}`}>
                      #{entry.rank}
                    </td>
                    <td className="p-4 font-semibold text-theme-primary">{entry.userName}</td>
                    <td className="p-4 font-medium text-theme-secondary">{entry.strategyName}</td>
                    <td className={`p-4 text-right font-mono font-semibold ${getReturnColor(entry.returnPercent)}`}>
                      {formatPercent(entry.returnPercent)}
                    </td>
                    <td className="p-4 text-right font-mono text-theme-primary">{entry.sharpeRatio?.toFixed(2)}</td>
                    <td className="p-4 text-right font-mono text-danger">{formatPercent(entry.drawdown)}</td>
                    {/* Responsive table cells */}
                    <td className="p-4 hidden md:table-cell text-xs font-medium text-theme-secondary">{entry.stocks?.join(', ')}</td>
                    <td className="p-4 hidden lg:table-cell text-xs text-theme-secondary font-mono">
                      {entry.startDate} → {entry.endDate}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );

  if (isRecruiter) {
    return (
      <LoginRequiredOverlay
        title="Sign Up / Log In Required"
        description="The Global Leaderboard ranks registered traders and their saved backtests. Please sign up or log in to view the leaderboard, or continue testing in the Strategy Editor."
      >
        {content}
      </LoginRequiredOverlay>
    );
  }

  return content;
}
