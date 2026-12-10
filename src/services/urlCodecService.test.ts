// Tests for the share link codec: `encodePlannerStateToQuery` and
// `decodePlannerStateFromQuery`, including legacy share links written before
// 2026-03-01 that must keep decoding (docs/adr/0001).
import { describe, expect, it } from "vitest";
import {
  decodePlannerStateFromQuery,
  encodePlannerStateToQuery,
  isLegacyUrlFormat,
  type PlannerState,
} from "./urlCodecService";
import { getPerkById } from "./perkService";
import type { PerkPriority, SelectedPerk } from "@/types/SelectedPerk";

const DEFAULT_TYPES = ["melee", "magic", "ranged", "choice", "choice", "misc", "misc", "misc"];

const selected = (id: number, priority: PerkPriority = "essential"): SelectedPerk => {
  const perk = getPerkById(id);
  if (!perk) throw new Error(`perk ${id} missing from perks.json`);
  return { perk, priority };
};

type ColumnSpec = { type?: string; perks?: SelectedPerk[] };

const build = (
  columns: Record<number, ColumnSpec> = {},
  rest: Partial<Omit<PlannerState, "perkColumns">> = {},
): PlannerState => ({
  name: rest.name ?? "",
  perkColumns: DEFAULT_TYPES.map((type, id) => ({
    id,
    type: columns[id]?.type ?? type,
    perks: columns[id]?.perks ?? [],
  })),
  weapons: rest.weapons ?? { weapons: [] },
  attributePlans: rest.attributePlans ?? {},
});

const decodeBlob = (blob: string, name?: string): PlannerState => {
  const params = new URLSearchParams();
  if (name !== undefined) params.set("name", name);
  params.set("b", btoa(blob).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""));
  return decodePlannerStateFromQuery(`?${params}`);
};

const blobOf = (query: string): string => {
  const b64 = (new URLSearchParams(query).get("b") ?? "").replace(/-/g, "+").replace(/_/g, "/");
  return atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, "="));
};

const fullBuild = build(
  {
    0: { perks: [selected(1), selected(3, "bonus"), selected(9)] },
    3: { type: "poison", perks: [selected(31), selected(35, "bonus")] },
    4: { type: "assassin" },
    5: { type: "dwarf", perks: [selected(76), selected(84, "bonus")] },
    7: { perks: [selected(56)] },
  },
  {
    name: "Rånger & Co / #1",
    weapons: {
      weapons: [
        { weaponId: "longbow", stars: 3 },
        { weaponId: "offhand-gauntlet", stars: 0 },
        { weaponId: "sword", stars: 1 },
      ],
    },
    attributePlans: { 30: { stars: 1 }, 1: { stars: 3 }, 8: { stars: 2 } },
  },
);

describe("compact share links", () => {
  it("round-trips a build with every kind of field", () => {
    expect(decodePlannerStateFromQuery(encodePlannerStateToQuery(fullBuild))).toEqual(fullBuild);
  });

  it("round-trips an empty build", () => {
    expect(decodePlannerStateFromQuery(encodePlannerStateToQuery(build()))).toEqual(build());
  });

  it("writes the compact format byte for byte", () => {
    const query = encodePlannerStateToQuery(fullBuild);
    expect(query).toBe(
      "name=R%C3%A5nger+%26+Co+%2F+%231&b=MC4uMS4xLDMuMi4xLDkuNTszLjcuMzEuMSwzNS41LjE7NC4xMDs1LjQuNzYuMSw4NC41LjE7Ny4uNTYuMnwxMi4zOzM3LjA7MS4xfDEuMzs4LjI7MzAuMQ",
    );
    expect(blobOf(query)).toBe(
      "0..1.1,3.2.1,9.5;3.7.31.1,35.5.1;4.10;5.4.76.1,84.5.1;7..56.2|12.3;37.0;1.1|1.3;8.2;30.1",
    );
  });

  it("omits the name parameter when the build has no name", () => {
    expect(encodePlannerStateToQuery(build())).toBe("b=fHw");
  });

  it("decodes a compact blob written by hand", () => {
    const state = decodeBlob("2..21.1.1;5.5.86.1|14.2;33.3|5.1;11.3", "Elf rifle");
    expect(state).toEqual(
      build(
        {
          2: { perks: [selected(21, "bonus")] },
          5: { type: "elf", perks: [selected(86)] },
        },
        {
          name: "Elf rifle",
          weapons: { weapons: [{ weaponId: "rifle", stars: 2 }, { weaponId: "offhand-wand", stars: 3 }] },
          attributePlans: { 5: { stars: 1 }, 11: { stars: 3 } },
        },
      ),
    );
  });

  it("drops unknown perks, weapons, attributes and column types", () => {
    const state = decodeBlob("0..999.1,1.1;9..1.1;3.42|99.3;1.2|99.3;0.1;2.2");
    expect(state).toEqual(
      build(
        { 0: { perks: [selected(1)] } },
        {
          weapons: { weapons: [{ weaponId: "sword", stars: 2 }] },
          attributePlans: { 2: { stars: 2 } },
        },
      ),
    );
  });

  it("drops a perk whose tier in the link no longer matches perks.json", () => {
    expect(decodeBlob("0..1.2").perkColumns[0].perks).toEqual([]);
  });

  it("clamps stars to 0..3 and keeps the first copy of a repeated weapon", () => {
    const state = decodeBlob("|1.9;1.2;2.-1|1.7;2.0");
    expect(state.weapons).toEqual({
      weapons: [
        { weaponId: "sword", stars: 3 },
        { weaponId: "dagger", stars: 0 },
      ],
    });
    expect(state.attributePlans).toEqual({ 1: { stars: 3 } });
  });

  it("returns an empty build with the name when the blob is not base64", () => {
    expect(decodePlannerStateFromQuery("?name=Broken&b=%%%")).toEqual(build({}, { name: "Broken" }));
  });

  it("returns an empty build for an empty query", () => {
    expect(decodePlannerStateFromQuery("")).toEqual(build());
    expect(decodePlannerStateFromQuery("?")).toEqual(build());
    expect(decodePlannerStateFromQuery("?name=Only+a+name")).toEqual(build({}, { name: "Only a name" }));
  });

  it("ignores legacy parameters when a b parameter is present", () => {
    const query = `${encodePlannerStateToQuery(build({}, { name: "New" }))}&c0p=1-1&wpns=sword`;
    expect(decodePlannerStateFromQuery(query)).toEqual(build({}, { name: "New" }));
  });
});

describe("legacy share links", () => {
  it("decodes perk-only links from 2025 (c{i}p=id-tier)", () => {
    expect(decodePlannerStateFromQuery("?c0p=1-1&c0p=3-2&c2p=21-1")).toEqual(
      build({
        0: { perks: [selected(1), selected(3)] },
        2: { perks: [selected(21)] },
      }),
    );
  });

  it("decodes column types and bonus perks (-b suffix)", () => {
    expect(decodePlannerStateFromQuery("?c3t=poison&c3p=31-1-b&c3p=32-2&c4t=defense")).toEqual(
      build({
        3: { type: "poison", perks: [selected(31, "bonus"), selected(32)] },
        4: { type: "defense" },
      }),
    );
  });

  it("moves a race written to column 0 into the racial column 5", () => {
    expect(decodePlannerStateFromQuery("?c0t=dwarf&c5p=76-1")).toEqual(
      build({ 5: { type: "dwarf", perks: [selected(76)] } }),
    );
  });

  it("keeps c0t as written when column 5 already has a race", () => {
    const state = decodePlannerStateFromQuery("?c0t=dwarf&c5t=elf");
    expect(state.perkColumns[0].type).toBe("dwarf");
    expect(state.perkColumns[5].type).toBe("elf");
  });

  it("decodes weapon sets from February 2026 (primary,offhand;primary)", () => {
    expect(decodePlannerStateFromQuery("?wpns=sword%2Coffhand-dagger%3Blongbow").weapons).toEqual({
      weapons: [
        { weaponId: "sword", stars: 0 },
        { weaponId: "offhand-dagger", stars: 0 },
        { weaponId: "longbow", stars: 0 },
      ],
    });
  });

  it("decodes ranked weapons (id~stars, bare id = 0 stars)", () => {
    expect(decodePlannerStateFromQuery("?wpns=sword~3;longbow~2;dagger;laser~3;sword~1").weapons).toEqual({
      weapons: [
        { weaponId: "sword", stars: 3 },
        { weaponId: "longbow", stars: 2 },
        { weaponId: "dagger", stars: 0 },
      ],
    });
  });

  it("decodes attribute plans with the old min/max target fields", () => {
    expect(
      decodePlannerStateFromQuery("?attrs=1~2~10~20%3B5~3~~%3B9~0~5~").attributePlans,
    ).toEqual({ 1: { stars: 2 }, 5: { stars: 3 } });
  });

  it("decodes attribute plans without targets (id~stars)", () => {
    expect(decodePlannerStateFromQuery("?attrs=3~1;99~3;4~7").attributePlans).toEqual({
      3: { stars: 1 },
      4: { stars: 3 },
    });
  });

  it("decodes a full legacy link with perks, weapons and attributes", () => {
    const state = decodePlannerStateFromQuery(
      "?c1p=11-1&c1p=13-2-b&c5t=elf&c5p=86-1&wpns=wand~3;offhand-magic-orb~1&attrs=2~3;19~2",
    );
    expect(state).toEqual(
      build(
        {
          1: { perks: [selected(11), selected(13, "bonus")] },
          5: { type: "elf", perks: [selected(86)] },
        },
        {
          weapons: {
            weapons: [
              { weaponId: "wand", stars: 3 },
              { weaponId: "offhand-magic-orb", stars: 1 },
            ],
          },
          attributePlans: { 2: { stars: 3 }, 19: { stars: 2 } },
        },
      ),
    );
  });

  it("drops unknown perks, stale tiers and unknown column types", () => {
    // Sadist (38) was tier 3 until 2026-03-01 and is tier 4 now.
    const state = decodePlannerStateFromQuery("?c0p=999-1&c0p=38-3&c0p=2-1&c1t=laser");
    expect(state).toEqual(build({ 0: { perks: [selected(2)] } }));
  });

  it("ignores a name parameter, because legacy links never carried one", () => {
    expect(decodePlannerStateFromQuery("?c0p=1-1").name).toBe("");
    expect(decodePlannerStateFromQuery("?name=Mine&c0p=1-1").name).toBe("");
  });

  it("trims spaces around weapon set ids", () => {
    expect(decodePlannerStateFromQuery("?wpns=sword%2C%20offhand-dagger").weapons).toEqual({
      weapons: [
        { weaponId: "sword", stars: 0 },
        { weaponId: "offhand-dagger", stars: 0 },
      ],
    });
  });

  it("clamps ranked weapon stars to 0..3", () => {
    expect(decodePlannerStateFromQuery("?wpns=sword~9;longbow~-1").weapons).toEqual({
      weapons: [
        { weaponId: "sword", stars: 3 },
        { weaponId: "longbow", stars: 0 },
      ],
    });
  });

  it("reads attribute ids and stars as JavaScript numbers", () => {
    expect(decodePlannerStateFromQuery("?attrs=1~1e1;1e0~2").attributePlans).toEqual({ 1: { stars: 2 } });
    expect(decodePlannerStateFromQuery("?attrs=2~1e1").attributePlans).toEqual({ 2: { stars: 3 } });
    expect(decodePlannerStateFromQuery("?attrs=1.5~2").attributePlans).toEqual({});
  });

  it("reads perk ids as JavaScript numbers", () => {
    expect(decodePlannerStateFromQuery("?c0p=1e0-1").perkColumns[0].perks).toEqual([selected(1)]);
  });

  it("re-encodes to a compact link that decodes to the same build", () => {
    const legacy = decodePlannerStateFromQuery(
      "?c0p=1-1&c3t=poison&c3p=31-1-b&c5t=dwarf&c5p=76-1&wpns=sword~3&attrs=1~2",
    );
    expect(decodePlannerStateFromQuery(encodePlannerStateToQuery(legacy))).toEqual(legacy);
  });
});

describe("isLegacyUrlFormat", () => {
  it("is true for legacy parameters with or without the leading ?", () => {
    expect(isLegacyUrlFormat("?c0p=1-1")).toBe(true);
    expect(isLegacyUrlFormat("c2t=poison")).toBe(true);
    expect(isLegacyUrlFormat("wpns=sword")).toBe(true);
    expect(isLegacyUrlFormat("attrs=1~2")).toBe(true);
  });

  it("is false for compact links, empty queries and other parameters", () => {
    expect(isLegacyUrlFormat("name=X&b=fHw")).toBe(false);
    expect(isLegacyUrlFormat("?b=&c0p=1-1")).toBe(false);
    expect(isLegacyUrlFormat("")).toBe(false);
    expect(isLegacyUrlFormat("?name=X&cp=1")).toBe(false);
  });

  it("treats an empty b parameter as compact, which decodes to an empty build", () => {
    expect(decodePlannerStateFromQuery("?b=&c0p=1-1")).toEqual(build());
  });
});
