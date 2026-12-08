import { success } from "@/lib/http";
import { getPublicPlan } from "@/server/public-plan";

export async function GET() {
  const plan = await getPublicPlan();
  return success({ free: { enabled: true }, vip: plan ? { enabled: true, ...plan } : { enabled: false } });
}
