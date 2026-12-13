import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ETERNAL_LEGENDS_BANNER_ID,
  ETERNAL_LEGENDS_ROTATION_GROUPS,
  getFeaturedUrIds,
  getRotationInfo,
  isEternalLegendsBanner,
} from "./banner-rotation.ts";

const GROUP_A = [...ETERNAL_LEGENDS_ROTATION_GROUPS[0]];
const GROUP_B = [...ETERNAL_LEGENDS_ROTATION_GROUPS[1]];
const GROUP_C = [...ETERNAL_LEGENDS_ROTATION_GROUPS[2]];

describe("banner-rotation (Eternal Legends 3-day WIB calendar rotation)", () => {
  it("mengidentifikasi banner-eternal-legends dengan benar", () => {
    assert.equal(isEternalLegendsBanner(ETERNAL_LEGENDS_BANNER_ID), true);
    assert.equal(isEternalLegendsBanner("banner-eternal-legends"), true);
    assert.equal(isEternalLegendsBanner("banner-event-christmas-2026"), false);
    assert.equal(isEternalLegendsBanner(null), false);
    assert.equal(isEternalLegendsBanner(undefined), false);
  });

  it("2026-12-13 WIB (anchor hari ke-1) berada di Grup A", () => {
    const now = new Date("2026-12-13T00:00:00+07:00");
    const info = getRotationInfo(now);
    assert.equal(info.groupIndex, 0);
    assert.equal(info.groupLabel, "A");
    assert.deepEqual(info.featuredIds, GROUP_A);
    assert.deepEqual(getFeaturedUrIds(now), GROUP_A);
    assert.equal(info.nextRotationWibDateKey, "2026-12-16");
    assert.equal(
      info.nextRotationDate.toISOString(),
      "2026-12-15T17:00:00.000Z"
    );
  });

  it("2026-12-15 WIB (hari ke-3) masih berada di Grup A", () => {
    const noonWib = new Date("2026-12-15T12:00:00+07:00");
    const endOfDayWib = new Date("2026-12-15T23:59:59+07:00");

    assert.equal(getRotationInfo(noonWib).groupIndex, 0);
    assert.deepEqual(getFeaturedUrIds(noonWib), GROUP_A);

    assert.equal(getRotationInfo(endOfDayWib).groupIndex, 0);
    assert.deepEqual(getFeaturedUrIds(endOfDayWib), GROUP_A);
    assert.equal(getRotationInfo(endOfDayWib).nextRotationWibDateKey, "2026-12-16");
  });

  it("2026-12-16 WIB berganti ke Grup B", () => {
    const now = new Date("2026-12-16T10:00:00+07:00");
    const info = getRotationInfo(now);
    assert.equal(info.groupIndex, 1);
    assert.equal(info.groupLabel, "B");
    assert.deepEqual(info.featuredIds, GROUP_B);
    assert.deepEqual(getFeaturedUrIds(now), GROUP_B);
    assert.equal(info.nextRotationWibDateKey, "2026-12-19");
  });

  it("2026-12-19 WIB berganti ke Grup C", () => {
    const now = new Date("2026-12-19T00:00:00+07:00");
    const info = getRotationInfo(now);
    assert.equal(info.groupIndex, 2);
    assert.equal(info.groupLabel, "C");
    assert.deepEqual(info.featuredIds, GROUP_C);
    assert.deepEqual(getFeaturedUrIds(now), GROUP_C);
    assert.equal(info.nextRotationWibDateKey, "2026-12-22");
  });

  it("2026-12-22 WIB kembali berputar ke Grup A", () => {
    const now = new Date("2026-12-22T09:30:00+07:00");
    const info = getRotationInfo(now);
    assert.equal(info.groupIndex, 0);
    assert.equal(info.groupLabel, "A");
    assert.deepEqual(info.featuredIds, GROUP_A);
    assert.deepEqual(getFeaturedUrIds(now), GROUP_A);
    assert.equal(info.nextRotationWibDateKey, "2026-12-25");
  });

  it("menghormati batas hari kalender WIB (2026-12-15T17:30:00Z = 16 Des 00:30 WIB adalah Grup B)", () => {
    const beforeWibMidnight = new Date("2026-12-15T16:59:59.999Z"); // 23:59:59.999 WIB
    const exactWibMidnight = new Date("2026-12-15T17:00:00.000Z"); // 00:00:00.000 WIB (16 Des)
    const afterWibMidnight = new Date("2026-12-15T17:30:00.000Z"); // 00:30:00.000 WIB (16 Des)

    assert.equal(getRotationInfo(beforeWibMidnight).groupIndex, 0);
    assert.deepEqual(getFeaturedUrIds(beforeWibMidnight), GROUP_A);

    assert.equal(getRotationInfo(exactWibMidnight).groupIndex, 1);
    assert.deepEqual(getFeaturedUrIds(exactWibMidnight), GROUP_B);

    assert.equal(getRotationInfo(afterWibMidnight).groupIndex, 1);
    assert.deepEqual(getFeaturedUrIds(afterWibMidnight), GROUP_B);
  });

  it("memakai hari kalender WIB (bukan 72 jam dari jam mulai anchor)", () => {
    // Jika anchor diuji di jam 23:00 WIB pada 15 Des, 1 jam kemudian (16 Des 00:00 WIB) tetap harus pindah ke Grup B
    const lateDay3 = new Date("2026-12-15T23:00:00+07:00");
    const earlyDay4 = new Date("2026-12-16T00:01:00+07:00");

    assert.equal(getRotationInfo(lateDay3).groupIndex, 0);
    assert.equal(getRotationInfo(earlyDay4).groupIndex, 1);
  });
});
