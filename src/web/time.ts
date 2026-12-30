const pad = (value: number) => String(value).padStart(2, '0');

/** Format a Date as YYYY-MM-DD in the local time zone. */
export function toDateString(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Parse YYYY-MM-DD as a local date. */
export function parseDateString(value: string): Date {
  const [year = 0, month = 1, day = 1] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function shiftDate(value: string, days: number): string {
  const date = parseDateString(value);
  date.setDate(date.getDate() + days);
  return toDateString(date);
}

/** The value for an <input type="datetime-local">, in the local time zone. */
export function toLocalInput(iso: string | Date): string {
  const date = new Date(iso);
  return `${toDateString(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Turn the value of a datetime-local input into an ISO string with a time zone. */
export function fromLocalInput(value: string): string {
  return new Date(value).toISOString();
}

/** For example "10 Dec, 11:20". The year shows only when it is not the current year. */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** For example "2 d 5 h", "6 h 30 min" or "15 min". */
export function formatDuration(ms: number): string {
  const total = Math.round(ms / 60000);
  if (total < 1) return 'under 1 min';
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  const minutes = total % 60;
  if (days > 0) return hours > 0 ? `${days} d ${hours} h` : `${days} d`;
  if (hours > 0) return minutes > 0 ? `${hours} h ${minutes} min` : `${hours} h`;
  return `${minutes} min`;
}
