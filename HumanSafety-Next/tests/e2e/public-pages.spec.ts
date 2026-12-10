import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

const publicPages = [
  "/",
  "/about",
  "/features",
  "/how-it-works",
  "/safety-guide",
  "/organizations",
  "/pricing",
  "/faq",
  "/help",
  "/accessibility",
  "/emergency-directory",
  "/download",
  "/contact",
  "/privacy-policy",
  "/terms",
  "/emergency-disclaimer",
  "/admin-login",
];

for (const path of publicPages) {
  test(`${path} has no serious or critical accessibility violations`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("body")).not.toBeEmpty();
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations.filter((violation) => ["serious", "critical"].includes(violation.impact ?? ""))).toEqual([]);
  });
}

test("organization application provides bounded document uploads", async ({ page }) => {
  await page.goto("/organizations");
  const documents = page.locator('input[name="documents"]');
  await expect(documents).toHaveAttribute("multiple", "");
  await expect(documents).toHaveAttribute("accept", /application\/pdf/);
  await expect(page.getByText(/up to five files, 4 MB each/i)).toBeAttached();
});

test("application status results include details and can download a PDF", async ({ page }) => {
  const reference = "0123456789abcdef01234567";
  const statusToken = "organization-status-code-123456";
  await page.route("**/api/v1/public/organization-applications/status", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: {
          organizationName: "Safe Care Clinic",
          category: "hospital-clinic",
          contactName: "Riya Sharma",
          contactEmail: "riya@example.com",
          contactPhone: "+919876543210",
          address: "12 Safety Road, New Delhi",
          services: ["Emergency response"],
          documents: ["registration-certificate.pdf"],
          submittedAt: "2025-12-30T10:00:00.000Z",
          state: "under-review",
          updatedAt: "2026-01-01T10:00:00.000Z",
          notice: "Approval does not guarantee availability or response.",
        },
      }),
    }),
  );

  await page.goto("/organizations#application-status");
  await page.getByLabel(/Application reference/).fill(reference);
  await page.getByLabel(/One-time status code/).fill(statusToken);
  await page.getByRole("button", { name: "Check application" }).click();
  await expect(page.getByText("Under review")).toBeVisible();
  await expect(page.getByText("Riya Sharma")).toBeVisible();
  await expect(page.getByText("registration-certificate.pdf")).toBeVisible();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Download application details/ }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe(`humansafety-application-${reference}.pdf`);
  const pdfPath = await download.path();
  if (!pdfPath) throw new Error("The status-page PDF download is unavailable.");
  const pdfBytes = await readFile(pdfPath);
  expect(pdfBytes.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  expect(pdfBytes.toString("latin1")).toContain("/Subtype /Image");
});

test("public theme preference survives navigation reloads", async ({ page }) => {
  await page.goto("/");
  const footer = page.locator("footer");
  const lightFooterBackground = await footer.evaluate((element) => getComputedStyle(element).backgroundColor);
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-public-theme", "dark");
  const darkFooterBackground = await footer.evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(darkFooterBackground).not.toBe(lightFooterBackground);
  await page.reload();
  await expect(page.getByRole("button", { name: "Switch to light mode" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-public-theme", "dark");
  await expect.poll(() => footer.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(darkFooterBackground);
});

test("PageHero switches to the matching privacy shield illustration", async ({ page }) => {
  await page.goto("/features");
  const illustration = page.locator("section.relative.isolate img").first();
  await expect.poll(() => illustration.evaluate((image) => (image as HTMLImageElement).currentSrc)).toContain("privacy-shield-features-light.webp");
  await expect.poll(() => illustration.evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);

  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect.poll(() => illustration.evaluate((image) => (image as HTMLImageElement).currentSrc)).toContain("privacy-shield-features-dark.webp");
});

test("public site displays the configured maintenance message", async ({ page }) => {
  await page.route("**/api/v1/public/maintenance", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: { enabled: true, message: "Back online by 8:00 PM IST." } }),
    }),
  );
  await page.goto("/");
  await expect(page.getByText("Scheduled maintenance")).toBeVisible();
  await expect(page.getByText("Back online by 8:00 PM IST.")).toBeVisible();
});

test("download page shows the configured version, link and QR code", async ({ page }) => {
  const downloadUrl = "https://downloads.example.com/humansafety.apk";
  await page.route("**/api/v1/public/app-release", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: {
          available: true,
          version: "2.4.0",
          downloadUrl,
          qrCode: "data:image/png;base64,iVBORw0KGgo=",
        },
      }),
    }),
  );
  await page.goto("/download");
  await expect(page.getByRole("heading", { name: /version 2\.4\.0/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /download version 2\.4\.0/i })).toHaveAttribute("href", downloadUrl);
  await expect(page.getByRole("img", { name: /QR code for HumanSafety app version 2\.4\.0/i })).toBeVisible();
});

test("organization application supports review, edit, receipt download and status check", async ({ page }) => {
  const reference = "0123456789abcdef01234567";
  const statusToken = "organization-status-code-123456";
  await page.route("**/api/v1/auth/otp/request", (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify({ success: true, data: { delivery: "development-console" } }) }),
  );
  await page.route("**/api/v1/auth/otp/verify", (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify({ success: true, data: { proof: "verified-phone-proof-token-123456" } }) }),
  );
  await page.route("**/api/v1/public/organization-applications", (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify({ success: true, data: { id: reference, statusToken } }) }),
  );
  await page.route("**/api/v1/public/organization-applications/status", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: {
          organizationName: "Safe Care Hospital",
          category: "hospital-clinic",
          contactName: "Riya Sharma",
          contactEmail: "riya@example.com",
          contactPhone: "+919876543210",
          address: "12 Safety Road, New Delhi",
          services: ["Emergency response"],
          documents: ["registration-certificate.pdf"],
          submittedAt: "2025-12-30T10:00:00.000Z",
          state: "under-review",
          updatedAt: "2026-01-01T10:00:00.000Z",
          notice: "Approval does not guarantee availability or response.",
        },
      }),
    }),
  );

  await page.goto("/organizations");
  await page.getByLabel(/Contact name/).fill("Riya Sharma");
  await page.getByLabel(/Contact phone/).fill("+919876543210");
  await page.getByLabel(/Contact email/).fill("riya@example.com");
  await page.getByLabel(/Account password/).fill("StrongPassword123!");
  await page.getByLabel(/Confirm password/).fill("StrongPassword123!");
  await page.getByRole("button", { name: "Send verification code" }).click();
  await page.getByLabel(/Six-digit phone verification code/).fill("123456");
  await page.getByRole("button", { name: "Verify phone" }).click();
  await page.getByRole("button", { name: /Continue to organization details/ }).click();

  await page.getByLabel(/Organization name/).fill("Safe Care Clinic");
  await page.getByLabel(/Organization category/).selectOption("hospital-clinic");
  await page.getByLabel(/Organization address/).fill("12 Safety Road, New Delhi");
  await page.getByRole("button", { name: "Review application" }).click();
  await expect(page.getByText("Riya Sharma")).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByLabel(/Organization name/).fill("Safe Care Hospital");
  await page.getByRole("button", { name: "Review application" }).click();
  await expect(page.getByText("Safe Care Hospital")).toBeVisible();
  await page.getByLabel(/I confirm that I am authorized/).check();
  await page.getByRole("button", { name: "Submit application" }).click();
  await expect(page.getByText("Application submitted successfully")).toBeVisible();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Download application receipt/ }).click();
  const receiptDownload = await downloadPromise;
  expect(receiptDownload.suggestedFilename()).toBe(`humansafety-application-${reference}.pdf`);
  const receiptPath = await receiptDownload.path();
  if (!receiptPath) throw new Error("The generated receipt download is unavailable.");
  const receiptBytes = await readFile(receiptPath);
  expect(receiptBytes.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  await page.getByRole("button", { name: "Check application" }).click();
  await expect(page.getByText("Under review")).toBeVisible();
  await expect(page.getByText("Riya Sharma")).toBeVisible();
  await expect(page.getByText("registration-certificate.pdf")).toBeVisible();

  const statusDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Download application details/ }).click();
  const statusDownload = await statusDownloadPromise;
  expect(statusDownload.suggestedFilename()).toBe(`humansafety-application-${reference}.pdf`);
  const statusPdfPath = await statusDownload.path();
  if (!statusPdfPath) throw new Error("The status-page PDF download is unavailable.");
  const statusPdfBytes = await readFile(statusPdfPath);
  expect(statusPdfBytes.subarray(0, 5).toString("ascii")).toBe("%PDF-");
});
