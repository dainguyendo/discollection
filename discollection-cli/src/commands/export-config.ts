import fs from "fs";

import { createDb, ensureCollectionSchema, schema } from "discollection-db";

import logger from "../logger";
import type { Configuration, ReleaseFormat, SubgroupConfiguration } from "../types";

const RELEASE_FORMATS: Array<ReleaseFormat> = ["12", "10", "7"];

type SubgroupRow = { format: ReleaseFormat | "*"; genre: string };

/**
 * Rebuild the `subgroup` config value from DB rows, the inverse of `seed`.
 * Rows that all apply to every format ("*") come back as the legacy array.
 */
export function toSubgroupConfiguration(rows: Array<SubgroupRow>): SubgroupConfiguration {
  if (rows.every(({ format }) => format === "*")) {
    return rows.map(({ genre }) => genre).toSorted();
  }

  const subgroup: Partial<Record<ReleaseFormat, Array<string>>> = {};
  for (const { format, genre } of rows) {
    for (const rowFormat of format === "*" ? RELEASE_FORMATS : [format]) {
      const genres = (subgroup[rowFormat] ??= []);
      if (!genres.includes(genre)) {
        genres.push(genre);
      }
    }
  }

  return Object.fromEntries(
    RELEASE_FORMATS.filter((format) => subgroup[format]).map((format) => [
      format,
      subgroup[format]!.toSorted(),
    ]),
  );
}

function sortedRecord(entries: Array<[string, string]>): Record<string, string> {
  return Object.fromEntries(
    entries.toSorted(([a], [b]) => a.localeCompare(b, "en", { numeric: true })),
  );
}

export function exportConfigAction(output: string): void {
  if (!output) {
    logger.error("No output file specified. Use export-config <output>.");
    return;
  }

  const db = createDb();
  ensureCollectionSchema(db);

  const overrideRows = db.select().from(schema.releaseOverrides).all();
  const subgroupRows = db.select().from(schema.configSubgroups).all();
  const consolidationRows = db.select().from(schema.configConsolidations).all();

  const overridesOfType = (type: "genre" | "style") =>
    sortedRecord(
      overrideRows
        .filter(({ overrideType }) => overrideType === type)
        .map(({ releaseId, value }) => [String(releaseId), value]),
    );

  const config: Configuration = {
    subgroup: toSubgroupConfiguration(subgroupRows as Array<SubgroupRow>),
    consolidate: sortedRecord(consolidationRows.map(({ style, value }) => [style, value])),
    genre: overridesOfType("genre"),
    style: overridesOfType("style"),
  };

  fs.writeFileSync(output, `${JSON.stringify(config, null, 2)}\n`);

  logger.info("Exported configuration from database", {
    output,
    genreOverrides: Object.keys(config.genre).length,
    styleOverrides: Object.keys(config.style).length,
    subgroups: subgroupRows.length,
    consolidations: consolidationRows.length,
  });
}
