import "server-only";
import { Resend } from "resend";

let client: Resend | undefined;

export function getResend() {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("RESEND_API_KEY is missing.");
  }
  client ??= new Resend(apiKey);
  return client;
}
