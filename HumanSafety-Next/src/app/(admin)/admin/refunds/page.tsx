import { ResourcePage } from "@/components/admin/ResourcePage";

export default function Page() {
  return (
    <ResourcePage
      heading="Refunds"
      tabs={[{ resource: "refunds", title: "Refunds" }]}
    />
  );
}