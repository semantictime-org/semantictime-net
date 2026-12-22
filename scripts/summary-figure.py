"""記事の頭に置く一枚の要点図（DESIGN.md「要点の図」）を SVG で描く。

使い方: python scripts/summary-figure.py
出力:   src/assets/summary/<記事の slug>.svg（Summary.astro がページに埋め込む）
字はサイトの書体で出すため、書体と字の大きさは Summary.astro の CSS（class 名）で決める。
要点の文は記事の <Summary> の中の一覧が持つ。図は飾りとして読み上げから外す（aria-hidden）。
"""
import math
from pathlib import Path

INK, MUTED, KEY, TINT, RULE, WARN, WARN_BG = '#172343', '#59637a', 'var(--color-deco)', 'var(--color-deco-bg)', '#c9d0e0', '#b45309', '#fff1d6'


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


# ここから下の図が共通で使う形

SOFT = '#f4f6fb'


def tw(s, size):
    # 字の幅の目安（全角は字の大きさ、半角はその半分）
    return sum(size * (0.5 if ord(c) < 0x2000 else 1) for c in s)


def heading(p, title, lead):
    w = tw(title, 40)
    p.marker(40, 52, w + 10, 26)
    p.text(44, 70, title, 'title')
    p.text(44 + w + 36, 68, lead, 'lead', color=MUTED)


def panel(p, x, y, w, h, head, sub=None):
    p.box(x, y, w, h, RULE, SOFT)
    p.text(x + 24, y + 40, head, 'head')
    if sub:
        p.text(x + 24, y + 76, sub, 'small', color=MUTED)


def lines_in(p, x, y, h, head, lines, head_color, line_color):
    # 太字の1行と小さい行を、枠の高さの中で上下の真ん中にそろえる
    top = y + (h - 26 - 36 * len(lines)) / 2 + 21
    p.text(x, top, head, 'node', color=head_color)
    for k, s in enumerate(lines):
        p.text(x, top + 38 + k * 36, s, 'small', color=line_color)


def card(p, x, y, w, h, head, lines=(), key=False, muted_lines=False, head_color=None):
    col = KEY if key else INK
    p.box(x, y, w, h, col, TINT if key else '#ffffff', 2.5)
    lines_in(p, x + 20, y, h, head, lines, head_color or col, MUTED if muted_lines else INK)


def note(p, x, y, w, h, head, lines):
    p.box(x, y, w, h, WARN, WARN_BG, 2.5)
    lines_in(p, x + 22, y, h, head, lines, WARN, INK)


def claude_md(p):
    heading(p, 'CLAUDE.md とは？', 'Claude Code が作業を始めるたびに読む指示')

    # 左：置き場所で効く範囲が変わる（入れ子）
    panel(p, 36, 110, 560, 360, '置き場所で効く範囲が変わる')
    p.box(60, 172, 512, 276, INK, '#ffffff', 2.5)
    p.text(84, 212, '全プロジェクト', 'node')
    p.text(268, 212, '自分の .claude フォルダー', 'small', color=MUTED)
    p.text(84, 254, 'このプロジェクトの中', 'small', color=MUTED)
    for x, w, head, file, how in [(84, 210, 'チームと共有', 'CLAUDE.md', 'Git に入れる'),
                                  (310, 238, '自分だけ', 'CLAUDE.local.md', '.gitignore に入れる')]:
        p.box(x, 270, w, 156, KEY, TINT, 2.5)
        p.text(x + 18, 310, head, 'node', color=KEY)
        p.text(x + 18, 350, file, 'small')
        p.text(x + 18, 390, how, 'small', color=MUTED)

    # 右：作り方
    panel(p, 614, 110, 550, 360, '作り方')
    for n, y in [(1, 182), (2, 286)]:
        p.circle(652, y, 18, KEY, KEY)
        p.text(652, y + 8, str(n), 'small', 'middle', '#ffffff')
    p.text(684, 190, '/init で下書きを作る', 'node')
    p.text(684, 226, 'すでにあれば、直し方を提案', 'small', color=MUTED)
    p.text(684, 294, '200行より短く整える', 'node')
    for k, s in enumerate(['Claude が気付けない決まりだけ', '長い説明は @ で別ファイルに', 'コードで分かることは書かない']):
        p.text(684, 336 + k * 38, '・' + s, 'small')

    # 下：たとえば・注意
    card(p, 40, 490, 380, 146, '× ないとき', ['作業のたびに「テストは', 'npm test で」と伝える'], head_color=MUTED)
    p.arrow(428, 563, 466, 563, KEY, 3)
    card(p, 474, 490, 336, 146, '✓ 1行書いたとき', ['「テスト：npm test」を', '読んでから動く'], key=True)
    note(p, 834, 486, 330, 150, '⚠ 注意', ['読ませるだけで、強制しない', '必ず止めたいなら Hooks'])


def install_and_first_task(p):
    heading(p, 'Claude Code を始める', 'PowerShell でコマンド1つ（管理者でなくてよい）')

    # 上：4つの段階
    panel(p, 36, 110, 1128, 252, '4つの段階')
    steps = [('入れる', 'PowerShell で', 'コマンドを1つ'),
             ('確かめる', 'claude --version', '版が出ればよい'),
             ('ログイン', 'claude で起動し', 'ブラウザーで入る'),
             ('頼む', '「何があるか', '説明して」')]
    for i, (head, a, b) in enumerate(steps):
        x = 60 + i * 276
        last = i == 3
        p.box(x, 172, 244, 166, KEY if last else INK, TINT if last else '#ffffff', 2.5)
        p.circle(x + 36, 212, 18, KEY, KEY)
        p.text(x + 36, 220, str(i + 1), 'small', 'middle', '#ffffff')
        p.text(x + 66, 221, head, 'node', color=KEY if last else INK)
        p.text(x + 20, 272, a, 'small')
        p.text(x + 20, 310, b, 'small', color=MUTED)
        if i < 3:
            p.arrow(x + 250, 255, x + 270, 255, KEY, 3)

    # 下左：使えるアカウント
    panel(p, 36, 386, 560, 250, '使えるアカウント')
    x, y = 60, 446
    for s in ['Pro', 'Max', 'Ultra', 'Team', 'Enterprise', 'Console']:
        w = tw(s, 24) + 44
        if x + w > 572:
            x, y = 60, y + 64
        p.box(x, y, w, 48, KEY, TINT, 2, 10)
        p.text(x + w / 2, y + 33, s, 'node', 'middle', KEY)
        x += w + 12
    p.text(60, 604, '× 無料プランでは使えない', 'small', color=MUTED)

    # 下右：許可の前に読む
    note(p, 614, 386, 550, 250, '⚠ 最初は、確認しながら進める',
         ['・ただ claude と打つと、自動で進む', '・手動の形なら、書き換えの前に聞かれる', '・何をするかを読み、納得してから許可する'])


FIGURES = {
    'claude-md': claude_md,
    'install-and-first-task': install_and_first_task,
}

if __name__ == '__main__':
    out = Path(__file__).resolve().parent.parent / 'src' / 'assets' / 'summary'
    for slug, draw in FIGURES.items():
        p = Pen()
        frame(p)
        draw(p)
        svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" aria-hidden="true">' + ''.join(p.out) + '</svg>\n'
        (out / f'{slug}.svg').write_text(svg, encoding='utf8', newline='')
        print(out / f'{slug}.svg')
