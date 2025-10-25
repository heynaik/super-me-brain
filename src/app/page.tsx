import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen flex items-center justify-center">
      <div className="space-y-4 text-center">
        <h1 className="text-3xl font-semibold">Super Me Brain</h1>
        <p>Sign in to start using your planner.</p>
        <Link
          href="/auth"
          className="inline-block rounded-md bg-black text-white px-4 py-2"
        >
          Go to Sign in
        </Link>
      </div>
    </main>
  );
}