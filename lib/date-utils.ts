/**
 * Date and timezone utilities for Suite Soulmar
 * Operating timezone: America/Bogota (UTC-5)
 * Operating week: Monday to Sunday
 */

// Helper to get formatted date string in America/Bogota YYYY-MM-DD
export function getBogotaDateString(date?: Date): string {
  const d = date || new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(d); // outputs YYYY-MM-DD
}

// Helper to parse YYYY-MM-DD into a localized Date representing noon Bogota time to avoid offset jumps
export function parseBogotaDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  // Construct UTC date at 17:00 UTC (12:00 Bogota time)
  return new Date(Date.UTC(year, month - 1, day, 17, 0, 0));
}

// Get Monday (00:00:00) of the week containing the given dateStr (or today)
export function getWeekMonday(dateStr?: string): string {
  const d = dateStr ? parseBogotaDate(dateStr) : parseBogotaDate(getBogotaDateString());
  // getDay(): 0 is Sunday, 1 is Monday, ... 6 is Saturday
  const day = d.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diffToMonday);
  return getBogotaDateString(d);
}

// Get Sunday of the week for a given Monday
export function getWeekSunday(mondayStr: string): string {
  const d = parseBogotaDate(mondayStr);
  d.setUTCDate(d.getUTCDate() + 6);
  return getBogotaDateString(d);
}

// Check if a dateStr (YYYY-MM-DD) falls in [mondayStr, sundayStr]
export function isDateInWeek(dateStr: string, mondayStr: string): boolean {
  const sundayStr = getWeekSunday(mondayStr);
  return dateStr >= mondayStr && dateStr <= sundayStr;
}

// Format date in friendly Colombian Spanish (e.g., "16 de noviembre de 2026")
export function formatLongDate(dateStr: string): string {
  if (!dateStr) return '';
  const d = parseBogotaDate(dateStr);
  return new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
}

// Format short date (e.g. "16 nov")
export function formatShortDate(dateStr: string): string {
  if (!dateStr) return '';
  const d = parseBogotaDate(dateStr);
  return new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    day: 'numeric',
    month: 'short',
  }).format(d);
}

// Format day name (e.g. "Lunes", "Martes")
export function getDayName(dateStr: string): string {
  if (!dateStr) return '';
  const d = parseBogotaDate(dateStr);
  const name = new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    weekday: 'long',
  }).format(d);
  return name.charAt(0).toUpperCase() + name.slice(1);
}

// Format week range string e.g. "7 – 13 dic. 2026" or "30 nov. – 6 dic. 2026"
export function formatWeekRange(mondayStr: string): string {
  const sundayStr = getWeekSunday(mondayStr);
  const startDate = parseBogotaDate(mondayStr);
  const endDate = parseBogotaDate(sundayStr);
  const startDay = startDate.getUTCDate();
  const endDay = endDate.getUTCDate();
  const startMonth = new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    month: 'short',
  }).format(startDate);
  const endMonth = new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    month: 'short',
  }).format(endDate);
  const year = endDate.getUTCFullYear();

  if (startMonth !== endMonth) {
    return `${startDay} ${startMonth} – ${endDay} ${endMonth} ${year}`;
  }
  return `${startDay} – ${endDay} ${endMonth} ${year}`;
}

// Offset week by N weeks (+1 next week, -1 prev week)
export function shiftWeek(mondayStr: string, deltaWeeks: number): string {
  const d = parseBogotaDate(mondayStr);
  d.setUTCDate(d.getUTCDate() + deltaWeeks * 7);
  return getBogotaDateString(d);
}

// List of all 7 days of the week [Mon, Tue, ..., Sun]
export function getDaysOfWeek(mondayStr: string): { dateStr: string; dayName: string; dayNumber: number }[] {
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = parseBogotaDate(mondayStr);
    d.setUTCDate(d.getUTCDate() + i);
    const dateStr = getBogotaDateString(d);
    days.push({
      dateStr,
      dayName: getDayName(dateStr),
      dayNumber: d.getUTCDate(),
    });
  }
  return days;
}
