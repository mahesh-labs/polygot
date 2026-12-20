#!/usr/bin/env python3
"""
Polygot Animated YouTube Shorts Renderer (#8).
Inspired by clean stroke-by-stroke letter-writing videos (e.g. C7oebqj3PCY).
Generates a crisp 1080x1920 vertical frame sequence + optional MP4 (via ffmpeg)
directly from Polygot's live stroke packs (courses/strokes/*.json).

Usage:
  python3 scripts/render-youtube-short.py --pack courses/strokes/malayalam.json --glyph "അ" --romaji "a" --out /tmp/short_a
"""
import argparse, json, math, os, shutil, subprocess, sys
from pathlib import Path

def lerp(a, b, t):
    return a + (b - a) * t

def load_glyph_strokes(pack_path, glyph):
    data = json.load(open(pack_path, encoding="utf-8"))
    strokes = data.get(glyph) or (data.get("strokes") or {}).get(glyph)
    if not strokes:
        raise SystemExit(f"Glyph {glyph!r} not found in {pack_path}")
    return strokes

def render_with_pillow(strokes, glyph, romaji, title, out_dir):
    try:
        from PIL import Image, ImageDraw, ImageFont
    except ImportError:
        raise SystemExit("Pillow not installed. Run: pip install pillow")

    W, H = 1080, 1920
    FPS = 30
    PALETTE = [(250, 204, 21), (56, 189, 248), (52, 211, 153), (251, 113, 133), (167, 139, 250)]
    BG = (15, 23, 42)
    CARD = (30, 41, 59)
    BORDER = (71, 85, 105)
    CYAN = (56, 189, 248)
    CORAL = (251, 113, 133)

    os.makedirs(out_dir, exist_ok=True)
    frames_dir = os.path.join(out_dir, "frames")
    os.makedirs(frames_dir, exist_ok=True)

    def load_font(sz):
        for fp in [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf",
            "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
        ]:
            if os.path.exists(fp):
                return ImageFont.truetype(fp, sz)
        return ImageFont.load_default()

    f_title = load_font(56)
    f_sub = load_font(38)
    f_cta = load_font(34)

    box_size = 780
    bx = (W - box_size) // 2
    by = 500
    pad = 85

    def to_px(pt):
        return (bx + pad + pt[0] * (box_size - pad * 2), by + pad + pt[1] * (box_size - pad * 2))

    # Build timeline frames (length-proportional!)
    px_strokes = [[to_px(p) for p in st] for st in strokes if len(st) >= 1]
    frame_idx = 0

    def save_base_and_strokes(active_i, frac):
        nonlocal frame_idx
        img = Image.new("RGB", (W, H), BG)
        draw = ImageDraw.Draw(img)

        # Header
        draw.text((W // 2, 180), title, fill=(248, 250, 252), font=f_title, anchor="mm")
        draw.text((W // 2, 265), f'Sound: "{romaji}"  •  {len(px_strokes)} stroke(s)', fill=(148, 163, 184), font=f_sub, anchor="mm")

        # Main writing card
        draw.rounded_rectangle([bx, by, bx + box_size, by + box_size], radius=48, fill=CARD, outline=BORDER, width=8)
        # Top (cyan) & Bottom (coral) writing lines
        top_y = by + int(box_size * 0.24)
        bot_y = by + int(box_size * 0.76)
        draw.line([(bx + 28, top_y), (bx + box_size - 28, top_y)], fill=CYAN, width=4)
        draw.line([(bx + 28, bot_y), (bx + box_size - 28, bot_y)], fill=CORAL, width=4)

        for si, pts in enumerate(px_strokes):
            if si > active_i:
                break
            col = PALETTE[si % len(PALETTE)] if si == active_i else (248, 250, 252)
            if len(pts) == 1 or math.hypot(pts[-1][0] - pts[0][0], pts[-1][1] - pts[0][1]) < 3:
                x, y = pts[0]
                draw.ellipse([x - 18, y - 18, x + 18, y + 18], fill=col)
                continue
            limit = len(pts) if si < active_i else max(2, int(round(lerp(1, len(pts), frac))))
            sub = pts[:limit]
            draw.line(sub, fill=col, width=26, joint="curve")
            for p in (sub[0], sub[-1]):
                draw.ellipse([p[0] - 13, p[1] - 13, p[0] + 13, p[1] + 13], fill=col)
            if si == active_i:
                tip = sub[-1]
                draw.ellipse([tip[0] - 20, tip[1] - 20, tip[0] + 20, tip[1] + 20], fill=(255, 255, 255), outline=col, width=6)

        # Footer CTA
        draw.text((W // 2, 1520), "Learn with Poly The Goat", fill=(52, 211, 153), font=f_sub, anchor="mm")
        draw.text((W // 2, 1590), "polygot-app.pages.dev", fill=(148, 163, 184), font=f_cta, anchor="mm")

        img.save(os.path.join(frames_dir, f"frame_{frame_idx:04d}.png"))
        frame_idx += 1

    # Intro pause
    for _ in range(10):
        save_base_and_strokes(-1, 0)
    # Length-proportional animation per stroke
    for si, pts in enumerate(px_strokes):
        total_len = sum(math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) for i in range(1, len(pts)))
        n_frames = max(12, min(60, int(total_len / 22)))
        for fi in range(n_frames):
            save_base_and_strokes(si, (fi + 1) / n_frames)
        for _ in range(6):
            save_base_and_strokes(si, 1.0)
    # Outro hold
    for _ in range(FPS):
        save_base_and_strokes(len(px_strokes), 1.0)

    mp4_path = os.path.join(out_dir, "short.mp4")
    if shutil.which("ffmpeg"):
        subprocess.run([
            "ffmpeg", "-y", "-framerate", str(FPS),
            "-i", os.path.join(frames_dir, "frame_%04d.png"),
            "-c:v", "libx264", "-pix_fmt", "yuv420p", mp4_path
        ], check=True)
        print(f"Rendered MP4: {mp4_path} ({frame_idx} frames)")
    else:
        print(f"Rendered {frame_idx} PNG frames to {frames_dir} (install ffmpeg to encode short.mp4)")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pack", required=True, help="Path to courses/strokes/*.json")
    ap.add_argument("--glyph", required=True, help="Character to animate")
    ap.add_argument("--romaji", default="", help="Pronunciation label")
    ap.add_argument("--title", default="How to Write", help="Video title")
    ap.add_argument("--out", required=True, help="Output directory")
    args = ap.parse_args()
    strokes = load_glyph_strokes(args.pack, args.glyph)
    render_with_pillow(strokes, args.glyph, args.romaji, args.title, args.out)

if __name__ == "__main__":
    main()
