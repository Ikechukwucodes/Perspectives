export const resourceCategoryOptions = [
  ["hope", "Hope"],
  ["encouragement", "Encouragement"],
  ["grief", "Grief"],
  ["anxiety-worry", "Anxiety and worry"],
  ["purpose", "Purpose"],
  ["relationships", "Relationships"],
  ["forgiveness", "Forgiveness"],
  ["prayer", "Prayer"],
  ["scripture-reflection", "Scripture reflection"],
  ["faith", "Faith"],
] as const;

export type ResourceCategory = (typeof resourceCategoryOptions)[number][0];

export const resourceCategoryName = (category: string) =>
  resourceCategoryOptions.find(([key]) => key === category)?.[1] ?? "Faith";
