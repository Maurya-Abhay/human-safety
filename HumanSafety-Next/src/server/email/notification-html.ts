import { escapeHtml } from "@/server/email/html";

export function renderNotificationEmailHtml(body: string, invitationUrl?: string) {
  const action = invitationUrl
    ? `<p style="margin:0 0 20px"><a href="${escapeHtml(invitationUrl)}" style="display:inline-block;background:#0f766e;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:600">Review invitation</a></p>`
    : "";
  const htmlBody = escapeHtml(body)
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>')
    .replace(/\n/g, "<br>");
  return `<div style="font-family:Arial,sans-serif;line-height:1.6">${action}${htmlBody}</div>`;
}
