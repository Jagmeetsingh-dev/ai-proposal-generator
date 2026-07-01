import { SignUp } from "@clerk/nextjs";

export const metadata = {
  title: "Sign up — Proposal Generator",
};

export default function SignUpPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-12">
      <SignUp />
    </main>
  );
}
