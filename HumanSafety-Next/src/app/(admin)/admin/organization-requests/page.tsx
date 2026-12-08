import { ResourcePage } from "@/components/admin/ResourcePage";

export default function Page() {
  return (
    <ResourcePage
      heading="Requests"
      tabs={[{ resource: "organization-requests", title: "Requests" }]}
    />
  );
}