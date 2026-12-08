import { ResourcePage } from "@/components/admin/ResourcePage";

export default function Page() {
  return (
    <ResourcePage
      heading="AI activity"
      tabs={[{ resource: "ai-activity", title: "Activity" }]}
    />
  );
}