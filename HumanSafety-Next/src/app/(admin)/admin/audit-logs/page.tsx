import { ResourcePage } from "@/components/admin/ResourcePage";

export default function Page() {
  return (
    <ResourcePage
      heading="Audit log"
      tabs={[{ resource: "audit-logs", title: "Audit log" }]}
    />
  );
}