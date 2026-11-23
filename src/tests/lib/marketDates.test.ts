import { describe, it, expect } from "vitest";
import {
  formatMarketDate,
  formatTimeRange,
  marketDay,
  sortMarketDates,
  todayISO,
  type MarketDate,
} from "../../lib/marketDates";

const market = (overrides: Partial<MarketDate>): MarketDate => ({
  id: "1",
  name: "Market",
  date: "2026-12-05",
  startTime: "09:00",
  endTime: "14:00",
  location: "Town square",
  ...overrides,
});

describe("market dates", () => {
  it("gives today's date in local time", () => {
    expect(todayISO(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
  });

  it("formats the date block", () => {
    expect(marketDay("2026-12-05")).toEqual({
      weekday: "Sat",
      month: "Dec",
      day: "5",
    });
  });

  it("adds the year only when it isn't this year", () => {
    const now = new Date(2026, 10, 22);

    expect(formatMarketDate("2026-12-05", now)).toBe("Saturday, December 5");
    expect(formatMarketDate("2027-01-09", now)).toBe(
      "Saturday, January 9, 2027"
    );
  });

  it("formats the times that are known", () => {
    expect(formatTimeRange("09:00", "14:30")).toBe("9:00 AM – 2:30 PM");
    expect(formatTimeRange("09:00")).toBe("Starts at 9:00 AM");
    expect(formatTimeRange(undefined, "14:30")).toBe("Until 2:30 PM");
    expect(formatTimeRange()).toBeNull();
  });

  it("sorts by date, then start time, with unknown times last", () => {
    const sorted = sortMarketDates([
      market({ id: "d", date: "2026-12-12" }),
      market({ id: "c", date: "2026-12-05", startTime: undefined }),
      market({ id: "b", date: "2026-12-05", startTime: "13:00" }),
      market({ id: "a", date: "2026-12-05", startTime: "08:00" }),
    ]);

    expect(sorted.map((m) => m.id)).toEqual(["a", "b", "c", "d"]);
  });
});
