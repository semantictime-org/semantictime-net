// ニュースの冒頭の「全体像」の図に出す数を、変更の一覧（frontmatter の changes）から数える。純粋関数。
import { CHANGE_LABEL } from './article-view.ts';
import { CHANGE_CATEGORIES, type ChangeCategory } from './taxonomy.ts';

export interface OverviewChange {
  readonly product: string;
  readonly productName: string;
  readonly breaking: boolean;
  readonly category: ChangeCategory;
}

export interface ChangeOverview {
  readonly total: number;
  readonly breaking: number;
  readonly productCount: number;
  /** 件数の多い順 */
  readonly products: readonly {
    readonly name: string;
    readonly total: number;
    readonly breaking: number;
  }[];
  /** 決まった順。0 件の種類は含めない */
  readonly categories: readonly { readonly label: string; readonly count: number }[];
}

export const summarizeChanges = (changes: readonly OverviewChange[]): ChangeOverview => {
  const products = [...Map.groupBy(changes, (c) => c.product).values()]
    .map((list) => ({
      name: list[0]?.productName ?? '',
      total: list.length,
      breaking: list.filter((c) => c.breaking).length,
    }))
    .toSorted(
      (a, b) => b.total - a.total || b.breaking - a.breaking || a.name.localeCompare(b.name),
    );
  const categories = CHANGE_CATEGORIES.map((category) => ({
    label: CHANGE_LABEL[category],
    count: changes.filter((c) => c.category === category).length,
  })).filter((c) => c.count > 0);
  return {
    total: changes.length,
    breaking: changes.filter((c) => c.breaking).length,
    productCount: products.length,
    products,
    categories,
  };
};
