import React, { useEffect, useState } from "react";
import AdminDashboardUI from "./pages/AdminDashboardUI";
import LoginPage from "./pages/LoginPage";
import { clearAuthToken, getAuthToken, setAuthToken } from "./lib/authStorage";
import { getChats } from "./api/chatApi";
import { logout } from "./api/authApi";

export default function App() {
  const [token, setToken] = useState<string | null>(getAuthToken());
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<{ email?: string; role?: string } | null>(null);

  useEffect(() => {
    let mounted = true;

    async function validate() {
      const storedToken = getAuthToken();

      if (!storedToken) {
        if (mounted) {
          setLoading(false);
        }
        return;
      }

      try {
        await getChats(storedToken);
        if (mounted) {
          setToken(storedToken);
          setUser({ email: "admin", role: "admin" });
        }
      } catch {
        if (mounted) {
          clearAuthToken();
          setToken(null);
          setUser(null);
        }
      }

      if (!mounted) {
        return;
      }

      setLoading(false);
    }

    validate();

    return () => {
      mounted = false;
    };
  }, []);

  function handleLogin(payload: { token: string; user?: { email?: string; role?: string } }) {
    setAuthToken(payload.token);
    setToken(payload.token);
    setUser(payload.user || null);
  }

  async function handleLogout() {
    if (token) {
      await logout(token);
    }

    clearAuthToken();
    setToken(null);
    setUser(null);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 text-slate-600">
        Loading VoltOS...
      </div>
    );
  }

  if (!token) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return <AdminDashboardUI token={token} user={user} onLogout={handleLogout} />;
}
