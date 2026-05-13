// Minimal RFC-4180-ish CSV writer. Each cell is quoted only when it contains
// a comma, quote, CR, or LF; embedded quotes are doubled.
//
// Why hand-rolled instead of a library: the dataset is small, there are no
// streaming requirements, and avoiding a transitive dep keeps the build lean.

export type CsvRow = (string | number | null | undefined)[];

export function csvEscape(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const s = String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function csvLine(row: CsvRow): string {
  return row.map(csvEscape).join(',');
}

export function buildCsv(header: string[], rows: CsvRow[]): string {
  // Excel-friendly: CRLF line endings.
  const lines = [csvLine(header), ...rows.map(csvLine)];
  return lines.join('\r\n');
}
