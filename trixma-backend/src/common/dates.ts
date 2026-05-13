// Returns a JS Date whose UTC representation is midnight of the LOCAL
// calendar date (using process.env.TZ).
//
// Why: `@db.Date` columns store calendar dates only (no time). When Prisma
// serializes a Date for date-equality, it uses the UTC year/month/day. If we
// only did `new Date(); setUTCHours(0,0,0,0)` we'd get UTC midnight of the
// CURRENT UTC date — which can be one day earlier than the operator's local
// calendar in east-of-UTC timezones. That makes the overdue + reminder
// crons fire a day late.
//
// Fix: read year/month/day in LOCAL time (TZ-aware), then construct a Date
// at UTC midnight of that calendar date. Now Prisma sends the right
// "YYYY-MM-DD" to Postgres regardless of timezone offset.
export function localTodayAsUtcMidnight(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}
