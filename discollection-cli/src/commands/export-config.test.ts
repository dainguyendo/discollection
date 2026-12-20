import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const logger = { error: vi.fn(), info: vi.fn() };
  const writeFileSync = vi.fn();

  const schema = {
    releaseOverrides: { table: "release_overrides" },
    configSubgroups: { table: "config_subgroups" },
    configConsolidations: { table: "config_consolidations" },
  };

  const rows = new Map<unknown, Array<Record<string, unknown>>>();
  const db = {
    select: vi.fn(() => ({
      from: vi.fn((table: unknown) => ({ all: vi.fn(() => rows.get(table) ?? []) })),
    })),
  };

  const createDb = vi.fn(() => db);
  const ensureCollectionSchema = vi.fn();

  return { logger, writeFileSync, schema, rows, db, createDb, ensureCollectionSchema };
});

vi.mock("fs", () => ({ default: { writeFileSync: mocks.writeFileSync } }));
vi.mock("../logger", () => ({ default: mocks.logger }));
vi.mock("discollection-db", () => ({
  createDb: mocks.createDb,
  ensureCollectionSchema: mocks.ensureCollectionSchema,
  schema: mocks.schema,
}));

function writtenConfig() {
  const [, content] = mocks.writeFileSync.mock.calls[0] as [string, string];
  return JSON.parse(content);
}

describe("exportConfigAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.rows.clear();
  });

  it("requires an output path", async () => {
    const { exportConfigAction } = await import("./export-config");
    exportConfigAction("");

    expect(mocks.logger.error).toHaveBeenCalledWith(
      "No output file specified. Use export-config <output>.",
    );
    expect(mocks.createDb).not.toHaveBeenCalled();
    expect(mocks.writeFileSync).not.toHaveBeenCalled();
  });

  it("writes overrides and organize config in seed format", async () => {
    mocks.rows.set(mocks.schema.releaseOverrides, [
      { releaseId: 58726, overrideType: "style", value: "Downtempo" },
      { releaseId: 35728147, overrideType: "genre", value: "Jazz" },
      { releaseId: 12859233, overrideType: "genre", value: "Jazz" },
    ]);
    mocks.rows.set(mocks.schema.configSubgroups, [
      { format: "12", genre: "Electronic" },
      { format: "7", genre: "Rock" },
    ]);
    mocks.rows.set(mocks.schema.configConsolidations, [{ style: "Breaks", value: "Breakbeat" }]);

    const { exportConfigAction } = await import("./export-config");
    exportConfigAction("./tmp/config.json");

    expect(mocks.ensureCollectionSchema).toHaveBeenCalledWith(mocks.db);
    expect(mocks.writeFileSync.mock.calls[0]?.[0]).toBe("./tmp/config.json");
    const config = writtenConfig();
    expect(config).toEqual({
      subgroup: { "12": ["Electronic"], "7": ["Rock"] },
      consolidate: { Breaks: "Breakbeat" },
      genre: { "12859233": "Jazz", "35728147": "Jazz" },
      style: { "58726": "Downtempo" },
    });
    expect(Object.keys(config.genre)).toEqual(["12859233", "35728147"]);
  });
});

describe("toSubgroupConfiguration", () => {
  it("returns the legacy array when every row applies to all formats", async () => {
    const { toSubgroupConfiguration } = await import("./export-config");

    expect(
      toSubgroupConfiguration([
        { format: "*", genre: "Rock" },
        { format: "*", genre: "Electronic" },
      ]),
    ).toEqual(["Electronic", "Rock"]);
  });

  it("expands all-format rows when mixed with format-specific rows", async () => {
    const { toSubgroupConfiguration } = await import("./export-config");

    expect(
      toSubgroupConfiguration([
        { format: "*", genre: "Rock" },
        { format: "12", genre: "Electronic" },
        { format: "12", genre: "Rock" },
      ]),
    ).toEqual({ "12": ["Electronic", "Rock"], "10": ["Rock"], "7": ["Rock"] });
  });
});
