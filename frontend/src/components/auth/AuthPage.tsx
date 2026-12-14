import React, { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { loginUser, registerUser } from "../../api/client";
import type { AuthResponse } from "../../types";

interface AuthPageProps {
  initialMode?: "login" | "register";
  onSuccess: (auth: AuthResponse) => void;
  onModeChange: (mode: "login" | "register") => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  initialMode = "login",
  onSuccess,
  onModeChange,
}) => {
  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchMode = (next: "login" | "register") => {
    setMode(next);
    setError(null);
    onModeChange(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === "register" && password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    setLoading(true);
    try {
      const auth =
        mode === "login"
          ? await loginUser(email.trim(), password)
          : await registerUser(email.trim(), password, displayName.trim());
      onSuccess(auth);
    } catch (err: any) {
      setError(err?.message || "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#212121] flex flex-col items-center justify-center px-4 py-8">
      <div className="mb-6 flex items-center gap-2.5 text-[#ececec]">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#10a37f] text-white">
          <Sparkles size={16} />
        </span>
        <span className="text-xl font-semibold tracking-tight">IntelliQuery</span>
      </div>

      <div className="w-full max-w-[400px] rounded-2xl bg-white p-8 text-[#0d0d0d] shadow-sm">
        <h1 className="text-2xl font-semibold text-center">
          {mode === "login" ? "Welcome back" : "Create your account"}
        </h1>
        <p className="mt-1.5 text-center text-sm text-[#6b6b6b]">
          {mode === "login"
            ? "Sign in to access your private documents and chats"
            : "Start querying your documents with Multi-Agent RAG"}
        </p>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === "register" && (
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">
                Display name
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Jane Doe"
                className="w-full rounded-xl border border-[#e5e5e5] bg-white px-3.5 py-2.5 text-sm text-[#0d0d0d] focus:border-[#10a37f] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Email address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-[#e5e5e5] bg-white px-3.5 py-2.5 text-sm text-[#0d0d0d] focus:border-[#10a37f] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">
              Password
            </label>
            <input
              type="password"
              required
              minLength={mode === "register" ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "register" ? "At least 8 characters" : "Enter your password"}
              className="w-full rounded-xl border border-[#e5e5e5] bg-white px-3.5 py-2.5 text-sm text-[#0d0d0d] focus:border-[#10a37f] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#10a37f] py-2.5 text-sm font-medium text-white hover:opacity-95 transition-opacity disabled:opacity-60"
          >
            {loading && <Loader2 size={15} className="animate-spin" />}
            <span>{mode === "login" ? "Continue" : "Create account"}</span>
          </button>
        </form>

        <div className="mt-5 text-center text-sm text-[#6b6b6b]">
          {mode === "login" ? (
            <>
              Don&apos;t have an account?{" "}
              <button
                type="button"
                onClick={() => switchMode("register")}
                className="font-medium text-[#10a37f] hover:underline"
              >
                Sign up
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="font-medium text-[#10a37f] hover:underline"
              >
                Log in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
