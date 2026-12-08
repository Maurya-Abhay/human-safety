import { ResourcePage } from "@/components/admin/ResourcePage";

export default function Page() {
  return (
    <ResourcePage
      heading="Support"
      tabs={[
        { resource: "support-tickets", title: "Tickets" },
        { resource: "contact-messages", title: "Inbox" },
      ]}
    />
  );
}