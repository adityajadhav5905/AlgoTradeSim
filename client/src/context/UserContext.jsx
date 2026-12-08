/**
 * USER GLOBAL STATE CONTEXT PROVIDER
 * 
 * For Beginners:
 * What is a Context in React?
 * In React, data is typically passed top-down (parent to child) via "props".
 * However, this is cumbersome for global data (like user login details) that many components need.
 * A "Context" allows us to broadcast this data globally to any component in the tree,
 * without manually passing props down through every single level (a problem known as "prop drilling").
 * 
 * Flow of this file:
 * 1. Creates a `UserContext` using React.createContext().
 * 2. Defines a `UserProvider` wrapper component that maintains the `user` state.
 * 3. Uses `useEffect` on startup to check if a user is already cached in `localStorage` (so they don't have to re-enter their name on refresh).
 * 4. Exposes actions (`login`, `changeName`, `resetAccount`, `logout`) that call the backend API and update state/cache.
 */

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { requestOtp as apiRequestOtp, verifyOtp as apiVerifyOtp, updateUser as apiUpdateUser, resetAccount as apiResetAccount } from '../services/api';

// The key used to read/write the serialized user details string from browser local storage.
const STORAGE_KEY = 'algotrade_user';
// Ephemeral session key stored only in sessionStorage (erased automatically when the tab/browser quits).
const RECRUITER_STORAGE_KEY = 'algotrade_recruiter_session';

// Initialize our React context. It defaults to null.
const UserContext = createContext(null);

function createRecruiterSessionId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `recruiter-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function UserProvider({ children }) {
  // `user` holds the logged-in user object: { userId, name, phoneNumber, token, createdAt }
  const [user, setUser] = useState(null);
  const [isRecruiter, setIsRecruiter] = useState(false);
  const [recruiterSessionId, setRecruiterSessionId] = useState(null);
  const [recruiterBacktests, setRecruiterBacktests] = useState([]);
  
  // `loading` is true while we verify if a cached user exists in localStorage.
  const [loading, setLoading] = useState(true);

  // Hook that runs once after the provider component mounts.
  // We check if a stored user session exists in localStorage, or an active tab-only recruiter session in sessionStorage.
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const userData = JSON.parse(stored);
        if (userData && userData.token) {
          setUser(userData);
          setLoading(false);
          return;
        }
      } catch (err) {
        console.error('[UserContext] Failed to load stored session:', err);
        localStorage.removeItem(STORAGE_KEY);
      }
    }

    const recruiterStored = sessionStorage.getItem(RECRUITER_STORAGE_KEY);
    if (recruiterStored) {
      try {
        const recruiterData = JSON.parse(recruiterStored);
        if (recruiterData && recruiterData.sessionId) {
          setIsRecruiter(true);
          setRecruiterSessionId(recruiterData.sessionId);
          setRecruiterBacktests(Array.isArray(recruiterData.backtests) ? recruiterData.backtests : []);
        }
      } catch (err) {
        console.error('[UserContext] Failed to load recruiter session:', err);
        sessionStorage.removeItem(RECRUITER_STORAGE_KEY);
      }
    }

    setLoading(false);
  }, []);

  // Helper function to write to localStorage and sync React state in one call.
  const persistUser = (userData) => {
    sessionStorage.removeItem(RECRUITER_STORAGE_KEY);
    setIsRecruiter(false);
    setRecruiterSessionId(null);
    setRecruiterBacktests([]);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(userData));
    setUser(userData);
  };

  // Enters temporary recruiter preview mode without authentication or database persistence.
  const enterRecruiterMode = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    const sessionId = createRecruiterSessionId();
    setUser(null);
    setIsRecruiter(true);
    setRecruiterSessionId(sessionId);
    setRecruiterBacktests([]);
    try {
      sessionStorage.setItem(RECRUITER_STORAGE_KEY, JSON.stringify({ sessionId, backtests: [] }));
    } catch (err) {
      console.error('[UserContext] Failed to store recruiter session:', err);
    }
  }, []);

  // Stores a temporary in-session backtest result for recruiter viewing (never persisted to DB).
  const addRecruiterBacktest = useCallback((backtest) => {
    if (!backtest) return;
    setRecruiterBacktests((prev) => {
      const next = [backtest, ...prev.filter((b) => b.backtestId !== backtest.backtestId)].slice(0, 10);
      try {
        const currentSessionId = recruiterSessionId || createRecruiterSessionId();
        sessionStorage.setItem(
          RECRUITER_STORAGE_KEY,
          JSON.stringify({ sessionId: currentSessionId, backtests: next })
        );
      } catch (err) {
        console.warn('[UserContext] Could not cache recruiter backtests in sessionStorage:', err.message);
      }
      return next;
    });
  }, [recruiterSessionId]);

  const getRecruiterBacktest = useCallback((backtestId) => {
    return recruiterBacktests.find((b) => b.backtestId === backtestId) || null;
  }, [recruiterBacktests]);

  // Triggers backend code to generate an OTP code and print it to the server console.
  const requestOtp = async (phoneNumber) => {
    return await apiRequestOtp(phoneNumber);
  };

  // Submits the OTP code. If name is supplied (registration step), creates user profile.
  // Saves the JWT token and user profile details upon successful verification.
  const verifyOtp = async (phoneNumber, otp, name) => {
    const res = await apiVerifyOtp(phoneNumber, otp, name);
    
    // If the backend indicates verification was successful but the user is new,
    // we return the response directly so the UI can prompt for their name.
    if (res.data.isNewUser && !res.data.token) {
      return res.data;
    }

    // Otherwise, it was a complete verification/login/registration.
    const userData = {
      userId: res.data.user.userId,
      name: res.data.user.name,
      phoneNumber: res.data.user.phoneNumber,
      token: res.data.token,
      createdAt: res.data.user.createdAt,
    };

    persistUser(userData);
    return res.data;
  };

  // Called when the user edits their profile name.
  const changeName = async (newName) => {
    // 1. Tell backend API to update name (reads identity from JWT automatically).
    const res = await apiUpdateUser(newName);
    // 2. Update local state and cached session.
    persistUser({ ...user, name: res.data.name });
  };

  // Resets the entire profile by deleting all saved strategies, backtests, and the user record.
  const resetAccount = async () => {
    // 1. Tell backend to wipe all databases entries linked to this authenticated user.
    await apiResetAccount();
    // 2. Clean up browser storage.
    localStorage.removeItem(STORAGE_KEY);
    // 3. Reset state to null, which automatically redirects the user to onboarding.
    setUser(null);
  };

  // Simple log out that clears local cache without wiping database records,
  // and completely erases any temporary recruiter session data.
  // useCallback is an optimization that memoizes (caches) this function definition, 
  // preventing unnecessary child component re-renders.
  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem(RECRUITER_STORAGE_KEY);
    setUser(null);
    setIsRecruiter(false);
    setRecruiterSessionId(null);
    setRecruiterBacktests([]);
  }, []);

  return (
    // We wrap children in UserContext.Provider, exposing variables and function handlers.
    // Any child component can consume these values by calling the custom `useUser` hook.
    <UserContext.Provider
      value={{
        user,
        loading,
        isRecruiter,
        isLoggedIn: !!user,
        hasAccess: !!user || isRecruiter,
        recruiterBacktests,
        requestOtp,
        verifyOtp,
        changeName,
        resetAccount,
        enterRecruiterMode,
        addRecruiterBacktest,
        getRecruiterBacktest,
        logout,
      }}
    >
      {children}
    </UserContext.Provider>
  );
}

// Custom hook helper.
// Instead of writing `useContext(UserContext)` in every page, we can write `useUser()`.
// It includes a helpful developer validation check to ensure context is loaded.
export const useUser = () => {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error('useUser must be used within UserProvider');
  return ctx;
};

