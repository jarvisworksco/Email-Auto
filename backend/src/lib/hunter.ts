/**
 * Hunter.io API integration — email finder and verifier.
 * Docs: https://hunter.io/api-documentation/v2
 */

import { z } from "zod";

const HUNTER_BASE = "https://api.hunter.io/v2";

const HunterEmailFinderSchema = z.object({
  data: z.object({
    email: z.string().nullable(),
    score: z.number().nullable(),
    position: z.string().optional(),
    first_name: z.string().optional(),
    last_name: z.string().optional(),
    company: z.string().optional(),
  }),
  meta: z.object({
    params: z.object({
      first_name: z.string().optional(),
      last_name: z.string().optional(),
      domain: z.string().optional(),
    }),
  }),
});

const HunterDomainSearchSchema = z.object({
  data: z.array(
    z.object({
      email: z.string(),
      first_name: z.string().optional(),
      last_name: z.string().optional(),
      position: z.string().optional(),
      department: z.string().optional(),
      seniority: z.string().optional(),
      type: z.string().optional(),
      confidence: z.number().optional(),
    })
  ),
  meta: z.object({
    results: z.number(),
    limit: z.number(),
    offset: z.number(),
  }),
});

const HunterVerifySchema = z.object({
  data: z.object({
    status: z.enum(["valid", "invalid", "accept_all", "webmail", "disposable", "unknown"]),
    result: z.enum(["deliverable", "undeliverable", "risky", "unknown"]),
    score: z.number(),
    email: z.string(),
    regexp: z.boolean().optional(),
    gibberish: z.boolean().optional(),
    disposable: z.boolean().optional(),
    webmail: z.boolean().optional(),
    mx_records: z.boolean().optional(),
    smtp_server: z.boolean().optional(),
    smtp_check: z.boolean().optional(),
    accept_all: z.boolean().optional(),
    block: z.boolean().optional(),
    sources: z.array(z.unknown()).optional(),
  }),
});

export type HunterVerifyResult = z.infer<typeof HunterVerifySchema>["data"];

export class HunterClient {
  private apiKey: string;

  constructor(apiKey: string) {
    if (!apiKey) throw new Error("Hunter API key is required");
    this.apiKey = apiKey;
  }

  /**
   * Find email for a person at a company.
   */
  async findEmail(params: {
    domain: string;
    firstName: string;
    lastName: string;
  }): Promise<{ email: string | null; score: number | null; position?: string }> {
    const url = new URL(`${HUNTER_BASE}/email-finder`);
    url.searchParams.set("domain", params.domain);
    url.searchParams.set("first_name", params.firstName);
    url.searchParams.set("last_name", params.lastName);
    url.searchParams.set("api_key", this.apiKey);

    const resp = await fetch(url.toString());
    if (!resp.ok) {
      if (resp.status === 404) return { email: null, score: null };
      const text = await resp.text();
      throw new Error(`Hunter find error ${resp.status}: ${text}`);
    }

    const data = await resp.json();
    const parsed = HunterEmailFinderSchema.parse(data);
    return {
      email: parsed.data.email,
      score: parsed.data.score,
      position: parsed.data.position,
    };
  }

  /**
   * Search all emails at a domain.
   */
  async searchDomain(domain: string, limit = 10): Promise<z.infer<typeof HunterDomainSearchSchema>["data"]> {
    const url = new URL(`${HUNTER_BASE}/domain-search`);
    url.searchParams.set("domain", domain);
    url.searchParams.set("limit", String(limit));
    url.searchParams.set("api_key", this.apiKey);

    const resp = await fetch(url.toString());
    if (!resp.ok) {
      const text = await resp.text();
      throw new Error(`Hunter domain search error ${resp.status}: ${text}`);
    }

    const data = await resp.json();
    const parsed = HunterDomainSearchSchema.parse(data);
    return parsed.data;
  }

  /**
   * Verify a single email address.
   */
  async verifyEmail(email: string): Promise<HunterVerifyResult> {
    const url = new URL(`${HUNTER_BASE}/email-verifier`);
    url.searchParams.set("email", email);
    url.searchParams.set("api_key", this.apiKey);

    const resp = await fetch(url.toString());
    if (!resp.ok) {
      const text = await resp.text();
      throw new Error(`Hunter verify error ${resp.status}: ${text}`);
    }

    const data = await resp.json();
    const parsed = HunterVerifySchema.parse(data);
    return parsed.data;
  }
}
