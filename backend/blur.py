import cv2
import os
import subprocess
import urllib.request
from ultralytics import YOLO


MODEL_PATH = "yolov8n-face.pt"
MODEL_URL  = (
    "https://github.com/akanametov/yolo-face/releases/download/1.0.0/yolov8n-face.pt"
)

def _ensure_model():
    if not os.path.exists(MODEL_PATH):
        print(f"[blur] Downloading {MODEL_PATH} from GitHub releases…")
        urllib.request.urlretrieve(MODEL_URL, MODEL_PATH)
        print(f"[blur] Download complete → {MODEL_PATH}")

_ensure_model()
model = YOLO(MODEL_PATH)


def _ensure_odd(n):
    """Kernel size for GaussianBlur must be a positive odd number >= 1."""
    n = max(1, int(n))
    return n if n % 2 == 1 else n + 1


def _detect_faces(img_bgr, conf=0.4):
    """
    Run YOLOv8 face detection on a BGR image.
    Returns a list of (x1, y1, x2, y2) ints, clamped to image bounds.
    """
    h, w = img_bgr.shape[:2]
    results = model(img_bgr, verbose=False, conf=conf)[0]
    boxes = []
    for box in results.boxes:
        x1, y1, x2, y2 = map(int, box.xyxy[0].tolist())
        x1, y1 = max(0, x1), max(0, y1)
        x2, y2 = min(w, x2), min(h, y2)
        if x2 > x1 and y2 > y1:
            boxes.append((x1, y1, x2, y2))
    return boxes


def _blur_boxes(img, boxes, ksize):
    """Apply Gaussian blur inside each bounding box in-place."""
    for (x1, y1, x2, y2) in boxes:
        roi = img[y1:y2, x1:x2]
        if roi.size == 0:
            continue
        img[y1:y2, x1:x2] = cv2.GaussianBlur(roi, (ksize, ksize), 0)
    return img



def blur_faces(image_path, output_path, intensity=51):
    img = cv2.imread(image_path)
    if img is None:
        raise ValueError(f"Could not read image: {image_path}")

    ksize = _ensure_odd(intensity)
    boxes = _detect_faces(img)
    img = _blur_boxes(img, boxes, ksize)

    cv2.imwrite(output_path, img)
    print(f"Image: {len(boxes)} face(s) blurred -> {output_path}")



def blur_video(input_path, output_path, intensity=51, skip_frames=2):
    cap = cv2.VideoCapture(input_path)
    if not cap.isOpened():
        raise ValueError(f"Cannot open video: {input_path}")

    width  = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    fps    = cap.get(cv2.CAP_PROP_FPS) or 25

    ksize = _ensure_odd(intensity)

    tmp_path = output_path + "_raw.mp4"
    fourcc   = cv2.VideoWriter_fourcc(*"mp4v")
    writer   = cv2.VideoWriter(tmp_path, fourcc, fps, (width, height))
    if not writer.isOpened():
        raise ValueError("VideoWriter failed to open")

    frame_count     = 0
    processed_count = 0
    last_boxes      = []  

    while True:
        ret, frame = cap.read()
        if not ret:
            break

        frame_count += 1

        if frame_count % skip_frames == 0:
            try:
                last_boxes = _detect_faces(frame)
            except Exception as e:
                print(f"  Detection error on frame {frame_count}: {e}")
                last_boxes = []
            processed_count += 1

        frame = _blur_boxes(frame, last_boxes, ksize)
        writer.write(frame)

    cap.release()
    writer.release()

    print(f"Video: {frame_count} total frames, {processed_count} detected -> {output_path}")

    result = subprocess.run([
        "ffmpeg", "-y",
        "-i", tmp_path,
        "-vcodec", "libx264",
        "-pix_fmt", "yuv420p",    
        "-movflags", "+faststart", 
        "-crf", "23",
        output_path,
    ], capture_output=True, text=True)

    os.remove(tmp_path)

    if result.returncode != 0:
        raise RuntimeError(f"ffmpeg re-encoding failed:\n{result.stderr}")



def blur_frame_realtime(frame, intensity=51):
    """
    Accepts a BGR numpy frame, returns a BGR numpy frame with faces blurred.
    No disk I/O — designed for low-latency realtime use.
    """
    ksize = _ensure_odd(intensity)
    boxes = _detect_faces(frame)
    return _blur_boxes(frame, boxes, ksize)