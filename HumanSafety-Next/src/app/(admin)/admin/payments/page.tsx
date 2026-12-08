import { ResourcePage } from "@/components/admin/ResourcePage";

export default function Page() {
  return (
    <ResourcePage
      heading="Payments"
      tabs={[
        { resource: "payments", title: "Payments" },
        { resource: "subscriptions", title: "Subscriptions" },
      ]}
    />
  );
}