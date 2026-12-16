import { Tag } from 'antd';

import { sortTalentCategories, talentCategoryBlurb, talentCategoryLabel } from '@/lib/categories';

/** A talent's or a role's categories, labelled and in picker order. */
export function TalentCategoryTags({ values }: { values: readonly string[] }) {
  if (values.length === 0) return <>—</>;
  return (
    <>
      {sortTalentCategories(values).map((value) => (
        <Tag
          key={value}
          title={talentCategoryBlurb(value) ?? undefined}
          data-testid="talent-category"
        >
          {talentCategoryLabel(value)}
        </Tag>
      ))}
    </>
  );
}
