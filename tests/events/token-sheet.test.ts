import { describe, expect, it } from "vitest";
import { tokenSheetLayout, type PrintableToken } from "@/lib/events/tokens";
import type { TokenKind } from "@/lib/events/token-kinds";

const token = (slipNo: string, kind: TokenKind, person: number, people: number): PrintableToken => ({
  id: `${slipNo}-${kind}-${person}`,
  kind,
  person,
  people,
  name: slipNo,
  batch: 2001,
  slipNo,
  qrDataUrl: "",
});

/** The order tokensForPrint gives: per registration, each kind's people in turn, then the kit. */
function printed(slipNo: string, people: number): PrintableToken[] {
  const out: PrintableToken[] = [];
  for (const kind of ["BREAKFAST", "LUNCH", "DINNER"] as const) for (let p = 1; p <= people; p++) out.push(token(slipNo, kind, p, people));
  out.push(token(slipNo, "KIT", 1, people));
  return out;
}

describe("token sheets for handing over", () => {
  it("puts each person's breakfast, lunch and dinner on one row, people in order, and the kits apart", () => {
    const { mealRows, kits } = tokenSheetLayout([...printed("SSG-A", 3), ...printed("SSG-B", 1)]);
    expect(mealRows.map((row) => row.map((t) => t && `${t.slipNo} ${t.kind} ${t.person}`))).toEqual([
      ["SSG-A BREAKFAST 1", "SSG-A LUNCH 1", "SSG-A DINNER 1"],
      ["SSG-A BREAKFAST 2", "SSG-A LUNCH 2", "SSG-A DINNER 2"],
      ["SSG-A BREAKFAST 3", "SSG-A LUNCH 3", "SSG-A DINNER 3"],
      ["SSG-B BREAKFAST 1", "SSG-B LUNCH 1", "SSG-B DINNER 1"],
    ]);
    expect(kits.map((t) => t.slipNo)).toEqual(["SSG-A", "SSG-B"]);
  });

  it("leaves a meal's place empty when a person has no token for it, so the columns stay aligned", () => {
    const { mealRows } = tokenSheetLayout([token("SSG-C", "BREAKFAST", 1, 1), token("SSG-C", "DINNER", 1, 1)]);
    expect(mealRows).toHaveLength(1);
    expect(mealRows[0].map((t) => t?.kind ?? null)).toEqual(["BREAKFAST", null, "DINNER"]);
  });
});
