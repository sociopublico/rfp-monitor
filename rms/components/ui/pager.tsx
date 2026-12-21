"use client";

import { Pager as UiPager } from "@sociopublico/ui-interna";

export function Pager({
  page,
  count,
  pageSize,
  onPage,
}: {
  page: number;
  count: number;
  pageSize: number;
  onPage: (page: number) => void;
}) {
  return (
    <UiPager
      page={page}
      count={count}
      pageSize={pageSize}
      onPage={onPage}
      previousLabel="Previous"
      nextLabel="Next"
      status={`${page * pageSize + 1}–${Math.min(count, (page + 1) * pageSize)} of ${count}`}
    />
  );
}
