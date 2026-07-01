import { SignIn } from "@clerk/nextjs";

export const metadata = {
  title: "Sign in — Proposal Generator",
};

export default function SignInPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-12">
      <SignIn />
    </main>
  );
}
