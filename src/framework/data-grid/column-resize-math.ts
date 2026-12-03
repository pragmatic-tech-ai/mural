import { GridLength, GridUnitType } from '../../basic/panels/grid.js';

// Inputs for a single pairwise column resize. startA/startB are the two
// columns' current rendered pixel widths; lenA/lenB their current GridLengths
// (unit types drive the commit policy); delta is the signed on-screen move of
// the boundary (positive grows A, shrinks B); min/max are each column's bounds.
export interface ColumnResizeInput
{
    readonly startA: number;
    readonly startB: number;
    readonly lenA:   GridLength;
    readonly lenB:   GridLength;
    readonly delta:  number;
    readonly minA:   number;
    readonly maxA:   number;
    readonly minB:   number;
    readonly maxB:   number;
}

// The resolved GridLengths to write back to the two columns.
export interface ColumnResizePair
{
    readonly lengthA: GridLength;
    readonly lengthB: GridLength;
}

// Which column of the pair a length computation is solving for.
enum PairSide
{
    A = 'A',
    B = 'B',
}

// Pairwise column-resize arithmetic, lifted from the layout-Grid GridSplitter
// so the DataGrid gripper and the splitter share one set of rules:
//   * clamp against BOTH columns' [Min, Max]; re-derive the effective delta
//     from whichever side clamps harder, so neither neighbour is pushed past
//     a bound;
//   * both tracks Star  → preserve the Star-sum, redistribute by new ratio;
//   * both tracks Pixel → write pixel values;
//   * Auto / mixed       → commit both to Pixel.
// Pure: no DP reads, no Visual access.
export class ColumnResizeMath
{
    public static Resolve(input: ColumnResizeInput): ColumnResizePair
    {
        const effectiveDelta = ColumnResizeMath.EffectiveDelta(input);
        const newA = input.startA + effectiveDelta;
        const newB = input.startB - effectiveDelta;
        return {
            lengthA: ColumnResizeMath.LengthFor(input.lenA, input.lenB, newA, newB, PairSide.A),
            lengthB: ColumnResizeMath.LengthFor(input.lenA, input.lenB, newA, newB, PairSide.B),
        };
    }

    // Clamp startA+delta / startB-delta to each column's bounds, then take the
    // smaller-magnitude of the two implied deltas so both sides stay legal.
    private static EffectiveDelta(input: ColumnResizeInput): number
    {
        const clampedA = Math.max(input.minA, Math.min(input.maxA, input.startA + input.delta));
        const clampedB = Math.max(input.minB, Math.min(input.maxB, input.startB - input.delta));
        const dA = clampedA - input.startA;
        const dB = input.startB - clampedB;
        return Math.abs(dA) < Math.abs(dB) ? dA : dB;
    }

    private static LengthFor(
        lenA: GridLength, lenB: GridLength,
        newA: number, newB: number,
        side: PairSide,
    ): GridLength
    {
        if (lenA.UnitType === GridUnitType.Star && lenB.UnitType === GridUnitType.Star)
        {
            const total = newA + newB;
            if (total <= 0) return new GridLength(0, GridUnitType.Star);
            const starSum = lenA.Value + lenB.Value;
            const ratio = side === PairSide.A ? newA / total : newB / total;
            return new GridLength(starSum * ratio, GridUnitType.Star);
        }
        return new GridLength(side === PairSide.A ? newA : newB, GridUnitType.Pixel);
    }
}
