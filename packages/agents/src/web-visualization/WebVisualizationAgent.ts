export function buildLazyRenderPlan(imageCount: number) {
  const pageSize = 24;
  const pages = Math.ceil(imageCount / pageSize);
  return { pageSize, pages };
}
