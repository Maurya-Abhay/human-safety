import { StaffDetailManager } from "@/components/admin/StaffDetailManager";

export default async function StaffDetailPage({ params }: { params: Promise<{ staffId: string }> }) {
  const { staffId } = await params;
  return <StaffDetailManager staffId={staffId} />;
}
