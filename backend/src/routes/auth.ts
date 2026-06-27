/**
 * Auth routes — Gmail OAuth2.
 */
import { Router } from "express";
import { getGmailService } from "../lib/gmail.js";

const router = Router();

// GET /api/auth/gmail — initiate OAuth flow
router.get("/gmail", (_req, res) => {
  try {
    const gmail = getGmailService();
    const url = gmail.getAuthUrl();
    res.redirect(url);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// GET /api/auth/gmail/callback — OAuth callback
router.get("/gmail/callback", async (req, res) => {
  const { code, error } = req.query;

  if (error) {
    return res.send(`<html><body><h2>Gmail authorization failed: ${error}</h2><p>You can close this tab.</p></body></html>`);
  }

  if (!code || typeof code !== "string") {
    return res.send(`<html><body><h2>No authorization code received</h2><p>You can close this tab.</p></body></html>`);
  }

  try {
    const gmail = getGmailService();
    await gmail.exchangeCode(code);
    res.send(`<html><body style="font-family:system-ui;padding:40px;text-align:center">
      <h2 style="color:#22c55e">✅ Gmail connected!</h2>
      <p>You can close this tab and return to Email Auto.</p>
      <script>setTimeout(() => window.close(), 2000)</script>
    </body></html>`);
  } catch (err) {
    res.status(500).send(`<html><body><h2>Error: ${(err as Error).message}</h2></body></html>`);
  }
});

// GET /api/auth/gmail/status
router.get("/gmail/status", (_req, res) => {
  try {
    const gmail = getGmailService();
    res.json({ connected: gmail.isAuthenticated() });
  } catch (err) {
    res.json({ connected: false, error: (err as Error).message });
  }
});

export default router;