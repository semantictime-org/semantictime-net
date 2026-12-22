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
    cols = [(624, 246, 'ワークフロー', '人', ['手順は人が決める', '決まった仕事に', 'ぶれにくい・安め'], INK),
            (914, 240, 'エージェント', 'AI', ['手順は AI が決める', '先が読めない仕事に', 'ぶれやすい・高め'], KEY)]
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
    p.text(856, 566, 'まちがいが積み重なりうる', 'small')
    p.text(856, 602, '最初は壊れても困らない所で', 'small')
    p.text(160, 612, '足りないときだけ、次へ進む', 'small', color=MUTED)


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


def what_is_context_window(p):
    heading(p, 'コンテキストウィンドウとは？', 'AI が1回の返事で見渡せる量の上限')

    # 左：机の上に載るもの（積み重ね）
    panel(p, 36, 110, 560, 360, '机の上に載るもの', '返事を作るたびに、全部が載る')
    layers = ['指示（システムプロンプトなど）', 'これまでの会話', '渡したもの（ファイル・画像など）', '今回の質問と返事']
    for i, s in enumerate(layers):
        y = 204 + i * 50
        p.box(60, y, 512, 42, KEY, TINT, 2, 8)
        p.text(80, y + 29, s, 'small')
    p.out.append(f'<rect x="60" y="406" width="512" height="42" rx="8" fill="#ffffff" stroke="{MUTED}" stroke-width="1.5" stroke-dasharray="6 6"/>')
    p.text(80, 435, '空き：会話が続くほど狭くなる', 'small', color=MUTED)

    # 右：いっぱいに近づくと
    panel(p, 614, 110, 550, 360, 'いっぱいに近づくと')
    rows = [('古い話が押し出されることがある', 'チャットの画面で'),
            ('細かいところを読み落とす', '量が増えるほど起きやすい'),
            ('エラーや、返事が途中で止まる', 'API で上限に届いたとき')]
    for i, (a, b) in enumerate(rows):
        card(p, 638, 168 + i * 96, 502, 88, a, [b], muted_lines=True)

    # 下：上手に付き合うには
    p.text(40, 528, '上手に', 'head')
    p.text(40, 566, '付き合う', 'head')
    tips = [('話題が変わったら', '新しい会話を始める'), ('長い資料は', '必要な部分だけ渡す'), ('途中の結果を', 'ファイルに書き出す')]
    for i, (a, b) in enumerate(tips):
        x = 200 + i * 324
        p.box(x, 492, 300, 96, INK, '#ffffff', 2.5)
        p.text(x + 150, 532, a, 'small', 'middle', MUTED)
        p.text(x + 150, 568, b, 'node', 'middle')
    p.text(200, 630, '机を広げるより、何を載せるかを選ぶほうが効く', 'small', color=MUTED)


def what_is_mcp(p):
    heading(p, 'MCP とは？', 'AI のアプリに外部のデータやツールをつなぐ共通規格')

    # 左：なぜ共通規格か（1つのサーバーを、対応したアプリで使い回す）
    panel(p, 36, 110, 540, 360, 'なぜ共通規格？', '1つ作れば、対応したアプリで使い回せる')
    for i, app in enumerate(['Claude', 'ChatGPT', 'VS Code']):
        y = 214 + i * 80
        p.box(60, y, 150, 56, INK, '#ffffff', 2.5)
        p.text(135, y + 36, app, 'node', 'middle')
        p.stroke([(214, y + 28), (282, 340)], KEY, 3)
    p.box(282, 320, 80, 40, KEY, KEY, 2.5, 20)
    p.text(322, 348, 'MCP', 'small', 'middle', '#ffffff')
    p.arrow(366, 340, 396, 340, KEY, 3)
    p.box(400, 270, 152, 140, INK, '#ffffff', 2.5)
    p.text(476, 330, 'サーバー', 'node', 'middle')
    p.text(476, 368, '1つ作るだけ', 'small', 'middle', MUTED)

    # 右：登場する3つの役割
    panel(p, 604, 110, 560, 360, '登場する3つの役割')
    p.box(628, 170, 300, 276, INK, '#ffffff', 2.5)
    p.text(652, 212, 'ホスト', 'node')
    p.text(744, 212, 'AI のアプリ', 'small', color=MUTED)
    p.box(652, 244, 252, 64, KEY, TINT, 2.5)
    p.text(778, 284, 'クライアント', 'node', 'middle', KEY)
    p.text(652, 360, 'サーバー1つにつき', 'small', color=MUTED)
    p.text(652, 394, 'クライアントが1つ', 'small', color=MUTED)
    p.arrow(908, 276, 962, 276, KEY, 3)
    p.box(966, 170, 174, 276, INK, '#ffffff', 2.5)
    p.text(1053, 212, 'サーバー', 'node', 'middle')
    for i, s in enumerate(['ツール', 'リソース', 'プロンプト']):
        y = 240 + i * 66
        p.box(986, y, 134, 50, KEY, TINT, 2, 10)
        p.text(1053, y + 33, s, 'small', 'middle', KEY)

    # 下：つなぎ方と注意
    p.text(40, 530, 'つなぎ方', 'head')
    card(p, 190, 490, 300, 140, 'ローカル', ['自分の PC の中', '標準入出力（stdio）'])
    card(p, 510, 490, 300, 140, 'リモート', ['提供元のサーバー', 'Streamable HTTP'])
    note(p, 834, 486, 330, 150, '⚠ 入れる前に', ['作った人と、与える権限を', '確かめる'])


def what_is_token(p):
    heading(p, 'トークンとは？', 'AI が文章を読み書きするときの数え方の単位')

    # 左：文字数とは一致しない（区切った数がトークン数）
    panel(p, 36, 110, 540, 360, '文字数とは一致しない', '区切り方は会社・モデルごとに違う')
    p.box(64, 204, 484, 56, INK, '#ffffff', 2.5)
    p.text(306, 241, '文章（送った文字の並び）', 'node', 'middle')
    p.arrow(110, 266, 110, 318, KEY, 3)
    p.text(132, 300, 'トークナイザーが細かく区切る', 'small', color=MUTED)
    x = 64
    for w in [58, 42, 74, 50, 38, 66, 54, 46]:
        p.box(x, 326, w, 46, KEY, TINT, 2, 8)
        x += w + 8
    p.text(306, 426, 'この区切りの数 ＝ トークン数', 'node', 'middle', KEY)

    # 右：トークンで決まるもの
    panel(p, 604, 110, 560, 360, 'トークンで決まるもの')
    rows = [('料金', '入力と出力のトークン数（API）'),
            ('一度に扱える量', 'コンテキストウィンドウの広さ'),
            ('使える速さ', '1分あたりに使える量')]
    for i, (a, b) in enumerate(rows):
        card(p, 628, 168 + i * 96, 512, 88, a, [b], muted_lines=True)

    # 下：日本語は数えて確かめる・文章以外も数える
    p.text(40, 530, '日本語は？', 'head')
    p.text(40, 566, '公式の目安なし', 'small', color=MUTED)
    card(p, 230, 486, 560, 150, '実際の文章で数えて確かめる', ['Anthropic：トークンを数える API', 'Google：count_tokens'], key=True)
    card(p, 814, 486, 350, 150, '文章以外も数える', ['画像・音声・動画も', 'トークンに換算する'])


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


def hooks_format(p):
    heading(p, 'Hooks で自動整形', '決まった場面で、自分のコマンドを必ず実行させる')

    # 左：動き
    panel(p, 36, 110, 560, 360, '動き', 'ファイルを書き換えるたびに')
    steps = [(198, '頼む', '「src/sample.js に1行足して」', False),
             (290, '書き換える', 'Claude Code が Edit・Write で', False),
             (392, '整形する', 'Hooks が Prettier を実行', True)]
    for y, head, sub, key in steps:
        p.box(60, y, 512, 56, KEY if key else INK, TINT if key else '#ffffff', 2.5)
        p.text(80, y + 37, head, 'node', color=KEY if key else INK)
        p.text(220, y + 36, sub, 'small', color=INK if key else MUTED)
    p.arrow(110, 258, 110, 286, KEY, 3)
    p.arrow(110, 350, 110, 388, KEY, 3)
    p.text(134, 377, 'PostToolUse（ツールを使ったあと）', 'small', color=KEY)

    # 右：CLAUDE.md に書くのとの違い
    panel(p, 614, 110, 550, 360, 'CLAUDE.md に書くのとの違い')
    card(p, 638, 172, 502, 124, '× CLAUDE.md に「整形して」', ['読ませる指示なので、忘れることがある'], head_color=MUTED)
    card(p, 638, 316, 502, 124, '✓ Hooks で Prettier を実行', ['頼まなくても、毎回必ず実行される'], key=True)

    # 下：設定・確かめる・注意
    card(p, 40, 486, 370, 150, '設定', ['.claude\\settings.json に書く', 'PostToolUse・Edit|Write'])
    card(p, 430, 486, 380, 150, '確かめる', ["'...' が \"...\" に変わる", '/hooks で一覧を見る'])
    note(p, 834, 486, 330, 150, '⚠ Windows では', ['Git Bash で実行される', 'Git for Windows が要る'])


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
    note(p, 614, 386, 550, 250, '⚠ 書き換える前に、許可を求められる',
         ['・読むだけの作業は、そのまま進む', '・書き換えやコマンドの実行の前に止まる', '・何をするかを読み、納得してから許可する'])


def claude_101_prompts(p):
    heading(p, 'Claude 101 のプロンプト集', '頼む・直す・試す・残す')

    # 左上：頼む（3つの要素）
    panel(p, 36, 110, 560, 300, '頼む：3つの要素を入れる')
    for i, (k, v) in enumerate([('状況', '誰が、何のために頼むのか'), ('タスク', '何をしてほしいのか'), ('ルール', '形式・長さ・トーン')]):
        y = 168 + i * 58
        p.box(60, y, 112, 46, KEY, TINT, 2, 10)
        p.text(116, y + 32, k, 'node', 'middle', KEY)
        p.text(192, y + 31, v, 'small')
    p.text(60, 382, '足りない情報は、先に聞き返してもらう', 'small', color=MUTED)

    # 右上：直す（出力は草案）
    panel(p, 614, 110, 550, 300, '直す：出力は草案')
    card(p, 638, 166, 502, 100, '平凡なら、情報を足す', ['読者・役割・制約'], muted_lines=True)
    card(p, 638, 282, 502, 100, '直しは具体的に頼む', ['場所と直し方を書く'], muted_lines=True)

    # 左下：試す（任せてよいか）
    panel(p, 36, 430, 680, 206, '試す：任せてよいか')
    for i, s in enumerate(['集める', '作らせる', '並べる', '直す']):
        x = 60 + i * 168
        p.box(x, 494, 128, 56, KEY if i == 3 else INK, TINT if i == 3 else '#ffffff', 2.5)
        p.text(x + 64, 531, s, 'node', 'middle', KEY if i == 3 else INK)
        if i < 3:
            p.arrow(x + 134, 522, x + 162, 522, KEY, 3)
    p.text(60, 604, '正解が分かる過去の仕事と並べて試す', 'small', color=MUTED)

    # 右下：残す（前提と手順）
    panel(p, 734, 430, 430, 206, '残す：前提と手順')
    card(p, 758, 486, 186, 126, 'プロジェクト', ['毎回の前提'], key=True)
    card(p, 958, 486, 182, 126, 'Skill', ['決まった手順'], key=True)


FIGURES = {
    'what-is-agent': what_is_agent,
    'what-is-context-window': what_is_context_window,
    'what-is-mcp': what_is_mcp,
    'what-is-token': what_is_token,
    'claude-md': claude_md,
    'hooks-format': hooks_format,
    'install-and-first-task': install_and_first_task,
    'claude-101-prompts': claude_101_prompts,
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
