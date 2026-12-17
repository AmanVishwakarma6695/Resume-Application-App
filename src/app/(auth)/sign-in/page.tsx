import type { Metadata } from "next";
import { SignInForm } from "./sign-in-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Sign in" };

export default function Page() {
  return <SignInForm googleEnabled={Boolean(process.env.GOOGLE_CLIENT_ID)} />;
}
