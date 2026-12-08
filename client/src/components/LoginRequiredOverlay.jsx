/**
 * LOGIN REQUIRED BLUR & CARD OVERLAY (LoginRequiredOverlay.jsx)
 *
 * Wraps restricted pages (Dashboard, Leaderboard) when accessed in recruiter preview mode:
 * blurs the underlying preview layout and displays a centered card denoting that signup/login
 * is required, with actions to sign in or return to the Strategy Editor.
 */

import { useNavigate } from 'react-router-dom';
import { Lock, LogIn, Code2 } from 'lucide-react';
import { useUser } from '../context/UserContext';

export default function LoginRequiredOverlay({ title, description, children }) {
  const { logout } = useUser();
  const navigate = useNavigate();

  const handleGoToLogin = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="relative h-full min-h-[calc(100vh-3rem)] overflow-hidden">
      {/* Blurred, non-interactive preview content underneath */}
      <div className="blur-md pointer-events-none select-none opacity-55" aria-hidden="true">
        {children}
      </div>

      {/* Centered card prompting signup/login */}
      <div
        className="absolute inset-0 z-20 flex items-center justify-center p-4"
        style={{ background: 'var(--overlay)' }}
      >
        <div className="glass-card max-w-md w-full p-8 text-center space-y-5 shadow-2xl animate-slide-up">
          <div className="w-12 h-12 rounded-full bg-accent/15 border border-accent/30 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6 text-accent" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-theme-primary">{title}</h2>
            <p className="text-sm font-medium text-theme-secondary leading-relaxed">{description}</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <button
              type="button"
              onClick={handleGoToLogin}
              className="btn-primary flex-1 flex items-center justify-center gap-2 py-2.5 text-sm"
            >
              <LogIn className="w-4 h-4" />
              Sign Up / Log In
            </button>
            <button
              type="button"
              onClick={() => navigate('/editor')}
              className="btn-secondary flex-1 flex items-center justify-center gap-2 py-2.5 text-sm"
            >
              <Code2 className="w-4 h-4" />
              Strategy Editor
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
