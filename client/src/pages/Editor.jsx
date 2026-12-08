/**
 * STRATEGY EDITOR PAGE COMPONENT (Editor.jsx)
 * 
 * For Beginners:
 * This page is the primary workplace where developers code their algorithmic trading strategies.
 * It contains:
 * 1. A sidebar listing the user's saved strategies and pre-built code templates.
 * 2. An integrated Monaco Code Editor (the engine behind VS Code) customized for our C++ DSL.
 * 3. An AI companion widget to generate, explain, optimize, and fix strategy syntax.
 * 4. A setup sidebar to configure the backtest (stock tickers, starting capital, date bounds).
 * 
 * Concepts Covered:
 * 1. Router State Parameters:
 *    `useParams` extracts the active strategy ID from the URL path (e.g. `/editor/:strategyId`) to load code.
 * 2. State Debouncing:
 *    We want to check the user's code for syntax errors. However, calling our backend parser API on *every*
 *    single keystroke would lag the website and overload our server. Instead, we use a "debounce timer"
 *    that delays validation until the user stops typing for 500 milliseconds.
 * 3. Monaco Refs (useRef):
 *    We keep references to timers and Monaco library configurations using `useRef`. Changes to a ref
 *    persist across component updates but *do not* trigger component visual refreshes, preventing typing lag.
 * 4. Client-side File Downloads:
 *    Creating virtual file links (`Blob` structures and `URL.createObjectURL`) on the fly so users can
 *    download their code as a `.cpp` file directly from their browser.
 */

import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import {
  Play, Save, Trash2, CheckCircle, XCircle, ChevronDown, Download,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useUser } from '../context/UserContext';
import {
  getStrategies, createStrategy, updateStrategy, deleteStrategy,
  validateStrategy, runBacktest, getReference, getMarketSymbols,
} from '../services/api';
import { getDefaultDateRange, formatPercent } from '../utils/format';
import AIAssistant from '../components/AIAssistant';
import LoadingSpinner from '../components/LoadingSpinner';
import { registerStrategyCompletions } from '../utils/monacoSetup';
import { VARIABLE_DOCS, FUNCTION_DOCS } from '../utils/dslDocs';

// Default starting template in the editor code panel
const DEFAULT_CODE = `if(sma50 > sma200)
{
    buy_all();
}

if(sma50 < sma200)
{
    sell_all();
}`;

export default function StrategyEditor() {
  const { strategyId } = useParams(); // Extracts strategy ID from URL parameters
  const location = useLocation(); // Allows checking page routing transition parameters
  const navigate = useNavigate();
  const { isRecruiter, addRecruiterBacktest } = useUser();

  // Code editor states
  const [code, setCode] = useState(DEFAULT_CODE); // Raw code content string
  const [strategyName, setStrategyName] = useState('Untitled Strategy');
  const [currentId, setCurrentId] = useState(strategyId || null);
  const [strategies, setStrategies] = useState([]); // List of user's saved strategies
  
  // Validation status returned by the parser
  const [validation, setValidation] = useState({ valid: true, errors: [] });
  
  // Autocomplete variables/functions loaded from server reference endpoint
  const [reference, setReference] = useState({ variables: [], functions: [], examples: [] });
  const [symbols, setSymbols] = useState({ stocks: [], indexes: [] }); // Supported stocks lists

  // Backtest configurations
  const defaults = getDefaultDateRange();
  const [selectedStocks, setSelectedStocks] = useState(['RELIANCE']);
  const [startDate, setStartDate] = useState(defaults.startDate);
  const [endDate, setEndDate] = useState(defaults.endDate);
  const [capital, setCapital] = useState(100000);

  // Status flags
  const [running, setRunning] = useState(false); // True while backtest API evaluates
  const [saving, setSaving] = useState(false);
  const [lastResult, setLastResult] = useState(null);
  const [showExamples, setShowExamples] = useState(false);
  const [hoveredDoc, setHoveredDoc] = useState(null);
  
  // Timer reference to manage debounced validate queries
  const validateTimer = useRef(null);
  // Ref hook to store the Monaco editor object
  const monacoRef = useRef(null);
  
  const { theme } = useTheme();

  // 1. Initial Page Load (mount hook)
  useEffect(() => {
    async function init() {
      // Load available settings, functions, symbols, and (for authenticated users) saved strategies
      const [refRes, symRes, stratRes] = await Promise.all([
        getReference(),
        getMarketSymbols(),
        isRecruiter ? Promise.resolve({ data: [] }) : getStrategies(),
      ]);
      setReference(refRes.data);
      setSymbols(symRes.data);
      setStrategies(stratRes.data);

      // If a dashboard quick-start template was selected, find and load it
      if (location.state?.template) {
        const example = refRes.data.examples.find(e => e.name === location.state.template);
        if (example) { 
          setCode(example.code); 
          setStrategyName(example.name); 
        }
      }

      // If the route has a strategyId, load that specific strategy's code (authenticated users only)
      if (!isRecruiter && strategyId) {
        const strat = stratRes.data.find(s => s.strategyId === strategyId);
        if (strat) { 
          setCode(strat.code); 
          setStrategyName(strat.strategyName); 
          setCurrentId(strat.strategyId); 
        }
      }
    }
    init();
  }, [strategyId, location.state, isRecruiter]);

  // Synchronize Monaco autocomplete options whenever the API returns available indicator variables/functions
  useEffect(() => {
    if (monacoRef.current && reference.variables?.length > 0) {
      registerStrategyCompletions(monacoRef.current, reference.variables, reference.functions);
    }
  }, [reference]);

  // 2. Debounced Code Validation
  // Limits active parsing requests to once per pause in user input (500ms delay threshold)
  const debouncedValidate = useCallback((src) => {
    clearTimeout(validateTimer.current);
    validateTimer.current = setTimeout(async () => {
      try {
        const res = await validateStrategy(src);
        setValidation(res.data);
      } catch { 
        setValidation({ valid: false, errors: ['Validation service unavailable'] }); 
      }
    }, 500);
  }, []);

  // Fired whenever the user types/edits text inside the code editor window
  const handleCodeChange = (value) => {
    setCode(value || '');
    debouncedValidate(value || ''); // Run validation checks
  };

  useEffect(() => { 
    debouncedValidate(code); 
  }, []);

  // 3. Save Strategy Handler
  const handleSave = async () => {
    if (!validation.valid) return;
    setSaving(true);
    try {
      if (currentId) {
        // Update strategy code database entry
        await updateStrategy(currentId, { strategyName, code });
      } else {
        // Insert new strategy database entry
        const res = await createStrategy({
          strategyName, code,
        });
        setCurrentId(res.data.strategyId);
        // Replace routing history to add ID segment without reloading the page context
        navigate(`/editor/${res.data.strategyId}`, { replace: true });
      }
      // Re-fetch lists to update sidebar items
      const stratRes = await getStrategies();
      setStrategies(stratRes.data);
    } catch (err) {
      alert(err.response?.data?.error || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  // 4. Delete Strategy Handler
  const handleDelete = async () => {
    if (!currentId || !confirm('Delete this strategy?')) return;
    await deleteStrategy(currentId);
    setCurrentId(null);
    setCode(DEFAULT_CODE);
    setStrategyName('Untitled Strategy');
    navigate('/editor');
    const stratRes = await getStrategies();
    setStrategies(stratRes.data);
  };

  // 5. Download code file dynamically from the client browser session
  const handleDownloadStrategy = () => {
    // Replace special file chars with clean underscores
    const fileName = `${strategyName.replace(/[^a-zA-Z0-9_-]/g, '_') || 'strategy'}.cpp`;
    // Create a virtual file representation containing code bytes
    const blob = new Blob([code || ''], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob); // Creates virtual URL pointing to the file blob
    const link = document.createElement('a'); // Anchor tag
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click(); // Trigger click event
    document.body.removeChild(link); // Clean up node
    URL.revokeObjectURL(url); // Free memory allocations
  };

  // 6. Single-Stock Ticker Selector (only one stock per strategy backtest)
  const selectStock = (symbol) => {
    setSelectedStocks([symbol]);
  };

  // Show floating definition tooltip on variable/function badge hover
  const handleShowDocTooltip = (e, label, title, description) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setHoveredDoc({ label, title, description, rect });
  };
  const handleHideDocTooltip = () => setHoveredDoc(null);

  // 7. Run Backtest Event Handler
  const handleRunBacktest = async () => {
    if (!validation.valid) { alert('Fix strategy errors before running backtest'); return; }
    if (selectedStocks.length === 0) { alert('Select at least one stock'); return; }

    setRunning(true);
    try {
      // Call time-series simulation pipeline
      const res = await runBacktest({
        strategyId: isRecruiter ? null : currentId,
        strategyName,
        code,
        stocks: selectedStocks,
        startDate,
        endDate,
        initialCapital: capital,
      });
      setLastResult(res.data);
      if (isRecruiter) {
        addRecruiterBacktest(res.data);
        navigate(`/results/${res.data.backtestId}`, { state: { backtestData: res.data } });
      } else {
        // Route user to results report page once finished
        navigate(`/results/${res.data.backtestId}`);
      }
    } catch (err) {
      alert(err.response?.data?.error || 'Backtest failed');
    } finally {
      setRunning(false);
    }
  };

  // Loads a saved strategy when clicked in the sidebar
  const loadStrategy = (strat) => {
    setCode(strat.code);
    setStrategyName(strat.strategyName);
    setCurrentId(strat.strategyId);
    navigate(`/editor/${strat.strategyId}`);
  };

  // Loads an example template strategy code
  const loadExample = (example) => {
    setCode(example.code);
    setStrategyName(example.name);
    setShowExamples(false);
  };

  // Triggered when Monaco editor component is mounted to the browser DOM
  const handleEditorMount = (editor, monaco) => {
    monacoRef.current = monaco; // Save reference
    // Wire autocomplete suggestions
    registerStrategyCompletions(monaco, reference.variables, reference.functions);
  };

  return (
    <div className="flex flex-col h-full overflow-hidden animate-fade-in">
      
      <div className="flex flex-1 min-h-0 overflow-hidden flex-col lg:flex-row">
        
        {/* Left: Saved Strategies Sidebar */}
        <aside className="w-full lg:w-56 bg-bg-secondary border-b lg:border-b-0 lg:border-r border-border
                          p-3 min-h-0 overflow-y-auto shrink-0 max-h-32 lg:max-h-none lg:h-full">
          <p className="text-xs font-bold text-theme-secondary uppercase tracking-wider mb-2.5">Sample Strategies</p>
          <div className="space-y-1.5">
            {strategies.map(s => (
              <button
                key={s.strategyId}
                onClick={() => loadStrategy(s)}
                className={`w-full text-left p-2.5 rounded text-sm transition-all
                  ${currentId === s.strategyId
                    ? 'bg-accent/15 border border-accent/40 text-accent font-semibold'
                    : 'hover:bg-bg-hover text-theme-primary font-medium border border-transparent'}`}
              >
                <p className="font-semibold truncate">{s.strategyName}</p>
              </button>
            ))}
            {reference.examples?.map(ex => (
              <button
                key={ex.name}
                onClick={() => loadExample(ex)}
                className="w-full text-left p-2.5 rounded text-sm hover:bg-bg-hover text-theme-primary border border-transparent transition-colors"
              >
                <p className="font-semibold truncate">{ex.name}</p>
                <p className="text-xs text-theme-secondary truncate mt-0.5">{ex.description}</p>
              </button>
            ))}
          </div>
        </aside>

        {/* Center Panel: Code Editor + AI assistant chatbot */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          
          {/* Header Toolbar */}
          <div className="flex items-center gap-2 px-4 py-2 border-b border-border bg-bg-secondary shrink-0 flex-wrap">
            <input
              className="bg-transparent border-none text-sm font-medium text-theme-primary focus:outline-none flex-1 min-w-[120px]"
              value={strategyName}
              onChange={e => setStrategyName(e.target.value)}
            />
            <span className="text-xs font-semibold text-theme-secondary font-mono hidden sm:inline">
              strategy.cpp / {selectedStocks[0]}
            </span>
            <div className="flex items-center gap-1 ml-auto">
              {/* Green indicator if valid, red cross if invalid code syntax */}
              {validation.valid
                ? <CheckCircle className="w-4 h-4 text-success" />
                : <XCircle className="w-4 h-4 text-danger" />}
              {!isRecruiter && (
                <button onClick={handleSave} disabled={saving || !validation.valid}
                  className="btn-secondary flex items-center gap-1 text-xs py-1.5 px-2">
                  <Save className="w-3 h-3" /> Save
                </button>
              )}
              <button onClick={handleDownloadStrategy} className="btn-secondary flex items-center gap-1 text-xs py-1.5 px-2">
                <Download className="w-3 h-3" /> Download .cpp
              </button>
              {!isRecruiter && currentId && (
                <button onClick={handleDelete} className="btn-secondary flex items-center gap-1 text-xs py-1.5 px-2 text-danger">
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Monaco Editor Component wrapper (bounded by flex-1 min-h-0 so internal scrolling handles long code) */}
          <div className="flex-1 min-h-0 overflow-hidden">
            <Editor
              height="100%"
              defaultLanguage="cpp"
              theme={theme === 'dark' ? 'vs-dark' : 'vs-light'}
              value={code}
              onChange={handleCodeChange}
              onMount={handleEditorMount}
              options={{
                fontSize: 13,
                fontFamily: 'JetBrains Mono, Fira Code, monospace',
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                lineNumbers: 'on',
                renderLineHighlight: 'line',
                padding: { top: 12 },
                suggest: { showKeywords: true },
                automaticLayout: true,
              }}
            />
          </div>

          {/* Validation Parser Error Listings */}
          {!validation.valid && validation.errors?.length > 0 && (
            <div className="px-4 py-2 bg-danger/10 border-t border-danger/20 text-danger text-xs shrink-0 max-h-24 overflow-y-auto">
              {validation.errors.map((e, i) => <p key={i}>{e}</p>)}
            </div>
          )}

          {/* AI assistant component sidebar */}
          <div className="border-t border-border p-4 bg-bg-secondary shrink-0 max-h-[240px] overflow-y-auto">
            <AIAssistant
              code={code}
              onCodeGenerated={setCode}
              validationErrors={validation.errors}
            />
          </div>
        </div>

        {/* Right Panel: Backtesting Config & DSL references */}
        <aside className="w-full lg:w-80 bg-bg-secondary border-t lg:border-t-0 lg:border-l border-border
                          p-4 min-h-0 overflow-y-auto shrink-0 max-h-60 lg:max-h-none lg:h-full">
          <h3 className="text-sm font-bold uppercase tracking-wider text-theme-primary mb-4">Backtest Config</h3>

          <div className="space-y-4 mb-6">
            <div>
              <label className="block text-xs font-semibold text-theme-secondary uppercase tracking-wide mb-2">
                Symbol (single stock)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {symbols.stocks?.map(s => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => selectStock(s)}
                    className={`px-2.5 py-1 rounded text-xs font-mono font-semibold transition-all
                      ${selectedStocks[0] === s
                        ? 'bg-accent/15 text-accent border border-accent shadow-sm'
                        : 'bg-bg-primary text-theme-primary border border-border hover:border-accent/50'}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-theme-secondary uppercase tracking-wide mb-1">Start</label>
                <input type="date" className="input-field text-sm font-medium" value={startDate}
                  onChange={e => setStartDate(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-theme-secondary uppercase tracking-wide mb-1">End</label>
                <input type="date" className="input-field text-sm font-medium" value={endDate}
                  onChange={e => setEndDate(e.target.value)} />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-theme-secondary uppercase tracking-wide mb-1">Capital (₹)</label>
              <input type="number" className="input-field text-sm font-medium" value={capital}
                onChange={e => setCapital(Number(e.target.value))} min={1000} />
            </div>

            <button
              onClick={handleRunBacktest}
              disabled={running || !validation.valid}
              className="btn-primary w-full flex items-center justify-center gap-2 py-2.5 text-sm"
            >
              {running ? 'Running...' : <><Play className="w-4 h-4" /> Run Backtest</>}
            </button>
          </div>

          {/* Quick list of indicator variables */}
          <div className="mb-5 pt-4 border-t border-border">
            <button onClick={() => setShowExamples(!showExamples)}
              className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-theme-primary hover:text-accent mb-2.5">
              <ChevronDown className={`w-4 h-4 transition-transform ${showExamples ? 'rotate-180' : ''}`} />
              Available Variables
            </button>
            {showExamples && (
              <div className="flex flex-wrap gap-1.5">
                {reference.variables?.map(v => {
                  const doc = VARIABLE_DOCS[v];
                  return (
                    <span
                      key={v}
                      tabIndex={0}
                      onMouseEnter={e => handleShowDocTooltip(e, v, doc?.category || 'Variable', doc?.description || 'Strategy variable')}
                      onMouseLeave={handleHideDocTooltip}
                      onFocus={e => handleShowDocTooltip(e, v, doc?.category || 'Variable', doc?.description || 'Strategy variable')}
                      onBlur={handleHideDocTooltip}
                      className="px-2 py-1 bg-bg-primary border border-border hover:border-accent rounded text-xs font-mono font-semibold text-accent cursor-help transition-colors"
                    >
                      {v}
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quick list of trading actions functions */}
          <div className="pt-4 border-t border-border">
            <p className="text-xs font-bold uppercase tracking-wider text-theme-primary mb-2.5">Functions</p>
            <div className="flex flex-wrap gap-1.5">
              {reference.functions?.map(f => {
                const doc = FUNCTION_DOCS[f];
                return (
                  <span
                    key={f}
                    tabIndex={0}
                    onMouseEnter={e => handleShowDocTooltip(e, doc?.signature || `${f}()`, 'Function', doc?.description || 'Trading function')}
                    onMouseLeave={handleHideDocTooltip}
                    onFocus={e => handleShowDocTooltip(e, doc?.signature || `${f}()`, 'Function', doc?.description || 'Trading function')}
                    onBlur={handleHideDocTooltip}
                    className="px-2 py-1 bg-bg-primary border border-border hover:border-accent rounded text-xs font-mono font-semibold text-theme-primary cursor-help transition-colors"
                  >
                    {f}()
                  </span>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {/* Floating hover definition tooltip for sidebar variable/function chips */}
      {hoveredDoc && (
        <div
          className="fixed z-50 pointer-events-none glass-card border border-accent/40 shadow-xl px-3 py-2.5 max-w-xs"
          style={
            hoveredDoc.rect.left > 280
              ? {
                  top: Math.min(window.innerHeight - 110, Math.max(8, hoveredDoc.rect.top - 8)),
                  right: Math.max(12, window.innerWidth - hoveredDoc.rect.left + 10),
                }
              : {
                  top: Math.max(8, hoveredDoc.rect.top - 96),
                  left: Math.max(12, Math.min(hoveredDoc.rect.left, window.innerWidth - 280)),
                }
          }
        >
          <p className="text-xs font-bold uppercase tracking-wider text-accent">{hoveredDoc.title}</p>
          <p className="text-xs font-mono font-semibold text-theme-primary mt-0.5">{hoveredDoc.label}</p>
          <p className="text-xs text-theme-secondary mt-1 leading-snug">{hoveredDoc.description}</p>
        </div>
      )}
    </div>
  );
}
