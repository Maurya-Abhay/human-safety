import { ResourcePage } from "@/components/admin/ResourcePage";

export default function SecurityPage() {
  return (
    <ResourcePage
      heading="Security"
      tabs={[{ resource: "security-events", title: "Events" }]}
    />
  );
}