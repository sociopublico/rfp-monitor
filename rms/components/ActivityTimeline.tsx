"use client";

import { useState } from "react";
import { Empty } from "@/components/ui";
import { INTERACTION_TYPES, labelOf } from "@/lib/options";
import { formatDate } from "@/lib/format";

export type TimelineItem = {
  id: string;
  title: string;
  description: string | null;
  interaction_date: string;
  interaction_type: string;
};

export function ActivityTimeline({
  items,
  canWrite,
  onAdd,
  adding,
  form,
}: {
  items: TimelineItem[];
  canWrite: boolean;
  onAdd?: () => void;
  adding?: boolean;
  form?: React.ReactNode;
}) {
  const [type, setType] = useState("");
  const visible = type ? items.filter((item) => item.interaction_type === type) : items;
  const used = INTERACTION_TYPES.filter(([key]) => items.some((item) => item.interaction_type === key));

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {canWrite && onAdd && items.length > 0 ? (
          <button type="button" className="rounded-lg border border-line bg-paper px-2.5 py-1 text-xs text-navy hover:text-ink" onClick={onAdd}>
            Log interaction
          </button>
        ) : null}
        {items.length > 0 ? (
          <button
            type="button"
            onClick={() => setType("")}
            className={`rounded-full px-3 py-1 text-xs ${type === "" ? "bg-cyan text-white" : "bg-paper text-navy"}`}
          >
            All
          </button>
        ) : null}
        {used.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setType(key)}
            className={`rounded-full px-3 py-1 text-xs ${type === key ? "bg-cyan text-white" : "bg-paper text-navy"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {adding ? <div className="mb-4">{form}</div> : null}
      {items.length === 0 ? (
        <Empty>
          <p>No interactions.</p>
          {canWrite && onAdd ? (
            <button type="button" className="mt-2 text-sm font-medium text-cyan" onClick={onAdd}>
              Log interaction
            </button>
          ) : null}
        </Empty>
      ) : null}
      {items.length > 0 && visible.length === 0 ? <Empty compact>Nothing of this type.</Empty> : null}
      {visible.length > 0 ? (
        <ol className="space-y-4 border-l border-line pl-4">
          {visible.map((item) => (
            <li key={item.id} className="relative">
              <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-paper bg-cyan" />
              <p className="text-xs text-muted">
                {formatDate(item.interaction_date)} · {labelOf(INTERACTION_TYPES, item.interaction_type)}
              </p>
              <p className="text-sm font-medium text-ink">{item.title}</p>
              {item.description ? <p className="mt-0.5 whitespace-pre-wrap text-sm text-muted">{item.description}</p> : null}
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
