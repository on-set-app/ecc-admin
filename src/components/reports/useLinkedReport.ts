'use client';

import { useEffect } from 'react';

import type { useAdminReportsQuery } from '@/api/reports';
import type { AdminReportView } from '@/shared';

/**
 * How far the queue is read looking for a linked report before giving up
 * (the API has no single-report read). The admin can still load more.
 */
export const LINKED_REPORT_MAX_PAGES = 10;

export interface LinkedReport {
  /** The linked report, once a loaded page has it. */
  report: AdminReportView | undefined;
  /** Still reading the queue for it. */
  searching: boolean;
  /** Read as far as allowed and not there: deleted, or beyond the pages read. */
  missing: boolean;
}

/**
 * The report a link names (`/reports?report=<id>`), found in the queue. Reads
 * further pages until it turns up, up to LINKED_REPORT_MAX_PAGES.
 */
export function useLinkedReport(
  linkedId: string | null,
  list: ReturnType<typeof useAdminReportsQuery>,
): LinkedReport {
  const pages = list.data?.pages ?? [];
  const report = linkedId
    ? pages.flatMap((page) => page.items).find((item) => item.id === linkedId)
    : undefined;
  const lookFurther =
    linkedId !== null &&
    report === undefined &&
    list.hasNextPage &&
    pages.length < LINKED_REPORT_MAX_PAGES;
  const { fetchNextPage, isFetching } = list;

  useEffect(() => {
    if (lookFurther && !isFetching) void fetchNextPage();
  }, [lookFurther, isFetching, fetchNextPage]);

  const pending = linkedId !== null && report === undefined;
  const searching = pending && (list.isPending || lookFurther || isFetching);
  return { report, searching, missing: pending && !searching && !list.isError };
}
