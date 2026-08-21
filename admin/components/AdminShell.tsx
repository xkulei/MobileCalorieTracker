"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { adminFetch } from "@/lib/api";
import { supabaseBrowser } from "@/lib/supabaseClient";

type AdminMe = {
  user: {
    id: string;
    email?: string;
  };
  role: string;
};

const navItems = [
  { href: "/dashboard", label: "Overview" },
  { href: "/users", label: "Users" },
  { href: "/errors", label: "Errors" },
  { href: "/ai", label: "AI Usage" },
  { href: "/foods", label: "Foods" }
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<AdminMe | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const isLogin = pathname === "/login";
  const activePath = useMemo(() => {
    const match = navItems.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
    return match?.href ?? "/dashboard";
  }, [pathname]);

  useEffect(() => {
    if (isLogin) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabaseBrowser.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      if (!data.session) {
        router.replace("/login");
        return;
      }

      adminFetch<AdminMe>("/api/admin/me")
        .then((nextMe) => {
          if (!mounted) return;
          setMe(nextMe);
          setError(null);
        })
        .catch((nextError: Error) => {
          if (!mounted) return;
          setError(nextError.message);
        })
        .finally(() => {
          if (mounted) setLoading(false);
        });
    });

    return () => {
      mounted = false;
    };
  }, [isLogin, router]);

  async function signOut() {
    await supabaseBrowser.auth.signOut();
    router.replace("/login");
  }

  if (isLogin) return <>{children}</>;

  if (loading) {
    return (
      <div className="auth-page">
        <div className="auth-panel">
          <h1>Loading admin</h1>
          <p>Checking your session and admin role.</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="auth-page">
        <div className="auth-panel">
          <h1>Access blocked</h1>
          <p>{error}</p>
          <div className="form-row" style={{ marginTop: 18 }}>
            <button className="button secondary" onClick={signOut} type="button">
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <strong>Calorie Tracker</strong>
          <span>Admin Console</span>
        </div>
        <nav className="nav">
          {navItems.map((item) => (
            <Link className={activePath === item.href ? "active" : ""} href={item.href} key={item.href}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-footer">
          <strong>{me?.role ?? "admin"}</strong>
          <br />
          {me?.user.email ?? me?.user.id}
        </div>
      </aside>
      <main className="main">
        <div className="topbar">
          <div className="admin-id">
            {me?.user.email}
            <br />
            Role: {me?.role}
          </div>
          <button className="button secondary" onClick={signOut} type="button">
            Sign out
          </button>
        </div>
        <div className="content">{children}</div>
      </main>
    </div>
  );
}
