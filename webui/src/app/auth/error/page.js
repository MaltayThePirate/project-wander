import Link from "next/link";

export default async function AuthErrorPage({ searchParams }) {
  const { error } = await searchParams;
  const isNotInvited = error === "not_invited";

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md space-y-4">
        <h1 className="text-2xl font-semibold">
          {isNotInvited ? "Invite Only" : "Authentication Error"}
        </h1>
        <p className="text-sm text-neutral-600">
          {isNotInvited
            ? "Project Wander is currently invite-only. Ask Neil to add your Google account."
            : "Something went wrong while signing you in. Please try again."}
        </p>
        <Link
          href="/"
          className="inline-block rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
        >
          Back to Home
        </Link>
      </div>
    </main>
  );
}
