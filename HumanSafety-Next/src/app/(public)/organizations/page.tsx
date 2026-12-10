
import type { Metadata } from "next";
import {
  Bullets,
  Callout,
  Cards,
  Page,
  Section,
  Steps,
} from "@/components/public/ui";
import { OrganizationApplicationForm } from "@/components/public/OrganizationApplicationForm";
import { OrganizationApplicationStatusForm } from "@/components/public/OrganizationApplicationStatusForm";

export const metadata: Metadata = {
  title: "Organizations",
  description:
    "Apply to have your hospital, clinic, ambulance service, police or help desk, or support organization reviewed for the HumanSafety network.",
};

export default function OrganizationsPage() {
  return (
    <Page
      eyebrow="For organizations"
      title="Join the HumanSafety network"
      description="Connect your organization with people who may need support. Apply for review, get verified and receive requests based on user consent."
      actions={{
        primary: { label: "Apply now", href: "#apply" },
        secondary: {
          label: "Check application status",
          href: "#status",
        },
      }}
    >
      {/* Organization categories */}
      <Section
        id="who"
        title="Who can join the network?"
        intro="We welcome organizations that provide genuine public, medical or community support."
      >
        <Cards
          cols={4}
          items={[
            {
              title: "Hospitals & clinics",
              text: "Medical facilities providing emergency and healthcare services.",
            },
            {
              title: "Ambulance services",
              text: "Emergency transport and patient assistance providers.",
            },
            {
              title: "Police & help desks",
              text: "Public safety, women’s support and citizen assistance desks.",
            },
            {
              title: "Support organizations",
              text: "Verified community support points and other help providers.",
            },
          ]}
        />
      </Section>

      {/* Benefits */}
      <Section id="benefits" title="What your organization receives" subtle>
        <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Network benefits
            </h3>

            <div className="mt-4">
              <Bullets
                items={[
                  "A verified listing in the public emergency directory.",
                  "Organization profile with contact details and available services.",
                  "Requests from users who explicitly allow your organization category.",
                  "Access to an organization workspace for managing requests.",
                  "Ability to accept, decline or update request status.",
                ]}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-5 dark:border-blue-900/50 dark:bg-blue-950/20">
            <span className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-300">
              Privacy by design
            </span>

            <h3 className="mt-2 text-lg font-semibold text-slate-900 dark:text-white">
              You receive only permitted information
            </h3>

            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
              Requests are shared according to the user's selected
              organization type, radius and permissions. User consent
              determines what information is shared.
            </p>
          </div>
        </div>
      </Section>

      {/* Verification process */}
      <Section
        id="how"
        title="How verification works"
        intro="Every application follows a review process before an organization can appear as verified."
      >
        <Steps
          items={[
            {
              title: "Submit application",
              text: "Provide organization details, contact information and supporting documents. Verify your contact phone.",
            },
            {
              title: "Document review",
              text: "Our team checks your submitted information and documents. Additional clarification may be requested.",
            },
            {
              title: "Review decision",
              text: "Your application may be approved, returned for changes or rejected.",
            },
          ]}
        />
      </Section>

      {/* Requirements */}
      <Section id="before" title="Prepare before applying" subtle>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-semibold text-slate-900 dark:text-white">
              Application checklist
            </h3>

            <div className="mt-3">
              <Bullets
                items={[
                  "Official organization name and category",
                  "Complete organization address",
                  "Services and facilities offered",
                  "Authorized contact person's details",
                  "Working email and phone number",
                  "Supporting verification documents",
                  "Required declarations",
                ]}
              />
            </div>
          </div>

          <Callout title="Organization responsibility">
            <p>
              Keep your contact information, services and availability
              accurate. Respond to requests honestly and update their
              status when necessary.
            </p>
            <p>
              Verification does not guarantee service availability.
              HumanSafety does not dispatch emergency services.
            </p>
          </Callout>
        </div>
      </Section>

      {/* Application status */}
      <Section id="status" title="Track your application">
        <p className="mb-5 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">
          Already applied? Check your organization's application status
          using the details requested in the form.
        </p>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <OrganizationApplicationStatusForm />
        </div>
      </Section>

      {/* Application form */}
      <Section id="apply" title="Apply to join the network" subtle>
        <p className="mb-5 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">
          Complete the application below. Our team will review your
          organization's information before making a verification decision.
        </p>

        <div className="rounded-2xl border border-blue-200 bg-white p-4 shadow-sm sm:p-6 dark:border-blue-900/50 dark:bg-slate-900">
          <OrganizationApplicationForm />
        </div>
      </Section>
    </Page>
  );
}
