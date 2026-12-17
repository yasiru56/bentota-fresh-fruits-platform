"use client";

import { useEffect } from "react";

/**
 * Last-resort error page when the root layout itself fails (plan v3 §12.5).
 * It replaces the whole document, so it carries its own minimal styles.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error("Global error:", error);
  }, [error]);
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#10251b",
          color: "#f7f5ea",
          fontFamily: "system-ui, sans-serif",
          textAlign: "center",
          padding: "1rem",
        }}
      >
        <main>
          <h1 style={{ fontSize: "2rem" }}>Something went wrong</h1>
          <p>Sorry, the shop could not load. Please try again.</p>
          <p style={{ display: "flex", gap: "0.75rem", justifyContent: "center" }}>
            <button
              onClick={() => retry()}
              style={{
                background: "#c4f25a",
                color: "#10251b",
                border: 0,
                borderRadius: 999,
                padding: "0.75rem 1.25rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Try again
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- the router may be broken here */}
            <a href="/" style={{ color: "#f7f5ea", padding: "0.75rem" }}>
              Go to Home
            </a>
          </p>
        </main>
      </body>
    </html>
  );
}
