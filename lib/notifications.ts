import crypto from "node:crypto";
import { formatRestaurantDateTime, isValidHttpOrHttpsUrl } from "./format";

export type ChannelState = "active" | "configured" | "not_configured";

export interface NotificationChannelConfig {
  id: "dashboard" | "email" | "whatsapp" | "webhook";
  name: string;
  description: string;
  status: ChannelState;
  missingEnvVars: string[];
}

export interface AlertDispatchResult {
  channel: "dashboard" | "email" | "whatsapp" | "webhook";
  status: "sent" | "not_configured" | "failed";
  detail: string;
}

export interface NegativeFeedbackAlertPayload {
  feedbackId: string;
  tableLabel: string;
  tableVerified: boolean;
  classification: "negative" | "average" | "positive";
  averageScore: number;
  negativeAreas: string[];
  foodRating: string;
  foodQuality: string;
  serviceRating: string;
  staffRating: string;
  waitingTimeRating: string;
  ambienceRating: string;
  valueRating: string;
  suggestions: string[];
  comments: string;
  submittedAt: string;
  isTest?: boolean;
}

export function getNotificationChannelStatuses(): NotificationChannelConfig[] {
  const emailMissing = ["RESEND_API_KEY", "ALERT_EMAIL_FROM", "ALERT_EMAIL_TO"].filter(
    (k) => !process.env[k]?.trim(),
  );
  const waMissing = [
    "WHATSAPP_CLOUD_TOKEN",
    "WHATSAPP_PHONE_NUMBER_ID",
    "WHATSAPP_ALERT_TO",
  ].filter((k) => !process.env[k]?.trim());
  const webhookUrl = process.env.WEBHOOK_ALERT_URL?.trim() ?? "";
  const webhookMissing =
    webhookUrl && isValidHttpOrHttpsUrl(webhookUrl) ? [] : ["WEBHOOK_ALERT_URL"];

  return [
    {
      id: "dashboard",
      name: "Staff Dashboard Live Feed",
      description: "Instant alerts saved directly to the database and pushed to /staff.",
      status: "active",
      missingEnvVars: [],
    },
    {
      id: "email",
      name: "Email Alerts (Resend API)",
      description: "Sends immediate formatted alert emails when a guest reports a poor experience.",
      status: emailMissing.length === 0 ? "configured" : "not_configured",
      missingEnvVars: emailMissing,
    },
    {
      id: "whatsapp",
      name: "WhatsApp Business Cloud API",
      description: "Sends an instant WhatsApp text message to the floor manager's phone.",
      status: waMissing.length === 0 ? "configured" : "not_configured",
      missingEnvVars: waMissing,
    },
    {
      id: "webhook",
      name: "Webhook (Slack / Teams / Discord / n8n)",
      description: "Posts structured JSON alerts to your chosen messaging webhook URL.",
      status: webhookMissing.length === 0 ? "configured" : "not_configured",
      missingEnvVars: webhookMissing,
    },
  ];
}

function buildPlainTextAlert(payload: NegativeFeedbackAlertPayload): string {
  const prefix = payload.isTest ? "[TEST ALERT] " : "";
  const tableLine = payload.tableVerified
    ? `${payload.tableLabel} (Verified QR)`
    : "Walk-in / Unverified QR";
  const lines = [
    `${prefix}Pizza Zone, Begumpet — Customer Needs Attention`,
    `Table: ${tableLine}`,
    `Time: ${formatRestaurantDateTime(payload.submittedAt)}`,
    `Avg Score: ${payload.averageScore}/5`,
    payload.negativeAreas.length > 0
      ? `Flagged Areas: ${payload.negativeAreas.join(", ")}`
      : "",
    "",
    `Food: ${payload.foodRating}`,
    `Quality: ${payload.foodQuality}`,
    `Service: ${payload.serviceRating}`,
    `Staff Behaviour: ${payload.staffRating}`,
    `Waiting Time: ${payload.waitingTimeRating}`,
    `Ambience: ${payload.ambienceRating}`,
    `Value: ${payload.valueRating}`,
    payload.suggestions.length > 0 ? `Tags: ${payload.suggestions.join(", ")}` : "",
    payload.comments.trim() ? `Comments: ${payload.comments.trim()}` : "Comments: (none)",
  ].filter(Boolean);

  return lines.join("\n");
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function dispatchResendEmail(
  payload: NegativeFeedbackAlertPayload,
): Promise<AlertDispatchResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.ALERT_EMAIL_FROM?.trim();
  const toRaw = process.env.ALERT_EMAIL_TO?.trim();

  if (!apiKey || !from || !toRaw) {
    return {
      channel: "email",
      status: "not_configured",
      detail: "Missing RESEND_API_KEY, ALERT_EMAIL_FROM, or ALERT_EMAIL_TO",
    };
  }

  const recipients = toRaw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const tableHeading = payload.tableVerified ? payload.tableLabel : "Walk-in Guest";
  const subject = `${payload.isTest ? "[TEST] " : ""}Pizza Zone Alert: ${tableHeading} needs attention`;
  const textBody = buildPlainTextAlert(payload);
  const htmlBody = `<div style="font-family:sans-serif;max-width:560px;background:#FFF8EE;padding:24px;border-radius:16px;color:#3E241B">
    <h2 style="margin:0 0 8px;color:#B82921">${escapeHtml(subject)}</h2>
    <p style="margin:0 0 16px;font-size:14px">${escapeHtml(formatRestaurantDateTime(payload.submittedAt))}</p>
    <pre style="white-space:pre-wrap;background:#FFFFFF;padding:16px;border-radius:12px;border:1px solid #F2DCC2;font-family:inherit;font-size:14px;line-height:1.5">${escapeHtml(textBody)}</pre>
  </div>`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: recipients,
        subject,
        text: textBody,
        html: htmlBody,
      }),
      signal: AbortSignal.timeout(7000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return {
        channel: "email",
        status: "failed",
        detail: `Resend HTTP ${res.status}: ${errText.slice(0, 140)}`,
      };
    }

    return {
      channel: "email",
      status: "sent",
      detail: `Email accepted by Resend for ${recipients.length} recipient(s)`,
    };
  } catch (err) {
    return {
      channel: "email",
      status: "failed",
      detail: err instanceof Error ? err.message : "Email request failed",
    };
  }
}

async function dispatchWhatsApp(
  payload: NegativeFeedbackAlertPayload,
): Promise<AlertDispatchResult> {
  const token = process.env.WHATSAPP_CLOUD_TOKEN?.trim();
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const to = process.env.WHATSAPP_ALERT_TO?.trim();

  if (!token || !phoneId || !to) {
    return {
      channel: "whatsapp",
      status: "not_configured",
      detail: "Missing WHATSAPP_CLOUD_TOKEN, WHATSAPP_PHONE_NUMBER_ID, or WHATSAPP_ALERT_TO",
    };
  }

  try {
    const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: to.replace(/[^\d]/g, ""),
        type: "text",
        text: { body: buildPlainTextAlert(payload).slice(0, 3900) },
      }),
      signal: AbortSignal.timeout(7000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return {
        channel: "whatsapp",
        status: "failed",
        detail: `WhatsApp HTTP ${res.status}: ${errText.slice(0, 140)}`,
      };
    }

    return {
      channel: "whatsapp",
      status: "sent",
      detail: "WhatsApp message accepted by Meta Cloud API",
    };
  } catch (err) {
    return {
      channel: "whatsapp",
      status: "failed",
      detail: err instanceof Error ? err.message : "WhatsApp request failed",
    };
  }
}

async function dispatchWebhook(
  payload: NegativeFeedbackAlertPayload,
): Promise<AlertDispatchResult> {
  const webhookUrl = process.env.WEBHOOK_ALERT_URL?.trim();
  if (!webhookUrl || !isValidHttpOrHttpsUrl(webhookUrl)) {
    return {
      channel: "webhook",
      status: "not_configured",
      detail: "Missing or invalid WEBHOOK_ALERT_URL",
    };
  }

  const text = buildPlainTextAlert(payload);
  const bodyString = JSON.stringify({
    event: payload.isTest ? "feedback.alert_test" : "feedback.negative_alert",
    restaurant: "Pizza Zone, Begumpet",
    text,
    content: text, // Discord-compatible
    data: payload,
  });

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const secret = process.env.WEBHOOK_ALERT_SECRET?.trim();
  if (secret) {
    headers["X-PizzaZone-Signature"] = crypto
      .createHmac("sha256", secret)
      .update(bodyString, "utf8")
      .digest("hex");
  }

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers,
      body: bodyString,
      signal: AbortSignal.timeout(7000),
    });

    if (!res.ok) {
      return {
        channel: "webhook",
        status: "failed",
        detail: `Webhook HTTP ${res.status}`,
      };
    }

    return {
      channel: "webhook",
      status: "sent",
      detail: `Webhook delivered (HTTP ${res.status})`,
    };
  } catch (err) {
    return {
      channel: "webhook",
      status: "failed",
      detail: err instanceof Error ? err.message : "Webhook request failed",
    };
  }
}

export async function dispatchNegativeFeedbackAlerts(
  payload: NegativeFeedbackAlertPayload,
): Promise<{
  overallStatus: "dashboard_only" | "dispatched" | "partial_failure";
  results: AlertDispatchResult[];
}> {
  const dashboardResult: AlertDispatchResult = {
    channel: "dashboard",
    status: "sent",
    detail: payload.isTest
      ? "Test verified on dashboard"
      : "Queued in Staff Dashboard live feed",
  };

  const [email, whatsapp, webhook] = await Promise.all([
    dispatchResendEmail(payload),
    dispatchWhatsApp(payload),
    dispatchWebhook(payload),
  ]);

  const externalResults = [email, whatsapp, webhook];
  const anyExternalSent = externalResults.some((r) => r.status === "sent");
  const anyExternalFailed = externalResults.some((r) => r.status === "failed");

  let overallStatus: "dashboard_only" | "dispatched" | "partial_failure";
  if (anyExternalFailed) {
    overallStatus = "partial_failure";
  } else if (anyExternalSent) {
    overallStatus = "dispatched";
  } else {
    overallStatus = "dashboard_only";
  }

  return {
    overallStatus,
    results: [dashboardResult, ...externalResults],
  };
}
