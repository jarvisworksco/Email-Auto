/**
 * Gmail API integration — OAuth2, send, fetch replies.
 * Docs: https://developers.google.com/gmail/api
 */

import { google, gmail_v1 } from "googleapis";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TOKEN_PATH = path.join(process.cwd(), "gmail-token.json");

const SCOPES = [
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.modify",
];

export interface GmailAuth {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export class GmailService {
  private oauth2Client;
  private tokens: { access_token: string; refresh_token: string; expiry_date: number } | null = null;

  constructor(auth: GmailAuth) {
    this.oauth2Client = new google.auth.OAuth2(
      auth.clientId,
      auth.clientSecret,
      auth.redirectUri
    );
    this.loadTokens();
  }

  private loadTokens(): void {
    try {
      if (fs.existsSync(TOKEN_PATH)) {
        const data = JSON.parse(fs.readFileSync(TOKEN_PATH, "utf-8"));
        this.tokens = data;
        this.oauth2Client.setCredentials(data);
      }
    } catch (err) {
      console.error("Failed to load Gmail tokens:", err);
    }
  }

  private saveTokens(tokens: { access_token: string; refresh_token: string; expiry_date: number }): void {
    this.tokens = tokens;
    fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens, null, 2));
    this.oauth2Client.setCredentials(tokens);
  }

  /**
   * Generate the OAuth2 authorization URL.
   */
  getAuthUrl(): string {
    return this.oauth2Client.generateAuthUrl({
      access_type: "offline",
      prompt: "consent",
      scope: SCOPES,
    });
  }

  /**
   * Exchange authorization code for tokens.
   */
  async exchangeCode(code: string): Promise<void> {
    const { tokens } = await this.oauth2Client.getToken(code);
    if (!tokens.access_token || !tokens.refresh_token) {
      throw new Error("Missing tokens from Google");
    }
    this.saveTokens({
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expiry_date: tokens.expiry_date ?? Date.now() + 3600 * 1000,
    });
  }

  /**
   * Check if authenticated.
   */
  isAuthenticated(): boolean {
    return this.tokens !== null;
  }

  /**
   * Get authenticated Gmail client.
   */
  private getClient(): gmail_v1.Gmail {
    if (!this.tokens) {
      throw new Error("Gmail not authenticated. Call exchangeCode first.");
    }
    return google.gmail({ version: "v1", auth: this.oauth2Client });
  }

  /**
   * Send an email.
   */
  async sendEmail(params: {
    to: string;
    subject: string;
    body: string;
    from?: string;
    replyTo?: string;
  }): Promise<{ messageId: string; threadId: string }> {
    const gmail = this.getClient();

    const headers = [
      `To: ${params.to}`,
      `Subject: ${params.subject}`,
      `Content-Type: text/html; charset=utf-8`,
      `MIME-Version: 1.0`,
    ];
    if (params.from) headers.push(`From: ${params.from}`);
    if (params.replyTo) headers.push(`Reply-To: ${params.replyTo}`);

    const rawMessage = headers.join("\r\n") + "\r\n\r\n" + params.body;
    const encodedMessage = Buffer.from(rawMessage)
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    const resp = await gmail.users.messages.send({
      userId: "me",
      requestBody: { raw: encodedMessage },
    });

    return {
      messageId: resp.data.id ?? "",
      threadId: resp.data.threadId ?? "",
    };
  }

  /**
   * Fetch recent inbox messages (for reply detection).
   */
  async fetchInbox(maxResults = 50, query = "is:unread"): Promise<gmail_v1.Schema$Message[]> {
    const gmail = this.getClient();

    const listResp = await gmail.users.messages.list({
      userId: "me",
      maxResults,
      q: query,
    });

    const messages = listResp.data.messages ?? [];
    if (messages.length === 0) return [];

    const detailPromises = messages.map((m) =>
      gmail.users.messages.get({ userId: "me", id: m.id ?? "", format: "full" })
    );

    const details = await Promise.all(detailPromises);
    return details.map((d) => d.data);
  }

  /**
   * Extract email body from a Gmail message.
   */
  extractBody(message: gmail_v1.Schema$Message): string {
    const payload = message.payload;
    if (!payload) return "";

    // Try plain text first
    if (payload.body?.data) {
      return Buffer.from(payload.body.data, "base64").toString("utf-8");
    }

    // Multipart: find text/plain or text/html
    if (payload.parts) {
      for (const part of payload.parts) {
        if (part.mimeType === "text/plain" && part.body?.data) {
          return Buffer.from(part.body.data, "base64").toString("utf-8");
        }
      }
      for (const part of payload.parts) {
        if (part.mimeType === "text/html" && part.body?.data) {
          return Buffer.from(part.body.data, "base64").toString("utf-8");
        }
      }
    }

    return "";
  }

  /**
   * Extract headers from a Gmail message.
   */
  extractHeaders(message: gmail_v1.Schema$Message): Record<string, string> {
    const headers: Record<string, string> = {};
    const payload = message.payload;
    if (!payload?.headers) return headers;

    for (const h of payload.headers) {
      if (h.name && h.value) {
        headers[h.name.toLowerCase()] = h.value;
      }
    }
    return headers;
  }

  /**
   * Mark a message as read.
   */
  async markAsRead(messageId: string): Promise<void> {
    const gmail = this.getClient();
    await gmail.users.messages.modify({
      userId: "me",
      id: messageId,
      requestBody: { removeLabelIds: ["UNREAD"] },
    });
  }

  /**
   * Add a label to a message.
   */
  async addLabel(messageId: string, labelName: string): Promise<void> {
    const gmail = this.getClient();

    // Get or create label
    const labelsResp = await gmail.users.labels.list({ userId: "me" });
    let labelId = labelsResp.data.labels?.find((l) => l.name === labelName)?.id;

    if (!labelId) {
      const createResp = await gmail.users.labels.create({
        userId: "me",
        requestBody: { name: labelName, labelListVisibility: "labelShow", messageListVisibility: "show" },
      });
      labelId = createResp.data.id ?? undefined;
    }

    if (labelId) {
      await gmail.users.messages.modify({
        userId: "me",
        id: messageId,
        requestBody: { addLabelIds: [labelId] },
      });
    }
  }
}

/**
 * Singleton GmailService factory — shared across all routes.
 */
let _gmailService: GmailService | null = null;

export function getGmailService(): GmailService {
  if (!_gmailService) {
    const clientId = process.env.GMAIL_CLIENT_ID;
    const clientSecret = process.env.GMAIL_CLIENT_SECRET;
    const redirectUri =
      process.env.GMAIL_REDIRECT_URI ?? "http://localhost:4000/api/auth/gmail/callback";
    if (!clientId || !clientSecret) {
      throw new Error("Gmail OAuth not configured: GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET must be set");
    }
    _gmailService = new GmailService({ clientId, clientSecret, redirectUri });
  }
  return _gmailService;
}
