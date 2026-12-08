import { ResourcePage } from "@/components/admin/ResourcePage";

export default function Page() {
  return (
    <ResourcePage
      heading="Emergencies"
      tabs={[{ resource: "emergencies", title: "Emergencies" }]}
    />
  );
}