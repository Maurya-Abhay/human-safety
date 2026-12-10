
export type OrganizationApplicationPdfDetails = {
  organizationName: string;
  category: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  services: string[];
};

export type OrganizationApplicationPdfData = {
  reference: string;
  statusToken: string;
  submittedAt: string;
  updatedAt?: string;
  state?: string;
  message?: string | null;
  details: OrganizationApplicationPdfDetails;
  documents: string[];
};

const categoryLabels: Record<string, string> = {
  "hospital-clinic": "Hospital or clinic",
  ambulance: "Ambulance provider",
  "police-help-desk": "Police or help desk",
  "petrol-support": "Petrol or support point",
  other: "Other approved organization",
};

const stateLabels: Record<string, string> = {
  pending: "Submitted — awaiting review",
  "under-review": "Under review",
  "changes-requested": "More information requested",
  approved: "Approved and verified",
  rejected: "Not approved",
  suspended: "Suspended",
};

async function loadLightLogoAsPng() {
  const response = await fetch("/light-logo.webp");
  if (!response.ok) {
    throw new Error(`Unable to load the HumanSafety logo (${response.status}).`);
  }

  const bitmap = await createImageBitmap(await response.blob());
  try {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Unable to prepare the PDF logo image.");
    }

    ctx.clearRect(0, 0, size, size);
    const scale = Math.min(size / bitmap.width, size / bitmap.height);
    const drawW = bitmap.width * scale;
    const drawH = bitmap.height * scale;
    const offsetX = (size - drawW) / 2;
    const offsetY = (size - drawH) / 2;

    ctx.drawImage(bitmap, offsetX, offsetY, drawW, drawH);
    return canvas.toDataURL("image/png");
  } finally {
    bitmap.close();
  }
}

function cleanList(items: string[], fallback: string, maxItems = 10) {
  const normalized = items.map((item) => item.trim()).filter(Boolean);
  if (normalized.length === 0) return fallback;
  if (normalized.length <= maxItems) return normalized.join(", ");
  return `${normalized.slice(0, maxItems).join(", ")} (+${normalized.length - maxItems} more)`;
}

export async function downloadOrganizationApplicationPdf(
  application: OrganizationApplicationPdfData
) {
  const { details } = application;
  const statusUrl = `${window.location.origin}/organizations#application-status`;
  const logo = await loadLightLogoAsPng();

  const statusText =
    stateLabels[application.state ?? "pending"] ??
    application.state ??
    "Submitted — awaiting review";

  const categoryText = categoryLabels[details.category] ?? details.category;
  const servicesText = cleanList(details.services, "Not provided");
  const documentsText = cleanList(application.documents, "None attached");

  const detailRows: Array<[string, string]> = [
    ["Organization name", details.organizationName || "Not provided"],
    ["Organization category", categoryText],
    ["Authorized contact", details.contactName || "Not provided"],
    ["Contact phone", details.contactPhone || "Not provided"],
    ["Contact email", details.contactEmail || "Not provided"],
    ["Physical address", details.address || "Not provided"],
    ["Listed services", servicesText],
    ["Supporting documents", documentsText],
    ["Current status", statusText],
    ["Submitted on", application.submittedAt],
    ...(application.updatedAt
      ? [["Last updated", application.updatedAt] as [string, string]]
      : []),
    ...(application.message
      ? [["Reviewer note", application.message] as [string, string]]
      : []),
  ];

  // Loaded only when the person clicks download: pdfmake + fonts are ~1 MB gzip and must not ship with the page.
  const [{ addVirtualFileSystem, createPdf }, { default: pdfFonts }] = await Promise.all([import("pdfmake/build/pdfmake"), import("pdfmake/build/vfs_fonts")]);
  addVirtualFileSystem(pdfFonts);

  createPdf({
    pageSize: "A4",
    pageMargins: [38, 86, 38, 44],
    info: {
      title: "HumanSafety Organization Application Record",
      subject: `Application ${application.reference}`,
      author: "HumanSafety",
    },

    /* Top Header with Clean Logo & Document Type */
    header: {
      margin: [38, 20, 38, 0],
      stack: [
        {
          columns: [
            {
              width: 34,
              image: logo,
              fit: [32, 32],
              margin: [0, 1, 10, 0],
            },
            {
              width: "*",
              stack: [
                { text: "HumanSafety", style: "brandName" },
                {
                  text: "Consent-based safety for people, families, and communities.",
                  style: "brandSub",
                },
              ],
            },
            {
              width: "auto",
              stack: [
                {
                  text: "ORGANIZATION APPLICATION",
                  style: "docType",
                  alignment: "right",
                },
                {
                  text: "OFFICIAL SUBMISSION RECORD",
                  style: "docSubType",
                  alignment: "right",
                },
              ],
            },
          ],
        },
        {
          canvas: [
            {
              type: "line",
              x1: 0,
              y1: 8,
              x2: 519,
              y2: 8,
              lineWidth: 1.5,
              lineColor: "#0f766e",
            },
          ],
        },
      ],
    },

    content: [
      /* Title & Reference Banner */
      {
        columns: [
          {
            width: "*",
            stack: [
              { text: "Application record", style: "pageTitle" },
              {
                text: details.organizationName || "Organization",
                style: "orgSubtitle",
              },
            ],
          },
          {
            width: "auto",
            alignment: "right",
            stack: [
              { text: "APPLICATION STATUS", style: "tinyLabel" },
              { text: statusText, style: "statusBadgeText" },
            ],
          },
        ],
        margin: [0, 0, 0, 6],
      },

      {
        text: "This document records the details submitted to HumanSafety. Submission alone does not indicate verification, approval, or guaranteed emergency dispatch coverage.",
        style: "leadCopy",
        margin: [0, 0, 0, 12],
      },

      /* Key Credentials Block (Reference + One-Time Status Code) */
      {
        table: {
          widths: ["50%", "50%"],
          body: [
            [
              {
                stack: [
                  { text: "APPLICATION REFERENCE", style: "credLabel" },
                  { text: application.reference, style: "credValue" },
                ],
                fillColor: "#f0fdfa",
              },
              {
                stack: [
                  { text: "ONE-TIME STATUS CODE", style: "credLabel" },
                  { text: application.statusToken, style: "credValue" },
                ],
                fillColor: "#f0fdfa",
              },
            ],
          ],
        },
        layout: {
          hLineWidth: () => 0.8,
          vLineWidth: () => 0.8,
          hLineColor: () => "#99f6e4",
          vLineColor: () => "#99f6e4",
          paddingLeft: () => 11,
          paddingRight: () => 11,
          paddingTop: () => 8,
          paddingBottom: () => 8,
        },
        margin: [0, 0, 0, 14],
      },

      /* Structured Application Details Table */
      { text: "Submitted organization details", style: "sectionHeading" },
      {
        table: {
          widths: ["29%", "71%"],
          body: detailRows.map(([field, val], idx) => [
            {
              text: field,
              style: "fieldCell",
              fillColor: idx % 2 === 0 ? "#f1f5f9" : "#f8fafc",
            },
            {
              text: val,
              style: "valueCell",
              fillColor: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
            },
          ]),
        },
        layout: {
          hLineColor: () => "#cbd5e1",
          vLineColor: () => "#cbd5e1",
          hLineWidth: () => 0.65,
          vLineWidth: () => 0.65,
          paddingLeft: () => 10,
          paddingRight: () => 10,
          paddingTop: () => 6.5,
          paddingBottom: () => 6.5,
        },
        margin: [0, 0, 0, 14],
      },

      /* Declaration & Status Verification Box */
      { text: "Verification & status tracking", style: "sectionHeading" },
      {
        table: {
          widths: ["100%"],
          body: [
            [
              {
                stack: [
                  {
                    text: [
                      { text: "Applicant declaration: ", bold: true, color: "#0f172a" },
                      "The authorized representative confirms that the submitted organization information is accurate to the best of their knowledge.",
                    ],
                    style: "noteLine",
                  },
                  {
                    text: [
                      { text: "Track status online: ", bold: true, color: "#0f172a" },
                      "Open ",
                      {
                        text: "HumanSafety organization applications",
                        link: statusUrl,
                        color: "#0f766e",
                        bold: true,
                      },
                      " and enter both your application reference and one-time status code.",
                    ],
                    style: "noteLine",
                    margin: [0, 5, 0, 0],
                  },
                  {
                    text: "Security notice: Anyone holding both the reference and one-time status code can look up this application's status. Store this PDF privately.",
                    style: "securityLine",
                    margin: [0, 6, 0, 0],
                  },
                ],
                fillColor: "#fffbeb",
              },
            ],
          ],
        },
        layout: {
          hLineColor: () => "#fde68a",
          vLineColor: () => "#fde68a",
          hLineWidth: () => 0.8,
          vLineWidth: () => 0.8,
          paddingLeft: () => 11,
          paddingRight: () => 11,
          paddingTop: () => 8,
          paddingBottom: () => 8,
        },
      },
    ],

    defaultStyle: {
      font: "Roboto",
      fontSize: 9,
      color: "#334155",
      lineHeight: 1.28,
    },

    styles: {
      brandName: {
        fontSize: 15,
        bold: true,
        color: "#0f766e",
        characterSpacing: 0.2,
      },
      brandSub: {
        fontSize: 7.8,
        color: "#64748b",
        margin: [0, 1.5, 0, 0],
      },
      docType: {
        fontSize: 8.5,
        bold: true,
        color: "#0f172a",
      },
      docSubType: {
        fontSize: 7,
        bold: true,
        color: "#0f766e",
        margin: [0, 2, 0, 0],
      },
      pageTitle: {
        fontSize: 18,
        bold: true,
        color: "#0f172a",
      },
      orgSubtitle: {
        fontSize: 11,
        bold: true,
        color: "#0f766e",
        margin: [0, 2, 0, 0],
      },
      tinyLabel: {
        fontSize: 7,
        bold: true,
        color: "#64748b",
        characterSpacing: 0.5,
      },
      statusBadgeText: {
        fontSize: 8.8,
        bold: true,
        color: "#0f766e",
        margin: [0, 2, 0, 0],
      },
      leadCopy: {
        fontSize: 8.8,
        color: "#475569",
        lineHeight: 1.32,
      },
      credLabel: {
        fontSize: 7.2,
        bold: true,
        color: "#0f766e",
        characterSpacing: 0.4,
      },
      credValue: {
        fontSize: 9.8,
        bold: true,
        color: "#0f172a",
        margin: [0, 2.5, 0, 0],
      },
      sectionHeading: {
        fontSize: 10.2,
        bold: true,
        color: "#0f172a",
        margin: [0, 0, 0, 6],
      },
      fieldCell: {
        fontSize: 8.6,
        bold: true,
        color: "#1e293b",
      },
      valueCell: {
        fontSize: 8.6,
        color: "#334155",
      },
      noteLine: {
        fontSize: 8.5,
        color: "#334155",
        lineHeight: 1.3,
      },
      securityLine: {
        fontSize: 8.2,
        bold: true,
        color: "#9a3412",
        lineHeight: 1.28,
      },
    },

    footer: (currentPage, pageCount) => ({
      text: `HumanSafety · Organization Application Record · Page ${currentPage} of ${pageCount}`,
      alignment: "center",
      fontSize: 7.8,
      color: "#64748b",
      margin: [38, 12, 38, 0],
    }),
  }).download(`humansafety-application-${application.reference}.pdf`);
}