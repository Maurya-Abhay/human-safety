import { ResourcePage } from "@/components/admin/ResourcePage";

export default function Page() {
  return (
    <ResourcePage
      heading="Incidents"
      tabs={[{ resource: "incidents", title: "Reports" }]}
    />
  );
}