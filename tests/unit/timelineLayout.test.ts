import { assignTimelineColumns } from "@/utils/timelineLayout";

describe("assignTimelineColumns", () => {
  it("returns empty array for empty input", () => {
    expect(assignTimelineColumns([])).toEqual([]);
  });

  it("places non-overlapping events in column 0 with totalColumns 1", () => {
    const result = assignTimelineColumns([
      { id: "a", totalMinutes: 9 * 60 },
      { id: "b", totalMinutes: 10 * 60 },
      { id: "c", totalMinutes: 11 * 60 },
    ]);

    expect(
      result.map((r) => ({ id: r.id, c: r.column, n: r.totalColumns })),
    ).toEqual([
      { id: "a", c: 0, n: 1 },
      { id: "b", c: 0, n: 1 },
      { id: "c", c: 0, n: 1 },
    ]);
  });

  it("places directly overlapping events side-by-side", () => {
    const result = assignTimelineColumns([
      { id: "a", totalMinutes: 540 },
      { id: "b", totalMinutes: 555 },
      { id: "c", totalMinutes: 560 },
    ]);

    expect(
      result.map((r) => ({ id: r.id, c: r.column, n: r.totalColumns })),
    ).toEqual([
      { id: "a", c: 0, n: 3 },
      { id: "b", c: 1, n: 3 },
      { id: "c", c: 2, n: 3 },
    ]);
  });

  it("reuses freed columns and keeps consistent totalColumns across a transitive overlap cluster", () => {
    // a (9:00) overlaps b (9:15); b (9:15) overlaps c (9:35); a and c are 35m apart.
    // c can reuse column 0, and all three in the connected cluster share totalColumns = 2.
    const result = assignTimelineColumns([
      { id: "c", totalMinutes: 575 },
      { id: "a", totalMinutes: 540 },
      { id: "b", totalMinutes: 555 },
      { id: "d", totalMinutes: 700 },
    ]);

    expect(
      result.map((r) => ({ id: r.id, c: r.column, n: r.totalColumns })),
    ).toEqual([
      { id: "a", c: 0, n: 2 },
      { id: "b", c: 1, n: 2 },
      { id: "c", c: 0, n: 2 },
      { id: "d", c: 0, n: 1 },
    ]);
  });

  it("does not mutate the caller's input array", () => {
    const input = [
      { id: "late", totalMinutes: 600 },
      { id: "early", totalMinutes: 500 },
    ];
    const snapshot = [...input];
    assignTimelineColumns(input);
    expect(input).toEqual(snapshot);
  });
});
