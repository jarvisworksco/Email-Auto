/**
 * DeBounce email validation API.
 * Docs: https://debounce.io/docs/api
 */

import { z } from "zod";

const DEBOUNCE_BASE = "https://api.debounce.io/v1";

const DebounceResultSchema = z.object({
  debounce: z.array(
    z.object({
      email: z.string(),
      code: z.string(),
      result: z.enum(["Safe to Send", "Invalid", "Disposable", "Role-based", "Unknown"]),
      role: z.boolean().optional(),
      free_email: z.boolean().optional(),
      mx_record: z.string().optional(),
      smtp_provider: z.string().optional(),
      last_status_change: z.string().optional(),
    })
  ),
});

export type DebounceResult = z.infer<typeof DebounceResultSchema>["debounce"][number];

export class DebounceClient {
  private apiKey: string;

  constructor(apiKey: string) {
    if (!apiKey) throw new Error("DeBounce API key is required");
    this.apiKey = apiKey;
  }

  /**
   * Validate a single email.
   */
  async validate(email: string): Promise<DebounceResult> {
    const resp = await fetch(DEBOUNCE_BASE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api: this.apiKey,
        email: email,
      }),
    });

    if (!resp.ok) {
      const text = await resp.text();
      throw new Error(`DeBounce error ${resp.status}: ${text}`);
    }

    const data = await resp.json();
    const parsed = DebounceResultSchema.parse(data);
    return parsed.debounce[0];
  }

  /**
   * Validate multiple emails in batch (max 100 per request).
   */
  async validateBatch(emails: string[]): Promise<DebounceResult[]> {
    if (emails.length === 0) return [];
    if (emails.length > 100) {
      throw new Error("DeBounce batch max is 100 emails");
    }

    const resp = await fetch(DEBOUNCE_BASE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api: this.apiKey,
        email: emails,
      }),
    });

    if (!resp.ok) {
      const text = await resp.text();
      throw new Error(`DeBounce batch error ${resp.status}: ${text}`);
    }

    const data = await resp.json();
    const parsed = DebounceResultSchema.parse(data);
    return parsed.debounce;
  }

  /**
   * Quick check: is this email safe to send to?
   */
  isSafe(result: DebounceResult): boolean {
    return result.result === "Safe to Send";
  }
}
