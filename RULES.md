# Offcut • one roll, one mark

Use this pack when a customer asks whether a single printed roll can cover
a set of full-width wall drops. Give the shop a checkable placement or the
extra *patterned* length a hypothetical continuation would require.

## Intake

Record integer millimetres along the print direction. Use the numbered
start of the roll as zero, including the pattern origin. Require a measured
repeat, each panel's finished cut length including trim, and its required
start phase. Ask for any missing value. Never infer phase from cutting order.
A and C might be adjacent on the cutting table and far apart on the wall.

## Pattern registration

A start s is eligible exactly when s modulo repeat equals the panel's phase.
The next eligible start at or after position t is
t + ((phase - (t modulo repeat) + repeat) modulo repeat).
Never turn a panel end for end. One panel is one uninterrupted drop.
A cut consumes zero extra length in this paper model.

## Marked interval

Panel and defect intervals include the left boundary and exclude the right.
For defect [a,b), a panel may end at a or start at b. Otherwise any positive
overlap rejects the placement. On overlap, resume at the first eligible
pattern start at or after b. Recompute that start rather than merely adding
the width of the defect.

## Decision

Try alternative panel orders. Keeping only the earliest end per subset is
exact because unused paper may be skipped and all phases are absolute.
Check that every requested ID appears once, every start meets its phase,
intervals are disjoint and clear of the mark, and the final end is within
the roll. Report the ordered intervals, the end and the signed margin.
A negative margin describes an infeasible layout, never a cutting ticket.

If a boundary has uncertainty, test the union of all possible marked
intervals for one plan that works across the range. A nominal fit alone
does not justify releasing the job. Remeasure or replan if the union fails.

## Pattern ledger • synthetic mural M5

The following input is the complete measured job. The IDs follow the wall
from left to right. The mark is 90 mm wide. Compare the nominal result
with a mark shifted one millimetre toward zero, and with a ±1 mm tolerance.

```json
{"length":10000,"repeat":320,"defect":[3700,3790],"panels":[{"id":"A","length":1980,"phase":0},{"id":"B","length":1940,"phase":160},{"id":"C","length":1960,"phase":0},{"id":"D","length":1740,"phase":160},{"id":"E","length":1780,"phase":0}]}
```

This single-roll model excludes joins, missing widths, reverse hanging,
stretch, variable repeats, multiple rolls and real-world tolerance estimates.
For other stock or patterns, obtain the relevant measurements first.
