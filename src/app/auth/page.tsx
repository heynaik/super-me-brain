"use client";

import { useState } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useRouter } from "next/navigation";
import { emailSignIn, emailSignUp, signInWithGoogle } from "@/lib/auth-helpers";

export default function AuthPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [pwd, setPwd] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [error, setError] = useState<string | null>(null);

  // If already logged in, go to the app
  onAuthStateChanged(auth, (u: User | null) => {
    if (u) router.replace("/app");
  });

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-md space-y-6">
        <h1 className="text-2xl font-semibold text-center">Sign {mode === "signin" ? "in" : "up"} to Super Me Brain</h1>

        <button
          onClick={async () => {
            try {
              await signInWithGoogle();
              router.replace("/app");
            } catch (e: any) {
              setError(e.message);
            }
          }}
          className="w-full rounded-md border px-4 py-2"
        >
          Continue with Google
        </button>

        <div className="text-center text-sm">or use email</div>

        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setError(null);
            try {
              if (mode === "signup") {
                await emailSignUp(email, pwd);
              } else {
                await emailSignIn(email, pwd);
              }
              router.replace("/app");
            } catch (e: any) {
              setError(e.message);
            }
          }}
        >
          <input
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-md border px-3 py-2"
            required
          />
          <input
            type="password"
            placeholder="••••••••"
            value={pwd}
            onChange={(e) => setPwd(e.target.value)}
            className="w-full rounded-md border px-3 py-2"
            required
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button className="w-full rounded-md bg-black text-white px-4 py-2">
            {mode === "signin" ? "Sign in" : "Create account"}
          </button>
        </form>

        <button
          onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
          className="w-full text-sm underline"
        >
          {mode === "signin" ? "New here? Create an account" : "Have an account? Sign in"}
        </button>
      </div>
    </div>
  );
}