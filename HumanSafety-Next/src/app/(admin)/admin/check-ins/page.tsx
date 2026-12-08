import { ResourcePage } from "@/components/admin/ResourcePage";

export default function Page() {
  return (
    <ResourcePage
      heading="Check-ins"
      tabs={[{ resource: "check-ins", title: "Check-ins" }]}
    />
  );
}