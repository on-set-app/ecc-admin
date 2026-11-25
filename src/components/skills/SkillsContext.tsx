'use client';

import { createContext, useContext } from 'react';

import type {
  SkillGroupView,
  SkillItemView,
  SkillSectionView,
  SkillTaxonomyView,
  SkillUsageResponse,
} from '@/shared/taxonomy/skill-taxonomy';

/** Which form is open: no node = create, a node = edit it. */
export type SkillsEditor =
  | { type: 'group'; group?: SkillGroupView }
  | { type: 'section'; group: SkillGroupView; section?: SkillSectionView }
  | { type: 'skill'; section: SkillSectionView; skill?: SkillItemView };

export type UsageState = 'loading' | 'ready' | 'error';

export interface SkillsContextValue {
  taxonomy: SkillTaxonomyView;
  usage: SkillUsageResponse | undefined;
  usageState: UsageState;
  openEditor: (editor: SkillsEditor) => void;
  /** Show a group in the detail pane (and leave search). */
  showGroup: (groupId: string) => void;
  /** Say something to screen readers through the page's polite live region. */
  announce: (message: string) => void;
}

const SkillsContext = createContext<SkillsContextValue | null>(null);

export const SkillsProvider = SkillsContext.Provider;

export function useSkills(): SkillsContextValue {
  const value = useContext(SkillsContext);
  if (!value) throw new Error('useSkills must be used inside <SkillsProvider>');
  return value;
}
