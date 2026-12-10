import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";

const envPath = path.resolve(process.cwd(), ".env.local");
async function setupEthereal() {
  const account = await nodemailer.createTestAccount();
  const transporter = nodemailer.createTransport({
    host: "smtp.ethereal.email",
    port: 587,
    secure: false,
    auth: { user: account.user, pass: account.pass },
  });
  const sent = await transporter.sendMail({
    from: `HumanSafety <${account.user}>`,
    to: account.user,
    subject: "HumanSafety Ethereal setup test",
    text: "Ethereal email testing is configured. This is a sandbox message; it was not delivered to a real mailbox.",
    html: "<p>Ethereal email testing is configured. This is a sandbox message; it was not delivered to a real mailbox.</p>",
  });
  const previewUrl = nodemailer.getTestMessageUrl(sent);
  if (!previewUrl) throw new Error("Ethereal accepted the test message but did not return a preview link.");

  const settings: Record<string, string> = {
    EMAIL_PROVIDER: "ethereal",
    ETHEREAL_USER: account.user,
    ETHEREAL_PASSWORD: account.pass,
    ETHEREAL_FROM_EMAIL: `HumanSafety <${account.user}>`,
  };

  let existing = "";
  try {
    existing = await readFile(envPath, "utf8");
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) throw error;
  }

  const lines = existing.split(/\r?\n/);
  for (const [key, value] of Object.entries(settings)) {
    const matcher = new RegExp(`^${key}=`);
    const indexes = lines.flatMap((line, index) => matcher.test(line) ? [index] : []);
    const setting = `${key}=${JSON.stringify(value)}`;
    if (indexes.length) {
      lines[indexes[0]] = setting;
      for (const index of indexes.slice(1).reverse()) lines.splice(index, 1);
    } else {
      lines.push(setting);
    }
  }

  await writeFile(envPath, `${lines.join("\n").replace(/\n+$/, "")}\n`, "utf8");
  console.info("Ethereal test inbox configured in .env.local. Credentials were not printed.");
  console.info("Open this sandbox test email:", previewUrl);
  console.info("Restart the backend to load Ethereal for app email flows.");
}

void setupEthereal().catch((error: unknown) => {
  const code = error && typeof error === "object" && "code" in error && typeof error.code === "string" && /^[a-z0-9_-]{1,40}$/i.test(error.code)
    ? ` (${error.code})`
    : "";
  console.error("Ethereal test inbox setup failed:", error instanceof Error ? error.name : "unknown error", code);
  process.exitCode = 1;
});
