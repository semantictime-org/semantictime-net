// 学びの路線の予定の駅（src/data/planned.yaml）。製品の名前を付けて、ファイルの順に返す。
import { getCollection } from 'astro:content';
import type { Level } from '../lib/taxonomy';
import type { loadCatalog } from './catalog';

type Catalog = Awaited<ReturnType<typeof loadCatalog>>;

export interface PlannedStop {
  readonly level: Level;
  readonly title: string;
  readonly productName: string;
}

export const loadPlanned = async (catalog: Catalog): Promise<readonly PlannedStop[]> => {
  const names = new Map(catalog.products.map((p) => [p.id, p.data.name]));
  const stops = (await getCollection('planned')).toSorted((a, b) => a.data.order - b.data.order);
  return stops.map((p) => ({
    level: p.data.level,
    title: p.data.title,
    productName: names.get(p.data.product.id) ?? '',
  }));
};
