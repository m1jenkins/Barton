// A price guide's trims table has one price column per model year ("2027 MSRP", "2026 MSRP"), the guide's own model
// year first. Pages built from the guides (comparisons, deal pages, roundups, hybrid-vs-gas) were written against one
// model year's prices, so they look a column up by its year and a guide's changeover to the next model year doesn't
// reprice them under copy that quotes the old figures. A guide with no column for that year gives its first column.
export const yearColumn = (vehicle, year) => Math.max(0, vehicle.trims.columns.findIndex(col => col.startsWith(`${year} `)));

// The model year the comparison and deal pages were written for (December 2026 refresh).
export const derivedYear = 2026;
