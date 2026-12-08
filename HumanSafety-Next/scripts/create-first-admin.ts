import "dotenv/config";
import { connectDb } from "../src/server/db/mongoose";
import { StaffAccount } from "../src/server/db/models";
import { hashPassword } from "../src/server/auth/password";

async function main() {
  if (!process.env.ADMIN_BOOTSTRAP_SECRET || process.env.ADMIN_BOOTSTRAP_SECRET !== process.env.ADMIN_BOOTSTRAP_SECRET_INPUT) {
    throw new Error("Set ADMIN_BOOTSTRAP_SECRET_INPUT to authorize first-admin creation.");
  }
  const email = process.env.ADMIN_BOOTSTRAP_EMAIL;
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;
  if (!email || !password) throw new Error("ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD are required.");
  await connectDb();
  if (await StaffAccount.exists({ role: "Administrator" })) throw new Error("An Administrator already exists. Bootstrap is disabled; create staff from the Admin Console.");
  const existing = await StaffAccount.findOne({ email: email.toLowerCase() });
  if (existing) throw new Error("A staff account already exists with that email.");
  await StaffAccount.create({ email, name: "Initial Administrator", passwordHash: await hashPassword(password), role: "Administrator", permissions: [], mfaRequired: true, mfaEnabled: false });
  console.log("First Administrator account created.");
  process.exit(0);
}
main();
