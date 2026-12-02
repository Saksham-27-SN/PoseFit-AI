# Offline evaluation

1. Obtain written consent for capture, annotation, model evaluation, retention, and any derivation or sharing of landmarks. Use participant codes, collect only the needed views, and retain footage and landmark exports outside the repository. Withdraw consented samples according to the study protocol.
2. Record isolated sets under a range of lighting conditions, viewpoints, movement speeds, and visibility. Annotate reference completed reps and timestamps of observed rules using the exercise definitions. For both-arm curls, count matched left-right pairs within the clip. Use one set per clip.
3. Split by participant before tuning thresholds. Use the development split to choose thresholds and review borderline cases. Freeze the thresholds and report the held-out evaluation split separately. Keep annotators independent where possible or document how disagreements were resolved.
4. Copy and fill [annotations.template.json](annotations.template.json) with entries in `clips` using the field types shown under `clip_fields`. Use timestamps in seconds from each clip start. Record viewing conditions under `conditions`. Include empty event arrays where no rule events were observed.
5. From `backend/`, install the offline dependencies and run the script against the downloaded model.

```sh
uv sync --locked --extra evaluation
uv run --locked --extra evaluation python ../evaluation/evaluate.py ../evaluation/annotations.json --model ../frontend/public/models/pose_landmarker_lite.task
```

Add `--split development` to evaluate the development data. Add `--landmarks-dir PATH` to opt into derived JSON lines containing time, aspect ratio, visibility, and angles. OpenCV decodes frames and converts BGR into RGB. MediaPipe Tasks extracts the landmarks. NumPy computes the aspect-corrected dot-product angles. The browser and offline cycle use the same thresholds, gating rules, and [synthetic fixtures](synthetic_cycles.json). Offline uses constant-frame-rate video timestamps derived from source FPS, so convert variable-frame-rate inputs before comparing event timing. Browser timing uses live frame timestamps. Offline processing omits rest timers, target caps, and experimental recognition.

Repetition MAE is the mean absolute difference between predicted and annotated counts. Exact agreement is the fraction of clips with matching counts. Rule events are matched one-to-one within the stated tolerance for the same rule within each clip. Precision, recall, and F1 are reported across matched events. Undefined metrics are emitted as `null`. Processing FPS includes decoding and processing, while mean inference latency times the MediaPipe call. Report these separately for capture or hardware conditions if you have enough consented samples. Synthetic parity checks are engineering validation only.
