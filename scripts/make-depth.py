"""Depth maps for the hero photos (Depth Anything V2 Small, Apache-2.0, runs on CPU).

The hero shader (src/components/site/hero-depth.ts) needs one greyscale map per photo,
white = near. Run it again only when a photo in `heroPhotos` changes:

    uv venv /tmp/depth && source /tmp/depth/bin/activate
    uv pip install torch --index-url https://download.pytorch.org/whl/cpu
    uv pip install transformers pillow numpy opencv-python-headless
    python scripts/make-depth.py public/media/site/bg-*.webp

Writes public/media/site/depth/<name>.webp, 640px wide. It also prints the depth at any
`--probe x,y` (0 to 1 from the top left), which is how `focus` is chosen: put the probe on
a face and that plane stays still while the rest of the photo moves around it.
"""
import argparse
from pathlib import Path

import cv2
import numpy as np
import torch
from PIL import Image
from transformers import AutoImageProcessor, AutoModelForDepthEstimation

MODEL = "depth-anything/Depth-Anything-V2-Small-hf"
OUT = Path(__file__).resolve().parent.parent / "public/media/site/depth"
WIDTH = 640
MAX_BYTES = 25_000


def estimate(photo: Image.Image, processor, model) -> np.ndarray:
    """Relative inverse depth at the photo's own size, averaged with its mirror image to calm noise."""
    def run(image: Image.Image) -> np.ndarray:
        inputs = processor(images=image, return_tensors="pt", size={"height": 770, "width": 770})
        with torch.no_grad():
            out = model(**inputs)
        size = [(image.height, image.width)]
        return processor.post_process_depth_estimation(out, target_sizes=size)[0]["predicted_depth"].numpy()

    mirrored = run(photo.transpose(Image.Transpose.FLIP_LEFT_RIGHT))[:, ::-1]
    return (run(photo) + mirrored) / 2


def prepare(depth: np.ndarray, grow: int) -> np.ndarray:
    """Normalise, flatten faces and clothes into soft planes, then push silhouettes outward."""
    height = round(WIDTH * depth.shape[0] / depth.shape[1])
    d = cv2.resize(depth, (WIDTH, height), interpolation=cv2.INTER_AREA).astype(np.float32)
    lo, hi = np.percentile(d, (1, 99))
    d = np.clip((d - lo) / (hi - lo), 0, 1).astype(np.float32)
    # Spread the levels: a flag or a floor close to the lens otherwise takes most of the range.
    rank = np.searchsorted(np.sort(d, axis=None), d, side="right") / d.size
    d = (0.55 * d + 0.45 * rank).astype(np.float32)
    # Edge-preserving blur: relief inside one person fades, the step to the background stays.
    for _ in range(3):
        d = cv2.bilateralFilter(d, 0, 0.05, 8)
    # Dilate so a silhouette never samples its own edge, then feather so it stretches instead of tearing.
    d = cv2.dilate(d, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * grow + 1, 2 * grow + 1)))
    return np.clip(cv2.GaussianBlur(d, (0, 0), grow * 0.6), 0, 1)


def save(depth: np.ndarray, path: Path) -> int:
    image = Image.fromarray((depth * 255).round().astype(np.uint8))
    for quality in range(95, 20, -5):
        image.save(path, "WEBP", quality=quality, method=6)
        if path.stat().st_size < MAX_BYTES:
            break
    return path.stat().st_size


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("photos", nargs="+", type=Path)
    ap.add_argument("--probe", action="append", default=[], help="x,y from 0 to 1")
    ap.add_argument("--grow", type=int, default=2, help="silhouette dilation in depth-map pixels")
    ap.add_argument("--out", type=Path, default=OUT)
    args = ap.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    processor = AutoImageProcessor.from_pretrained(MODEL)
    model = AutoModelForDepthEstimation.from_pretrained(MODEL).eval()
    for path in args.photos:
        photo = Image.open(path).convert("RGB")
        depth = prepare(estimate(photo, processor, model), args.grow)
        size = save(depth, args.out / f"{path.stem}.webp")
        h, w = depth.shape
        probes = [f"{p}={depth[int(float(p.split(',')[1]) * h), int(float(p.split(',')[0]) * w)]:.2f}" for p in args.probe]
        print(f"{path.stem}: {w}x{h}, {size / 1000:.1f} kB", *probes)


if __name__ == "__main__":
    main()
