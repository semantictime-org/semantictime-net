"""記事の頭に置く一枚の要点図（DESIGN.md「要点の図」）を SVG で描く。

使い方: python scripts/summary-figure.py
出力:   src/assets/summary/<記事の slug>.svg（Summary.astro がページに埋め込む）
字はサイトの書体で出すため、書体と字の大きさは Summary.astro の CSS（class 名）で決める。
要点の文は記事の <Summary> の中の一覧が持つ。図は飾りとして読み上げから外す（aria-hidden）。
"""
import math
from pathlib import Path

INK, MUTED, KEY, TINT, RULE, WARN, WARN_BG = '#172343', '#59637a', '#1a3cff', '#e3e8ff', '#c9d0e0', '#b45309', '#fff1d6'


class Pen:
    def __init__(self):
        self.out = []

    def stroke(self, pts, color=INK, w=2.5, fill='none'):
        d = 'M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in pts)
        self.out.append(f'<path d="{d}" fill="{fill}" stroke="{color}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>')

    def box(self, x, y, w, h, color=INK, fill='none', sw=2.5, r=14):
        self.out.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{color}" stroke-width="{sw * 0.6}"/>')

    def marker(self, x, y, w, h, color=TINT):
        # 題の下に引く帯
        self.out.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="4" fill="{color}"/>')

    def arrow(self, x1, y1, x2, y2, color=KEY, w=3, bend=0):
        mx, my = (x1 + x2) / 2, (y1 + y2) / 2
        nx, ny = -(y2 - y1), (x2 - x1)
        L = math.hypot(nx, ny) or 1
        cx, cy = mx + nx / L * bend, my + ny / L * bend
        pts = [((1 - t) ** 2 * x1 + 2 * (1 - t) * t * cx + t * t * x2, (1 - t) ** 2 * y1 + 2 * (1 - t) * t * cy + t * t * y2) for t in [i / 12 for i in range(13)]]
        self.stroke(pts, color, w)
        a = math.atan2(y2 - pts[-2][1], x2 - pts[-2][0])
        for s in (1, -1):
            self.stroke([(x2 - 16 * math.cos(a + s * 0.45), y2 - 16 * math.sin(a + s * 0.45)), (x2, y2)], color, w)

    def text(self, x, y, s, cls='b', anchor='start', color=INK):
        self.out.append(f'<text x="{x}" y="{y}" class="{cls}" text-anchor="{anchor}" fill="{color}">{s}</text>')

    def circle(self, cx, cy, r, color=INK, fill='none', w=2.5):
        self.out.append(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}" stroke="{color}" stroke-width="{w * 0.6}"/>')


W, H = 1200, 675


def frame(p):
    p.out.append(f'<rect width="{W}" height="{H}" fill="#ffffff"/>')
    p.out.append(f'<rect x="1" y="1" width="{W - 2}" height="{H - 2}" rx="16" fill="none" stroke="{RULE}" stroke-width="2"/>')


def what_is_agent(p):
    # 題
    p.marker(40, 52, 370, 26)
    p.text(44, 70, 'エージェントとは？', 'title')
    p.text(440, 68, 'AI が、手順を自分で決めて進めるしくみ', 'lead', color=MUTED)

    # 左：基本の動き（くり返し）
    p.box(36, 110, 540, 360, RULE, '#f4f6fb')
    p.text(60, 150, '基本の動き', 'head')
    cx, cy = 306, 300
    nodes = [(cx, cy - 105, '考える', 'bulb'), (cx + 165, cy + 75, 'ツールを使う', 'term'), (cx - 165, cy + 75, '結果を見る', 'lens')]
    for i, (x, y, label, icon) in enumerate(nodes):
        p.circle(x, y - 14, 34, KEY, TINT)
        if icon == 'bulb':
            p.circle(x, y - 20, 12, KEY, '#ffffff', 2.4)
            p.stroke([(x - 6, y - 4), (x + 6, y - 4)], KEY, 2.4)
            p.stroke([(x - 4, y + 2), (x + 4, y + 2)], KEY, 2.4)
        elif icon == 'term':
            p.box(x - 18, y - 30, 36, 30, KEY, '#ffffff', 2.4, 4)
            p.stroke([(x - 10, y - 21), (x - 3, y - 15), (x - 10, y - 9)], KEY, 2.4)
            p.stroke([(x + 1, y - 8), (x + 10, y - 8)], KEY, 2.4)
        else:
            p.circle(x - 4, y - 18, 11, KEY, '#ffffff', 2.4)
            p.stroke([(x + 4, y - 10), (x + 14, y)], KEY, 3)
        p.text(x, y + 48, label, 'node', 'middle')
    p.arrow(cx + 42, cy - 112, cx + 150, cy + 20, KEY, 3, -30)
    p.arrow(cx + 125, cy + 58, cx - 125, cy + 58, KEY, 3, 22)
    p.arrow(cx - 150, cy + 20, cx - 42, cy - 112, KEY, 3, -30)
    p.text(cx, cy - 8, '終わるまで', 'small', 'middle', MUTED)
    p.text(cx, cy + 18, 'くり返す', 'small', 'middle', MUTED)

    # 右：だれが手順を決める？
    p.box(604, 110, 560, 360, RULE, '#f4f6fb')
    p.text(628, 150, 'ワークフローとの違い', 'head')
    p.text(628, 186, 'だれが手順を決めるか', 'small', color=MUTED)
    cols = [(624, 246, 'ワークフロー', '人', ['手順は人が決める', '決まった仕事に', 'ぶれ小・安い'], INK),
            (914, 240, 'エージェント', 'AI', ['手順は AI が決める', '先が読めない仕事に', 'ぶれ大・高くつく'], KEY)]
    for x, cw, name, who, lines, col in cols:
        p.box(x, 206, cw, 244, col, '#ffffff', 2.5)
        # 人／ロボの落書き
        hx = x + 40
        if who == '人':
            p.circle(hx, 248, 13, col, '#ffffff', 2.4)
            p.stroke([(hx - 20, 288), (hx - 14, 268), (hx + 14, 268), (hx + 20, 288)], col, 2.4)
        else:
            p.box(hx - 18, 234, 36, 30, col, TINT, 2.4, 6)
            p.circle(hx - 7, 249, 3, col, col, 2)
            p.circle(hx + 7, 249, 3, col, col, 2)
            p.stroke([(hx, 234), (hx, 224)], col, 2.4)
            p.stroke([(hx - 14, 270), (hx + 14, 270), (hx + 14, 288), (hx - 14, 288), (hx - 14, 270)], col, 2.4)
        p.text(x + 72, 262, name, 'node', color=col)
        for k, s in enumerate(lines):
            p.text(x + 14, 336 + k * 40, '・' + s, 'small')
    p.text(892, 342, 'vs', 'vs', 'middle', MUTED)

    # 下：選び方
    p.text(40, 522, '選び方', 'head')
    p.text(40, 556, '軽い順に', 'small', color=MUTED)
    steps = ['そのまま頼む', 'ワークフロー', 'エージェント']
    for i, s in enumerate(steps):
        x = 160 + i * 230
        p.box(x, 494, 190, 72, KEY if i == 2 else INK, TINT if i == 2 else '#ffffff', 2.5)
        p.text(x + 95, 539, s, 'node', 'middle', KEY if i == 2 else INK)
        if i < 2:
            p.arrow(x + 196, 530, x + 226, 530, KEY, 3)
    # 注意の付箋
    p.box(834, 486, 330, 150, WARN, WARN_BG, 2.5)
    p.text(856, 526, '⚠ 注意', 'node', color=WARN)
    p.text(856, 566, 'まちがいが積み重なる', 'small')
    p.text(856, 602, '最初は壊れても困らない所で', 'small')
    p.text(160, 612, '足りないときだけ、次へ進む', 'small', color=MUTED)



FIGURES = {'what-is-agent': what_is_agent}

if __name__ == '__main__':
    out = Path(__file__).resolve().parent.parent / 'src' / 'assets' / 'summary'
    for slug, draw in FIGURES.items():
        p = Pen()
        frame(p)
        draw(p)
        svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" aria-hidden="true">' + ''.join(p.out) + '</svg>\n'
        (out / f'{slug}.svg').write_text(svg, encoding='utf8')
        print(out / f'{slug}.svg')
