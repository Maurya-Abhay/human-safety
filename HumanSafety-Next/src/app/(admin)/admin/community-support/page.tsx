import { ResourcePage } from "@/components/admin/ResourcePage";

export default function Page() {
  return (
    <ResourcePage
      heading="Community support"
      tabs={[
        { resource: "peer-support-reports", title: "Reports" },
        { resource: "peer-support-requests", title: "Requests" },
        { resource: "peer-supporters", title: "Supporters" },
        { resource: "peer-support-blocks", title: "Blocks" },
      ]}
    />
  );
}
