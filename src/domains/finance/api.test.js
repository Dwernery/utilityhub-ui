import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  addTargetPayment,
  copyPreviousMonthBalances,
  createTarget,
  createAccount,
  importBalances,
  updateImportMatch,
  updateTargetPayment,
  updateTransaction,
} from "./api";

// Capture what would be sent over the network instead of sending it.
const mockFetch = vi.fn();
beforeEach(() => {
  mockFetch.mockReset().mockResolvedValue({
    ok: true,
    status: 201,
    headers: { get: () => "application/json" },
    json: async () => ({
      id: 12,
      accountName: "Brokerage",
      accountType: "Investments",
      category: "ASSET",
    }),
  });
  globalThis.fetch = mockFetch;
});

const sentBody = () => JSON.parse(mockFetch.mock.calls[0][1].body);

describe("createAccount", () => {
  it("sends the account and its first balance in one POST", async () => {
    const created = await createAccount({
      accountName: "Brokerage",
      accountType: "Investments",
      category: "ASSET",
      initialBalance: { balance: 1234.56, date: "2026-11-01" },
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch.mock.calls[0][0]).toMatch(/\/api\/finance\/accounts$/);
    expect(mockFetch.mock.calls[0][1].method).toBe("POST");
    expect(sentBody()).toEqual({
      accountName: "Brokerage",
      accountType: "Investments",
      category: "ASSET",
      balance: 1234.56,
      balanceDate: "2026-11-01",
    });
    expect(created.id).toBe(12);
  });

  it("omits both balance fields when there is no initial balance", async () => {
    await createAccount({
      accountName: "Brokerage",
      accountType: "Investments",
      category: "ASSET",
    });

    expect(sentBody()).toEqual({
      accountName: "Brokerage",
      accountType: "Investments",
      category: "ASSET",
    });
  });
});

describe("copyPreviousMonthBalances", () => {
  it("POSTs to the month being filled, with no body", async () => {
    await copyPreviousMonthBalances("2026-11-01");

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch.mock.calls[0][0]).toMatch(
      /\/api\/finance\/balances\/2026-11-01\/copy-previous-month$/,
    );
    expect(mockFetch.mock.calls[0][1].method).toBe("POST");
    expect(mockFetch.mock.calls[0][1].body).toBeUndefined();
  });
});

describe("updateTransaction", () => {
  it("sends cash when it's given", async () => {
    await updateTransaction(5, "Gym", 45, false, true);

    expect(mockFetch.mock.calls[0][1].method).toBe("PUT");
    expect(sentBody()).toEqual({
      name: "Gym",
      amount: 45,
      paid: false,
      cash: true,
    });
  });

  it("leaves cash out when it isn't, so the server keeps it", async () => {
    await updateTransaction(5, "Gym", 45, true);

    expect(sentBody()).toEqual({ name: "Gym", amount: 45, paid: true });
  });
});

describe("importBalances", () => {
  it("PUTs every balance for the month in one request", async () => {
    await importBalances("2026-12-01", [
      { accountId: 1, balance: 10.5 },
      { accountId: 2, balance: 20 },
    ]);

    expect(mockFetch.mock.calls[0][0]).toMatch(
      /\/api\/finance\/balances\/2026-12-01$/,
    );
    expect(mockFetch.mock.calls[0][1].method).toBe("PUT");
    expect(sentBody()).toEqual({
      balances: [
        { accountId: 1, balance: 10.5 },
        { accountId: 2, balance: 20 },
      ],
    });
  });
});

describe("updateImportMatch", () => {
  it("sends null to clear the match", async () => {
    await updateImportMatch(3, "");
    expect(mockFetch.mock.calls[0][0]).toMatch(
      /\/api\/finance\/accounts\/3\/import-match$/,
    );
    expect(sentBody()).toEqual({ importMatch: null });
  });
});

describe("targets", () => {
  it("creates a target with one POST of its fields", async () => {
    const fields = {
      name: "Roth 2026",
      kind: "CONTRIBUTION",
      targetAmount: 7500,
      startDate: "2026-01-01",
      dueDate: "2027-04-15",
      notes: null,
    };
    await createTarget(fields);

    expect(mockFetch.mock.calls[0][0]).toMatch(/\/api\/finance\/targets$/);
    expect(mockFetch.mock.calls[0][1].method).toBe("POST");
    expect(sentBody()).toEqual(fields);
  });

  it("logs a payment under its target", async () => {
    await addTargetPayment(3, {
      paidOn: "2026-11-01",
      amount: 250,
      note: null,
    });

    expect(mockFetch.mock.calls[0][0]).toMatch(
      /\/api\/finance\/targets\/3\/payments$/,
    );
    expect(mockFetch.mock.calls[0][1].method).toBe("POST");
    expect(sentBody()).toEqual({
      paidOn: "2026-11-01",
      amount: 250,
      note: null,
    });
  });

  it("edits a payment with a PUT to its own URL", async () => {
    await updateTargetPayment(3, 9, {
      paidOn: "2026-11-02",
      amount: 260,
      note: "late",
    });

    expect(mockFetch.mock.calls[0][0]).toMatch(
      /\/api\/finance\/targets\/3\/payments\/9$/,
    );
    expect(mockFetch.mock.calls[0][1].method).toBe("PUT");
  });
});
