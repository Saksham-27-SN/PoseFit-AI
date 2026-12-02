"""Offline evaluation for manually annotated, consented workout videos."""

import argparse
import json
import math
import time
from collections import Counter
from pathlib import Path

RULES = json.loads((Path(__file__).resolve().parents[1] / "frontend/src/vision/rules.json").read_text())
TRACKING = RULES["tracking"]


def angle(a, b, c, aspect):
    import numpy as np

    scale = np.array([aspect, 1.0])
    left = (np.asarray(a[:2]) - np.asarray(b[:2])) * scale
    right = (np.asarray(c[:2]) - np.asarray(b[:2])) * scale
    scale = np.linalg.norm(left) * np.linalg.norm(right)
    if not math.isfinite(scale) or scale < 1e-9:
        return None
    return float(np.degrees(np.arccos(np.clip(np.dot(left, right) / scale, -1, 1))))


class Cycle:
    """Mirrors the browser's filtered, visibility-gated cycle transitions."""

    def __init__(self, exercise):
        self.cfg = RULES[exercise]
        self.reset()

    def reset(self):
        self.filtered = None
        self.last = -math.inf
        self.phase = "extending"
        self.stable = None

    def sample(self, raw, millis):
        if raw is None or not math.isfinite(raw):
            self.reset()
            return False, None
        if millis - self.last > TRACKING["gapMs"]:
            self.reset()
        self.last = millis
        a = self.filtered = raw if self.filtered is None else self.filtered + TRACKING["smoothing"] * (raw - self.filtered)
        cfg = self.cfg
        if self.phase in ("extending", "completed"):
            if a >= cfg["extended"]:
                if self.stable is None:
                    self.stable = millis
                if millis - self.stable >= TRACKING["confirmMs"]:
                    self.phase = "ready"
                    self.peak = a
            else:
                self.stable = None
        elif self.phase == "ready":
            self.peak = max(self.peak, a)
            if a < cfg["extended"] - cfg["departure"]:
                self.started, self.low, self.phase, self.stable = millis, a, "flexing", None
        else:
            self.low = min(a, self.low)
            if a <= cfg["contracted"]:
                self.phase = "bottom"
            if self.phase == "bottom" and a > self.low + cfg["rebound"]:
                self.phase = "returning"
            if millis - self.started > cfg["maxMs"]:
                self.phase, self.stable = "extending", None
            elif a >= cfg["extended"]:
                self.phase, self.stable = "completed", millis
                if self.low <= cfg["contracted"] and self.peak - self.low >= cfg["minRange"]:
                    complete = millis - self.started >= cfg["minMs"]
                    return complete, None if complete else "fast_movement"
                return False, "partial_rep"
        return False, None


def visible(point):
    return (point and all(math.isfinite(x) for x in point[:3])
            and 0 <= point[0] <= 1 and 0 <= point[1] <= 1 and point[2] >= TRACKING["visibility"])


def reading(points, side, exercise, aspect):
    i = 0 if side == "left" else 1
    shoulder, elbow, wrist, hip, knee, ankle = (points[j+i] for j in (11, 13, 15, 23, 25, 27))
    joints = (hip, knee, ankle) if exercise == "squat" else (shoulder, elbow, wrist)
    if not all(visible(p) for p in joints):
        return None, None, 0
    measure = angle(*joints, aspect)
    posture = None
    if exercise == "squat" and visible(shoulder):
        posture = angle(shoulder, hip, (hip[0], hip[1]-1), aspect)
    elif exercise == "curl" and visible(hip):
        posture = angle(hip, shoulder, elbow, aspect)
    return measure, posture, sum(p[2] for p in joints)/3 if measure is not None else 0


def evaluate_video(video, exercise, arm, model, landmarks_file=None):
    import cv2
    import mediapipe as mp

    cap = cv2.VideoCapture(str(video))
    if not cap.isOpened():
        cap.release()
        raise ValueError(f"Could not open {video}")
    source_fps = cap.get(cv2.CAP_PROP_FPS)
    if not math.isfinite(source_fps) or source_fps <= 0:
        cap.release()
        raise ValueError(f"Could not determine source FPS for {video}")
    opts = mp.tasks.vision.PoseLandmarkerOptions(
        base_options=mp.tasks.BaseOptions(model_asset_path=str(model)),
        running_mode=mp.tasks.vision.RunningMode.VIDEO, num_poses=1,
        min_pose_detection_confidence=.55, min_pose_presence_confidence=.55, min_tracking_confidence=.55,
    )
    start = time.perf_counter()
    frames = processed = 0
    latencies, events = [], []
    counts, latest, deviations = Counter(), {}, {}
    cycles = {side: Cycle(exercise) for side in ("left", "right")}
    squat_side, squat_last = None, -math.inf
    previous = -math.inf
    try:
        with mp.tasks.vision.PoseLandmarker.create_from_options(opts) as landmarker:
            while True:
                ok, bgr = cap.read()
                if not ok:
                    break
                ts = round(frames * 1000 / source_fps)
                frames += 1
                if ts - previous < 39:
                    continue
                previous = ts
                rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
                image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
                before = time.perf_counter()
                result = landmarker.detect_for_video(image, ts)
                latencies.append((time.perf_counter()-before)*1000)
                processed += 1
                points = [(p.x, p.y, p.visibility) for p in result.pose_landmarks[0]] if result.pose_landmarks else [None]*33
                aspect = bgr.shape[1]/bgr.shape[0]
                metrics = {side: reading(points, side, exercise, aspect) for side in cycles}
                if exercise == "squat":
                    if squat_side is None or ts-squat_last > TRACKING["gapMs"]:
                        deviations.pop(squat_side, None)
                        squat_side = max(metrics, key=lambda body_side: metrics[body_side][2])
                    if metrics[squat_side][0] is not None:
                        squat_last = ts
                    sides = [squat_side]
                else:
                    sides = list(cycles) if arm == "both" else [arm]
                frame_angles = {}
                for side in sides:
                    current, posture, _ = metrics[side]
                    cycle = cycles[side]
                    rep, rule = cycle.sample(current, ts)
                    counts[side] += rep
                    frame_angles[side] = cycle.filtered
                    since, active = deviations.get(side, (ts, False))
                    threshold = RULES[exercise]["posture"] - (TRACKING["postureRelease"] if active else 0)
                    if posture is None or posture < threshold or cycle.phase not in ("flexing", "bottom", "returning"):
                        deviations.pop(side, None)
                    else:
                        if not active and ts-since >= TRACKING["postureDwellMs"]:
                            active = True
                            rule = rule or ("torso_lean" if exercise == "squat" else "upper_arm_drift")
                        deviations[side] = (since, active)
                    if rule and (rule in ("partial_rep", "fast_movement") or ts-latest.get((rule,side),-math.inf)>=1400):
                        events.append({"rule":rule, "time_s":ts/1000, "side":side})
                        latest[(rule,side)] = ts
                if landmarks_file:
                    landmarks_file.write(json.dumps({"time_s":ts/1000, "aspect":aspect,
                                                     "landmarks":points, "angles":frame_angles})+"\n")
    finally:
        cap.release()
    if not processed:
        raise ValueError(f"No video frames processed for {video}")
    reps = min(counts.values(), default=0) if exercise == "curl" and arm == "both" else sum(counts.values())
    return {"reps":reps, "events":events, "frames":processed, "seconds":time.perf_counter()-start, "latencies":latencies}


def compare(predicted, reference, tolerance):
    # Match each rule independently in chronological order, with one detection per annotation.
    tp = 0
    for rule in {event["rule"] for event in predicted + reference}:
        p = sorted(event["time_s"] for event in predicted if event["rule"] == rule)
        r = sorted(event["time_s"] for event in reference if event["rule"] == rule)
        i = j = 0
        while i < len(p) and j < len(r):
            if abs(p[i]-r[j]) <= tolerance:
                tp += 1
                i += 1
                j += 1
            elif p[i] < r[j]:
                i += 1
            else:
                j += 1
    return tp, len(predicted)-tp, len(reference)-tp


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("annotations", type=Path)
    parser.add_argument("--model", type=Path, required=True)
    parser.add_argument("--split", default="evaluation", choices=["development","evaluation"])
    parser.add_argument("--landmarks-dir", type=Path, help="Optional directory for derived landmarks. Use with consent.")
    parser.add_argument("--tolerance", type=float, default=.75, help="Acceptable event matching error in seconds.")
    args = parser.parse_args()
    if args.tolerance < 0:
        parser.error("--tolerance must be nonnegative")
    annotations = json.loads(args.annotations.read_text(encoding="utf-8"))
    clips = [clip for clip in annotations["clips"] if clip["split"] == args.split]
    if not clips:
        parser.error("No annotated clips in the selected split")
    summary, errors, latencies = [], [], []
    tp = fp = fn = frames = 0
    seconds = 0
    for i, clip in enumerate(clips):
        video = args.annotations.parent / clip["video"]
        params = (video, clip["exercise"], clip.get("arm", "right"), args.model)
        if args.landmarks_dir:
            args.landmarks_dir.mkdir(parents=True, exist_ok=True)
            with (args.landmarks_dir / f"clip-{i+1}.jsonl").open("x",encoding="utf-8") as out:
                result = evaluate_video(*params, landmarks_file=out)
        else:
            result = evaluate_video(*params)
        errors.append(abs(result["reps"] - clip["reps"]))
        matches = compare(result["events"], clip["events"], args.tolerance)
        tp, fp, fn = (tp+matches[0], fp+matches[1], fn+matches[2])
        frames += result["frames"]
        seconds += result["seconds"]
        latencies.extend(result["latencies"])
        summary.append({"video":clip["video"], "predicted_reps":result["reps"], "reference_reps":clip["reps"]})
    precision = tp/(tp+fp) if tp+fp else None
    recall = tp/(tp+fn) if tp+fn else None
    print(json.dumps({"clips":summary, "rep_mae":sum(errors)/len(errors),
                      "exact_rep_agreement":errors.count(0)/len(errors), "precision":precision, "recall":recall,
                      "f1":2*tp/(2*tp+fp+fn) if tp+fp+fn else None, "tp":tp,"fp":fp,"fn":fn,
                      "processing_fps":frames/seconds, "mean_inference_ms":sum(latencies)/len(latencies)},
                     indent=2))


if __name__ == "__main__":
    main()
