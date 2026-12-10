import { describe, expect, it } from "vitest";
import { renderNotificationEmailHtml } from "@/server/email/notification-html";

describe("notification email HTML", () => {
  it("adds a safe review button for trusted-contact invitations", () => {
    const html = renderNotificationEmailHtml(
      "Review invitation: https://humansafety.test/trusted-contact-invite/token",
      "https://humansafety.test/trusted-contact-invite/token?source=email&next=review",
    );

    expect(html).toContain('href="https://humansafety.test/trusted-contact-invite/token?source=email&amp;next=review"');
    expect(html).toContain(">Review invitation</a>");
    expect(html).toContain('<a href="https://humansafety.test/trusted-contact-invite/token">');
  });

  it("escapes untrusted body text and does not add an action to ordinary notifications", () => {
    const html = renderNotificationEmailHtml("<unsafe>");

    expect(html).toContain("&lt;unsafe&gt;");
    expect(html).not.toContain("Review invitation");
  });
});
