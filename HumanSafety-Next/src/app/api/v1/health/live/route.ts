import { success } from "@/lib/http";

export async function GET() {
  return success({ status: "live" });
}
