"""DotGothic16 を配信用の WOFF2 2 つに分ける。

元の TTF（2MB）をそのまま読み込むと初回表示が遅くなるため、
  - main：画面の文言（client/src・client/locale）、マスタデータのフィクスチャ、
          ASCII・かな・記号など、ほぼ必ず使う文字
  - rest：それ以外（チャットやプレイヤー名などで使われる漢字など）
に分け、CSS の unicode-range で必要になったときだけ rest を読み込ませる。
すべての文字はどちらかに入っているので、表示できる文字は元の TTF と変わらない。

画面の文言に新しい漢字を足しても表示は崩れない（rest が読み込まれるだけ）。
文言を大きく変えたときに作り直せば、main だけで済む画面が増える。

使い方（リポジトリのルートで実行。fontTools と brotli が必要）：
  pip install fonttools brotli
  python3 tools/font-subset/split_font.py
  → client/public/fonts/DotGothic16-Regular-{main,rest}.woff2 と
    client/src/fonts.css を上書きする
"""

from __future__ import annotations

from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[2]
SOURCE = Path(__file__).resolve().parent / "DotGothic16-Regular.ttf"
FONT_DIR = ROOT / "client" / "public" / "fonts"
CSS_PATH = ROOT / "client" / "src" / "fonts.css"
FAMILY = "DotGothic16"

TEXT_SOURCES = [
    "client/index.html",
    "client/src/**/*.ts",
    "client/src/**/*.tsx",
    "client/locale/**/*.json",
    "tests/server.tests/fixtures/resources/**/*.csv",
]

# 画面の文言に出てこなくても、入力やマスタデータで使われやすい範囲
BASE_RANGES = [
    (0x0020, 0x007E),  # ASCII
    (0x2000, 0x206F),  # 一般句読点
    (0x2190, 0x21FF),  # 矢印
    (0x25A0, 0x26FF),  # 図形・その他の記号
    (0x3000, 0x30FF),  # CJK の記号・ひらがな・カタカナ
    (0xFF00, 0xFFEF),  # 全角英数・半角カナ
]


def collect_main_codepoints(cmap: set[int]) -> set[int]:
    codepoints = {cp for start, end in BASE_RANGES for cp in range(start, end + 1)}
    for pattern in TEXT_SOURCES:
        for path in ROOT.glob(pattern):
            codepoints |= {ord(ch) for ch in path.read_text(encoding="utf-8", errors="ignore")}
    return codepoints & cmap


def to_unicode_range(include: set[int], exclude: set[int], cmap: set[int]) -> str:
    """include を含み exclude を含まない unicode-range を、できるだけ短く書く。

    フォントにない文字はどちらに入っていても表示に影響しないので、
    exclude 以外の連続した区間をまとめて書く（CSS が長くなりすぎないようにするため）。
    """
    first, last = min(cmap), max(cmap)
    ranges: list[tuple[int, int]] = []
    start: int | None = None
    for cp in range(first, last + 2):
        if cp in exclude or cp > last:
            if start is not None:
                ranges.append((start, cp - 1))
                start = None
        elif start is None:
            start = cp
    ranges = [(a, b) for a, b in ranges if any(cp in include for cp in range(a, b + 1))]
    return ", ".join(f"U+{a:X}" if a == b else f"U+{a:X}-{b:X}" for a, b in ranges)


def write_subset(name: str, codepoints: set[int]) -> str:
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = ["*"]
    options.name_IDs = ["*"]
    options.notdef_outline = True
    font = TTFont(SOURCE)
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=codepoints)
    subsetter.subset(font)
    file_name = f"DotGothic16-Regular-{name}.woff2"
    font.flavor = "woff2"
    font.save(FONT_DIR / file_name)
    return file_name


def font_face(file_name: str, unicode_range: str) -> str:
    return "\n".join(
        [
            "@font-face {",
            f"  font-family: '{FAMILY}';",
            f"  src: url('/fonts/{file_name}') format('woff2');",
            "  font-weight: 400;",
            "  font-style: normal;",
            "  font-display: swap;",
            f"  unicode-range: {unicode_range};",
            "}",
        ]
    )


def main() -> None:
    cmap = set(TTFont(SOURCE).getBestCmap())
    main_codepoints = collect_main_codepoints(cmap)
    rest_codepoints = cmap - main_codepoints

    main_file = write_subset("main", main_codepoints)
    rest_file = write_subset("rest", rest_codepoints)

    css = "\n\n".join(
        [
            "/* tools/font-subset/split_font.py で生成したファイル。手で編集しない。 */",
            font_face(main_file, to_unicode_range(main_codepoints, rest_codepoints, cmap)),
            font_face(rest_file, to_unicode_range(rest_codepoints, main_codepoints, cmap)),
        ]
    )
    CSS_PATH.write_text(css + "\n", encoding="utf-8")

    for file_name, count in ((main_file, len(main_codepoints)), (rest_file, len(rest_codepoints))):
        size_kb = (FONT_DIR / file_name).stat().st_size / 1024
        print(f"{file_name}: {count} 文字, {size_kb:.0f}KB")


if __name__ == "__main__":
    main()
