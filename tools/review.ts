import { country, period, Series } from "../src/engine";
// Review cues only. Keep source measurements even when the relative change is large.
export function reviewChanges(series: Series[]) {
  return series.flatMap((s) =>
    Object.entries(s.rows).flatMap(([cc, values]) =>
      values.flatMap((b, j) => {
        const a = values[j - 1];
        if (
          a == null ||
          b == null ||
          a === b ||
          Math.max(a, b) < 2 * Math.min(a, b)
        )
          return [];
        return [
          {
            series: s.id,
            cc,
            country: country(cc),
            from: period(s, j - 1),
            to: period(s, j),
            a,
            b,
            unit: s.unit,
            source: s.source,
          },
        ];
      }),
    ),
  );
}
