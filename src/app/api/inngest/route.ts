import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { functions } from "@/inngest/functions";

export const runtime = "nodejs";
// Each step is short, but AI calls can take a while; allow up to 5 minutes per step on Vercel.
export const maxDuration = 300;

export const { GET, POST, PUT } = serve({ client: inngest, functions });
