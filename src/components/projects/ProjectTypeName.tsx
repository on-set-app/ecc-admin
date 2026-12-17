'use client';

import { useProjectTypesQuery } from '@/api/projectTypes';
import { projectTypeLabel } from '@/lib/projectTypes';

/** A project's stored typeKey by its label; the key shows humanized while the list loads. */
export function ProjectTypeName({ typeKey }: { typeKey: string }) {
  const projectTypes = useProjectTypesQuery();
  return <>{projectTypeLabel(projectTypes.data, typeKey)}</>;
}
