import Link from "next/link";
import { Lock, AlertCircle, ArrowLeft } from "lucide-react";

export default async function AuthErrorPage({ searchParams }) {
  const { error } = await searchParams;
  const isNotInvited = error === "not_invited";

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "var(--color-parchment)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        fontFamily: "var(--font-inter), sans-serif",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "440px",
          background: "#FFFFFF",
          border: "1px solid var(--color-border)",
          borderRadius: "14px",
          padding: "36px 32px",
          textAlign: "center",
        }}
      >
        <div
          style={{
            width: "44px",
            height: "44px",
            borderRadius: "10px",
            background: "var(--color-ink)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 20px",
          }}
        >
          {isNotInvited ? (
            <Lock size={20} strokeWidth={2.2} color="#C98A2E" />
          ) : (
            <AlertCircle size={20} strokeWidth={2.2} color="#B8462F" />
          )}
        </div>

        <p className="eyebrow-label" style={{ margin: "0 0 8px" }}>
          {isNotInvited ? "Private Access" : "Sign-In Issue"}
        </p>

        <h1
          className="page-heading"
          style={{ fontSize: "26px", marginBottom: "12px" }}
        >
          {isNotInvited ? "Invite Only" : "Authentication Error"}
        </h1>

        <p
          style={{
            fontSize: "14px",
            lineHeight: 1.6,
            color: "var(--color-muted)",
            margin: "0 0 28px",
          }}
        >
          {isNotInvited
            ? "Project Wander is currently invite-only. Ask Neil to add your Google account to the allow-list."
            : "Something went wrong while signing you in. Please try again."}
        </p>

        <Link
          href="/"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            background: "var(--color-ink)",
            color: "var(--color-parchment)",
            padding: "10px 18px",
            borderRadius: "8px",
            fontSize: "14px",
            fontWeight: 500,
            textDecoration: "none",
          }}
        >
          <ArrowLeft size={16} strokeWidth={2} />
          Back to Home
        </Link>
      </div>
    </main>
  );
}
