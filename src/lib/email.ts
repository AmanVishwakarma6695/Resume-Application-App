import "server-only";
import { Resend } from "resend";
import { env } from "@/env";

let client: Resend | null | undefined;

function resend(): Resend | null {
  if (client !== undefined) return client;
  client = env().RESEND_API_KEY ? new Resend(env().RESEND_API_KEY) : null;
  return client;
}

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Minimal, inline-styled layout that renders well in every mail client. */
function layout(title: string, paragraphs: string[], cta?: { label: string; url: string }) {
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px;line-height:1.5">${escape(p)}</p>`).join("");
  const button = cta
    ? `<p style="margin:24px 0"><a href="${escape(cta.url)}" style="background:#4f46e5;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">${escape(cta.label)}</a></p>
       <p style="font-size:12px;color:#6b7280">If the button doesn't work, copy this link: ${escape(cta.url)}</p>`
    : "";
  return `<!doctype html><html><body style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#111827;background:#f9fafb;padding:24px">
  <div style="max-width:560px;margin:auto;background:#fff;border-radius:12px;padding:32px;border:1px solid #e5e7eb">
  <h1 style="font-size:20px;margin:0 0 16px">${escape(title)}</h1>${body}${button}
  <p style="font-size:12px;color:#9ca3af;margin-top:32px">AI Job Application Assistant</p></div></body></html>`;
}

export type EmailInput = {
  to: string;
  subject: string;
  title: string;
  paragraphs: string[];
  cta?: { label: string; url: string };
};

export async function sendEmail(input: EmailInput): Promise<void> {
  const html = layout(input.title, input.paragraphs, input.cta);
  const r = resend();
  if (!r) {
    // Development fallback: print instead of sending.
    console.info(`[email:dev] to=${input.to} subject="${input.subject}"${input.cta ? ` link=${input.cta.url}` : ""}`);
    return;
  }
  const { error } = await r.emails.send({ from: env().EMAIL_FROM, to: input.to, subject: input.subject, html });
  if (error) throw new Error(`Email send failed: ${error.message}`);
}
