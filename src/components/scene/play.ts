// 場面を、見えている間だけ動かす。draw は時刻（秒）だけで決まる絵を描く。
// 「止める」のボタン（data-scene-pause）は、同じ [data-scenes] の中の場面をまとめて止める。
export const play = (root: Element, period: number, draw: (t: number) => void) => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const button = root
    .closest('[data-scenes]')
    ?.querySelector<HTMLButtonElement>('[data-scene-pause]');
  let playing = true;
  let visible = false;
  let running = false;
  let last = 0;
  let t = 0;
  const frame = (now: number) => {
    if (!playing || !visible) {
      running = false;
      return;
    }
    // 画面の外に出ていた間や、重くて抜けた間は進めない
    t = (t + Math.min(0.05, (now - last) / 1000)) % period;
    last = now;
    draw(t);
    requestAnimationFrame(frame);
  };
  const wake = () => {
    if (running || !playing || !visible) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  };
  if (button) {
    button.hidden = false;
    button.addEventListener('click', () => {
      playing = !playing;
      button.textContent = playing ? '動きを止める' : '動かす';
      wake();
    });
  }
  new IntersectionObserver((entries) => {
    visible = entries.at(-1)?.isIntersecting ?? false;
    wake();
  }).observe(root);
};
