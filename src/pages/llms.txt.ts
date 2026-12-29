import { llmsTxt } from '../application/llmsTxt.ts';
import { index, listings, categories, week, bundles } from '../adapters/site/data.ts';
import { formatDate } from '../domain/format.ts';
import { bundlePath, bundleTitle } from '../domain/bundle.ts';

export function GET({ site }: { site: URL }) {
  const body = llmsTxt(site.href, {
    weekItems: week.items,
    weekRange: `${formatDate(week.from)} ~ ${formatDate(week.to)}`,
    categories: categories.map((c) => ({ name: c.name, slug: c.slug, count: index.byCategory.get(c.name)?.length ?? 0 })),
    bundles: bundles.filter((x) => x.items.length).map(({ b, items }) => ({ title: bundleTitle(b), path: bundlePath(b), count: items.length, lead: b.intro ?? b.lead })),
    hasRolling: index.rolling.length > 0,
    total: listings.length,
  });
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
