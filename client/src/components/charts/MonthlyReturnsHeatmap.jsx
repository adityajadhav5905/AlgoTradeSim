/**
 * MONTHLY PERFORMANCE HEATMAP COMPONENT (MonthlyReturnsHeatmap.jsx)
 * 
 * For Beginners:
 * This component displays monthly returns in a color-coded grid (heatmap).
 * Visualizing monthly return values using background colors makes it easy to spot periods
 * of high performance (bright green) and periods of high drawdown/losses (bright red).
 * 
 * Concepts Explained:
 * 1. Heatmap Coloring Logic:
 *    A helper function `getColor(ret)` maps ranges of percentage returns to specific Tailwind CSS opacity colors:
 *    - Return > +5%: Dark Green (very high return)
 *    - Return 0% to +5%: Light Green (moderate return)
 *    - Return -5% to 0%: Light Red (moderate loss)
 *    - Return < -5%: Dark Red (severe loss)
 * 2. Grid Layouts:
 *    Uses CSS Grid classes like `grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-12` to dynamically scale the layout,
 *    accommodating smaller browser viewports by wrapping cells on mobile.
 */

const formatMonthLabel = (monthStr) => {
  if (!monthStr || !monthStr.includes('-')) return monthStr;
  const [year, month] = monthStr.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthIdx = parseInt(month, 10) - 1;
  const monthName = months[monthIdx] || month;
  const shortYear = year.slice(-2);
  return `${monthName}-${shortYear}`;
};

export default function MonthlyReturnsHeatmap({ data }) {
  // Guard check: Render text if there are no backtested dates
  if (!data?.length) return <p className="text-muted text-sm p-4">No monthly data available</p>;

  // Return the background and text color classes depending on performance range thresholds
  const getCellClasses = (ret) => {
    if (ret > 5) return { bg: 'bg-success/80', text: 'text-white dark:text-slate-900', label: 'text-white/70 dark:text-slate-900/70' };
    if (ret > 0) return { bg: 'bg-success/20', text: 'text-success dark:text-success', label: 'text-success/70 dark:text-success/70' };
    if (ret > -5) return { bg: 'bg-danger/20', text: 'text-danger dark:text-danger', label: 'text-danger/70 dark:text-danger/70' };
    return { bg: 'bg-danger/80', text: 'text-white dark:text-slate-900', label: 'text-white/70 dark:text-slate-900/70' };
  };

  return (
    <div className="p-4 overflow-x-auto">
      {/* 
        Grid Container:
        - Sets cell sizing and auto-wrapping breakpoints.
        - `min-w-[500px]` prevents grid cells from squishing too small.
      */}
      <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-12 gap-2 min-w-[500px]">
        {data.map(({ month, return: ret }) => {
          const { bg, text, label } = getCellClasses(ret);
          return (
            <div
              key={month}
              className={`rounded-lg p-3 text-center transition-all hover:scale-105 duration-200 shadow-sm ${bg}`}
              title={`${month}: ${ret.toFixed(2)}%`} // Hover tooltip showing full date and percentage return
            >
              {/* Show month abbreviation and year, e.g. 'Jan-22' */}
              <p className={`text-xs font-semibold mb-1 uppercase tracking-wider ${label}`}>
                {formatMonthLabel(month)}
              </p>
              <p className={`text-sm font-mono font-bold ${text}`}>
                {ret >= 0 ? '+' : ''}{ret.toFixed(1)}%
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
