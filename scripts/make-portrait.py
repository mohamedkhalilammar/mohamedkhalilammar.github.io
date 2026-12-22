"""Layers for the lit portrait in the Path section (src/components/site/portrait-light.ts). Runs on CPU.

    uv venv ~/.cache/portrait-venv && source ~/.cache/portrait-venv/bin/activate
    uv pip install onnxruntime pillow numpy opencv-python-headless
    curl -L -o depth.onnx https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/main/onnx/model.onnx
    python scripts/make-portrait.py <original photo> depth.onnx

Writes public/media/site/portrait/photo.webp (the crop, without the printed frame, logos and date)
and maps.webp (red, green = surface normal; blue = matte, white on Khalil).
"""
import sys
from pathlib import Path

import cv2
import numpy as np
import onnxruntime as ort

OUT = Path(__file__).resolve().parent.parent / "public/media/site/portrait"
X, Y, W, H = 392, 54, 1000, 1045  # inside the frame and between the two corner logos
MAP_W = 800


def depth_of(photo: np.ndarray, model: str) -> np.ndarray:
    side = 770
    x = cv2.resize(photo, (side, side), interpolation=cv2.INTER_AREA)[:, :, ::-1].astype(np.float32) / 255
    x = (x - (0.485, 0.456, 0.406)) / (0.229, 0.224, 0.225)
    options = ort.SessionOptions()
    options.intra_op_num_threads = 6
    net = ort.InferenceSession(model, options)
    d = net.run(None, {net.get_inputs()[0].name: x.transpose(2, 0, 1)[None].astype(np.float32)})[0].squeeze()
    lo, hi = np.percentile(d, (1, 99))
    return cv2.resize(np.clip((d - lo) / (hi - lo), 0, 1), (photo.shape[1], photo.shape[0]), interpolation=cv2.INTER_CUBIC)


def matte_of(photo: np.ndarray, depth: np.ndarray) -> np.ndarray:
    level, _ = cv2.threshold((depth * 255).astype(np.uint8), 0, 255, cv2.THRESH_OTSU)
    near = (depth * 255 > level).astype(np.uint8)
    sure = cv2.erode(near, np.ones((25, 25), np.uint8))
    maybe = cv2.dilate(near, np.ones((25, 25), np.uint8))
    mask = np.where(sure > 0, cv2.GC_FGD, np.where(near > 0, cv2.GC_PR_FGD, np.where(maybe > 0, cv2.GC_PR_BGD, cv2.GC_BGD))).astype(np.uint8)
    cv2.grabCut(photo, mask, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
    m = np.isin(mask, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
    count, labels, stats, _ = cv2.connectedComponentsWithStats(m)
    m = (labels == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    return cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.3)


def normals_of(photo: np.ndarray, depth: np.ndarray, matte: np.ndarray) -> np.ndarray:
    # Shape of the body from depth, blurred inside the matte so the wall never leaks into it.
    def inside(a: np.ndarray, s: float) -> np.ndarray:
        return cv2.GaussianBlur(a * matte, (0, 0), s) / (cv2.GaussianBlur(matte, (0, 0), s) + 1e-3)
    body = inside(depth, 5) * 230
    # The body also rounds away from the lens at its outline.
    body += np.sqrt(np.clip(cv2.GaussianBlur(matte, (0, 0), 22) * 2 - 1, 0, 1)) * 26
    grey = cv2.cvtColor(photo, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
    fine = cv2.GaussianBlur(grey, (0, 0), 1.2) - cv2.GaussianBlur(grey, (0, 0), 9)
    height = (body * matte + fine * (7 * (1 - matte) + 2.5 * matte)).astype(np.float32)
    gx = cv2.Sobel(height, cv2.CV_32F, 1, 0, ksize=3) / 8
    gy = cv2.Sobel(height, cv2.CV_32F, 0, 1, ksize=3) / 8
    n = np.dstack((-gx, -gy, np.ones_like(gx)))
    return n / np.linalg.norm(n, axis=2, keepdims=True)


def main() -> None:
    source, model = sys.argv[1:3]
    photo = cv2.imread(source)[Y:Y + H, X:X + W]
    depth = depth_of(photo, model)
    matte = matte_of(photo, depth)
    n = normals_of(photo, depth, matte)
    maps = np.dstack((matte, n[:, :, 1] * 0.5 + 0.5, n[:, :, 0] * 0.5 + 0.5))  # OpenCV order: blue, green, red
    maps = cv2.resize(maps, (MAP_W, round(MAP_W * H / W)), interpolation=cv2.INTER_AREA)
    OUT.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(OUT / "photo.webp"), photo, [cv2.IMWRITE_WEBP_QUALITY, 84])
    cv2.imwrite(str(OUT / "maps.webp"), np.clip(maps * 255, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
    for f in sorted(OUT.glob("*.webp")):
        print(f.name, f.stat().st_size // 1000, "kB")


if __name__ == "__main__":
    main()
