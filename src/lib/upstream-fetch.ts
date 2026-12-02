// 公式の変更履歴を1本取得して項目に分ける。失敗（HTTP エラー・時間切れ）は ok: false で返し、投げない。
import { formatOf, parseChangelog, type UpstreamItem } from './upstream.ts';

const TIMEOUT_MS = 15_000;

export interface FetchedChangelog {
  readonly url: string;
  readonly ok: boolean;
  readonly items: readonly UpstreamItem[];
}

export const fetchChangelog = async (url: string): Promise<FetchedChangelog> => {
  try {
    const res = await fetch(url, {
      // 照合に使う別名は英語なので、英語の版を求める
      headers: { 'accept-language': 'en', 'user-agent': 'semantictime-changelog-check' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return { url, ok: false, items: [] };
    const format = formatOf(url, res.headers.get('content-type') ?? '');
    return { url, ok: true, items: parseChangelog(await res.text(), format, url) };
  } catch {
    return { url, ok: false, items: [] };
  }
};
