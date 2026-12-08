import { ResourcePage } from "@/components/admin/ResourcePage";

export default function Page() {
  return (
    <ResourcePage
      heading="VIP plans"
      tabs={[{ resource: "plans", title: "Plans" }]}
    />
  );
}