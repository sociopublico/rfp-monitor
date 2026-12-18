"use client";

import { TextLink } from "@/components/ui";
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
    <TextLink href={googleCalendarUrl(title, date, details || undefined)} target="_blank" rel="noreferrer">
      Add to calendar
    </TextLink>
  );
}
