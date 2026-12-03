import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { GridLength, GridUnitType } from '../../../basic/panels/grid.js';
import { ColumnResizeMath } from '../column-resize-math.js';

const px   = (n: number): GridLength => new GridLength(n, GridUnitType.Pixel);
const star = (n: number): GridLength => new GridLength(n, GridUnitType.Star);
const open = { minA: 0, maxA: Number.POSITIVE_INFINITY, minB: 0, maxB: Number.POSITIVE_INFINITY };

describe('ColumnResizeMath.Resolve', () =>
{
    test('pixel pair: delta moves both, sum preserved', () =>
    {
        const r = ColumnResizeMath.Resolve({ startA: 100, startB: 100, lenA: px(100), lenB: px(100), delta: 30, ...open });
        assert.equal(r.lengthA.UnitType, GridUnitType.Pixel);
        assert.equal(r.lengthA.Value, 130);
        assert.equal(r.lengthB.Value, 70);
    });

    test('right MinWidth clamps the whole drag', () =>
    {
        const r = ColumnResizeMath.Resolve({ startA: 100, startB: 100, lenA: px(100), lenB: px(100), delta: 90, minA: 0, maxA: Number.POSITIVE_INFINITY, minB: 40, maxB: Number.POSITIVE_INFINITY });
        assert.equal(r.lengthA.Value, 160);
        assert.equal(r.lengthB.Value, 40);
    });

    test('left MaxWidth clamps the whole drag', () =>
    {
        const r = ColumnResizeMath.Resolve({ startA: 100, startB: 100, lenA: px(100), lenB: px(100), delta: 90, minA: 0, maxA: 150, minB: 0, maxB: Number.POSITIVE_INFINITY });
        assert.equal(r.lengthA.Value, 150);
        assert.equal(r.lengthB.Value, 50);
    });

    test('star pair stays star with sum preserved', () =>
    {
        const r = ColumnResizeMath.Resolve({ startA: 100, startB: 100, lenA: star(1), lenB: star(1), delta: 50, ...open });
        assert.equal(r.lengthA.UnitType, GridUnitType.Star);
        assert.equal(r.lengthB.UnitType, GridUnitType.Star);
        assert.ok(Math.abs((r.lengthA.Value + r.lengthB.Value) - 2) < 1e-9);
        assert.ok(Math.abs(r.lengthA.Value - 1.5) < 1e-9);
    });

    test('mixed pixel+star commits both to pixel', () =>
    {
        const r = ColumnResizeMath.Resolve({ startA: 100, startB: 100, lenA: px(100), lenB: star(1), delta: 20, ...open });
        assert.equal(r.lengthA.UnitType, GridUnitType.Pixel);
        assert.equal(r.lengthB.UnitType, GridUnitType.Pixel);
        assert.equal(r.lengthA.Value, 120);
        assert.equal(r.lengthB.Value, 80);
    });
});
