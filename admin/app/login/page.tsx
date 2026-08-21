"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { getPublicConfigError } from "@/lib/publicConfig";
import { supabaseBrowser } from "@/lib/supabaseClient";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(getPublicConfigError());
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    const { error: signInError } = await supabaseBrowser.auth.signInWithPassword({ email, password });
    if (signInError) {
      setError(signInError.message);
      setLoading(false);
      return;
    }

    router.replace("/dashboard");
  }

  return (
    <div className="auth-page">
      <form className="auth-panel" onSubmit={onSubmit}>
        <h1>Admin sign in</h1>
        <p>Use a Supabase account that has been added to the `admin_users` table.</p>

        {error ? <div className="error-box" style={{ marginTop: 18 }}>{error}</div> : null}

        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            autoComplete="email"
            className="input"
            id="email"
            onChange={(event) => setEmail(event.target.value)}
            required
            type="email"
            value={email}
          />
        </div>

        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            autoComplete="current-password"
            className="input"
            id="password"
            onChange={(event) => setPassword(event.target.value)}
            required
            type="password"
            value={password}
          />
        </div>

        <button className="button" disabled={loading || Boolean(getPublicConfigError())} style={{ marginTop: 22, width: "100%" }} type="submit">
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </div>
  );
}
