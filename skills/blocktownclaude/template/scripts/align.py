"""Word timestamps for an existing voice-over (used by `narrate.mjs --engine=import`).

usage: python align.py <audio.wav>   ->  prints JSON [{"w": "word", "start": s, "end": s}, ...]
needs: faster-whisper  (run it as: uv run --python 3.11 --with faster-whisper python scripts/align.py x.wav)
"""
import json
import sys

from faster_whisper import WhisperModel

model = WhisperModel("small", device="cpu", compute_type="int8")
segments, _ = model.transcribe(sys.argv[1], language="en", word_timestamps=True, vad_filter=False)
words = []
for seg in segments:
    for w in seg.words or []:
        words.append({"w": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3)})
print(json.dumps(words))
