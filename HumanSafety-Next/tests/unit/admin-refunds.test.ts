import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  providerRefund: vi.fn(),
  refundState: "pending" as "pending" | "processed",
  refundUpdate: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ env: { RAZORPAY_KEY_ID: "test-key", RAZORPAY_KEY_SECRET: "test-secret" } }));
vi.mock("razorpay", () => ({
  default: class {
    payments = { refund: mocks.providerRefund };
  },
}));
vi.mock("@/server/db/models", () => ({
  Payment: {
    findById: () => ({ select: () => ({ lean: async () => ({ razorpayPaymentId: "pay-provider-id", amountPaise: 100, status: "paid" }) }) }),
  },
  Refund: {
    findOneAndUpdate: async () => ({ _id: "refund-1", paymentId: "payment-1", amountPaise: 100 }),
    find: () => ({ select: () => ({ lean: async () => [] }) }),
    updateOne: mocks.refundUpdate,
    findById: () => ({ select: () => ({ lean: async () => ({ state: mocks.refundState }) }) }),
  },
}));

import { processRefund } from "@/server/admin/refunds";
import type { ActionCtx } from "@/server/admin/engine";

describe("processRefund", () => {
  beforeEach(() => {
    mocks.refundState = "pending";
    mocks.providerRefund.mockReset();
    mocks.refundUpdate.mockReset();
    mocks.refundUpdate.mockImplementation(async (_filter, update) => {
      if (mocks.refundState !== "pending") return { matchedCount: 0 };
      if (update.$set.state) mocks.refundState = update.$set.state;
      return { matchedCount: 1 };
    });
  });

  it("does not overwrite a completed webhook state with a stale provider response", async () => {
    mocks.providerRefund.mockImplementation(async () => {
      mocks.refundState = "processed";
      return { status: "pending", id: "provider-refund-id" };
    });

    const ctx: ActionCtx = {
      doc: {},
      id: "refund-1",
      staffId: "staff-1",
      reason: "Customer request",
      input: { amountPaise: 100 },
    };

    await expect(processRefund(ctx)).resolves.toEqual({
      state: "processed",
      providerRefundId: "provider-refund-id",
    });
    expect(mocks.refundUpdate).toHaveBeenCalledWith(
      { _id: "refund-1", state: "pending" },
      { $set: { razorpayRefundId: "provider-refund-id", amountPaise: 100 } },
    );
    expect(mocks.refundState).toBe("processed");
  });
});
