"""SNS 用のプレビュー画像（OGP 画像、1200x630）を生成する。

ログイン画面のヒーロー（client/src/pages/Auth.tsx）と同じ構成にしている。
  - 背景：client/public/image/auth/throne-hall.png（1200x1200）の下側 1200x630（ステージ）
  - キャラ・敵：Auth.tsx の stageSprites と同じ割合で重ねる（素材は加工しない）
  - タイトルとキャッチコピー：client/locale/auth/Auth.json の heroTitle・heroTagline

Auth.tsx の配置や文言を変えたら、下の STAGE_SPRITES と合わせてから作り直す。

使い方（リポジトリのルートで実行。Pillow が必要）：
  python3 tools/ogp/generate_ogp.py
  → client/public/image/ogp/ogp.png を上書きする
"""

from __future__ import annotations

import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT / "client" / "public"
FONT_SOURCE = ROOT / "tools" / "font-subset" / "DotGothic16-Regular.ttf"
OUTPUT = PUBLIC / "image" / "ogp" / "ogp.png"

WIDTH, HEIGHT = 1200, 630

# client/src/theme/tokens.ts の palette と同じ色
CREAM = (0xFF, 0xF7, 0xE8)
NAVY = (0x1A, 0x0F, 0x33)
GOLD300 = (0xF2, 0xD2, 0x7A)

# Auth.tsx の stageSprites と同じ（ステージ 1200x630 に対する left・top・width の %）
STAGE_SPRITES = [
    {"src": "image/battle/Enemy86.png", "left": 44, "top": 40.6, "width": 12, "pixelated": True},
    {"src": "image/battle/Enemy100.png", "left": 1.3, "top": 61.9, "width": 20, "pixelated": True},
    {"src": "image/battle/Enemy49.png", "left": 21.8, "top": 64.1, "width": 16, "pixelated": True},
    {"src": "image/battle/Enemy30.png", "left": 38.8, "top": 72.4, "width": 8, "pixelated": True},
    {"src": "image/character/ch175_hero.png", "left": 53.3, "top": 62.9, "width": 12.25},
    {"src": "image/character/ch109_hero.png", "left": 66.7, "top": 63.2, "width": 12.25},
    {"src": "image/character/ch173_hero.png", "left": 84.2, "top": 56, "width": 15, "floating": True},
    {"src": "image/battle/Enemy2.png", "left": 24.75, "top": 18.4, "width": 8, "pixelated": True},
    {"src": "image/battle/Enemy62.png", "left": 67.25, "top": 18.4, "width": 8, "pixelated": True},
]


def load_font(size: int) -> ImageFont.FreeTypeFont:
    # 配信用の WOFF2 は文字を分割しているので、元の TTF を使う
    return ImageFont.truetype(str(FONT_SOURCE), size)


def draw_outlined_text(
    draw: ImageDraw.ImageDraw,
    center: tuple[float, float],
    text: str,
    font: ImageFont.FreeTypeFont,
    fill: tuple[int, int, int],
    outline: int,
) -> None:
    # Auth.tsx の textShadow（上下左右にずらした紺の影）と同じ縁取り
    x, y = center
    for dx in (-outline, outline):
        for dy in (-outline, outline):
            draw.text((x + dx, y + dy), text, font=font, fill=NAVY, anchor="mm")
    draw.text((x, y), text, font=font, fill=fill, anchor="mm")


def main() -> None:
    background = Image.open(PUBLIC / "image" / "auth" / "throne-hall.png").convert("RGBA")
    canvas = background.crop((0, background.height - HEIGHT, WIDTH, background.height))

    # 宙に浮いているキャラの足元の影
    shadow_layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    shadow_draw = ImageDraw.Draw(shadow_layer)
    for sprite in STAGE_SPRITES:
        if not sprite.get("floating"):
            continue
        left = (sprite["left"] + sprite["width"] * 0.25) / 100 * WIDTH
        top = 0.955 * HEIGHT
        shadow_draw.ellipse(
            (left, top, left + sprite["width"] * 0.5 / 100 * WIDTH, top + 0.03 * HEIGHT),
            fill=(0, 0, 0, 115),
        )
    canvas = Image.alpha_composite(canvas, shadow_layer.filter(ImageFilter.GaussianBlur(4)))

    for sprite in STAGE_SPRITES:
        image = Image.open(PUBLIC / sprite["src"]).convert("RGBA")
        width = round(sprite["width"] / 100 * WIDTH)
        height = round(image.height * width / image.width)
        resample = Image.Resampling.NEAREST if sprite.get("pixelated") else Image.Resampling.LANCZOS
        image = image.resize((width, height), resample)
        canvas.alpha_composite(image, (round(sprite["left"] / 100 * WIDTH), round(sprite["top"] / 100 * HEIGHT)))

    locale = json.loads((ROOT / "client" / "locale" / "auth" / "Auth.json").read_text(encoding="utf-8"))
    draw = ImageDraw.Draw(canvas)
    # 玉座の上端（ステージの上から 192px）より上の空いている所に置く
    draw_outlined_text(draw, (WIDTH / 2, 66), locale["heroTitle"], load_font(96), CREAM, 4)
    draw_outlined_text(draw, (WIDTH / 2, 138), locale["heroTagline"], load_font(30), GOLD300, 2)

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    canvas.convert("RGB").save(OUTPUT, optimize=True)
    print(f"wrote {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
