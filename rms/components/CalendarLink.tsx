"use client";

import { googleCalendarUrl } from "@/lib/format";

export function CalendarLink({
  title,
  date,
  details,
}: {
  title: string;
  date: string | null | undefined;
  details?: string | null;
}) {
  if (!date) return null;
  return (
    <a className="text-xs text-cyan" href={googleCalendarUrl(title, date, details || undefined)} target="_blank" rel="noreferrer">
      Add to calendar
    </a>
  );
}
