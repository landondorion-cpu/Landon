#!/usr/bin/env python3
"""yt-dlp -> transcript -> clips -> Postiz, driven from a Claude chat.

Subcommands:
  fetch URL                     download a video with yt-dlp into work/<id>/
  transcribe VIDEO              faster-whisper transcript -> <video>.transcript.json/.txt
  cut VIDEO CLIPS_JSON          cut clips (9:16 by default, burned captions) -> clips/
  integrations                  list connected Postiz channels
  post FILE --channel ID ...    upload a clip to Postiz and create a post

The "ClipzAI" step is Claude itself: it reads the timestamped transcript and
writes CLIPS_JSON ([{"start": 12.3, "end": 48.0, "title": "...", "caption": "..."}]).
"""
import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
WORK = ROOT / "work"
POSTIZ_URL = os.environ.get("POSTIZ_URL", "https://api.postiz.com/public/v1").rstrip("/")


# ---------- yt-dlp ----------
def cmd_fetch(a):
    WORK.mkdir(exist_ok=True)
    cmd = [
        sys.executable, "-m", "yt_dlp", a.url,
        "-f", f"bv*[height<={a.max_height}]+ba/b[height<={a.max_height}]/b",
        "--merge-output-format", "mp4",
        "-o", str(WORK / "%(id)s" / "source.%(ext)s"),
        "--write-info-json", "--no-playlist",
        "--print", "after_move:filepath",
    ]
    cookies = a.cookies or os.environ.get("YTDLP_COOKIES")
    if cookies:
        cmd += ["--cookies", cookies]
    subprocess.run(cmd, check=True)


# ---------- transcription ----------
def cmd_transcribe(a):
    from faster_whisper import WhisperModel

    video = Path(a.video)
    model = WhisperModel(a.model, device="auto", compute_type="int8")
    segments, info = model.transcribe(str(video), word_timestamps=True, vad_filter=True)
    out = {"language": info.language, "duration": info.duration, "segments": []}
    lines = []
    for s in segments:
        out["segments"].append({
            "start": round(s.start, 2), "end": round(s.end, 2), "text": s.text.strip(),
            "words": [{"start": round(w.start, 2), "end": round(w.end, 2), "word": w.word}
                      for w in (s.words or [])],
        })
        lines.append(f"[{s.start:7.2f}-{s.end:7.2f}] {s.text.strip()}")
    base = video.with_suffix("")
    Path(f"{base}.transcript.json").write_text(json.dumps(out, indent=1))
    Path(f"{base}.transcript.txt").write_text("\n".join(lines) + "\n")
    print(f"{base}.transcript.txt  ({len(lines)} segments, {info.duration:.0f}s, {info.language})")


# ---------- cutting ----------
def _ts(t):
    h, rem = divmod(t, 3600)
    m, s = divmod(rem, 60)
    return f"{int(h):02d}:{int(m):02d}:{s:06.3f}".replace(".", ",")


def _write_srt(transcript, start, end, path, words_per_line=4):
    words = [w for seg in transcript["segments"] for w in seg.get("words", [])
             if w["end"] > start and w["start"] < end]
    cues = [words[i:i + words_per_line] for i in range(0, len(words), words_per_line)]
    with open(path, "w") as f:
        for i, cue in enumerate(cues, 1):
            s = max(cue[0]["start"] - start, 0)
            e = min(cue[-1]["end"], end) - start
            text = " ".join(w["word"].strip() for w in cue)
            f.write(f"{i}\n{_ts(s)} --> {_ts(e)}\n{text}\n\n")
    return bool(cues)


def cmd_cut(a):
    video = Path(a.video)
    clips = json.loads(Path(a.clips).read_text())
    tpath = video.with_suffix("").as_posix() + ".transcript.json"
    transcript = json.loads(Path(tpath).read_text()) if Path(tpath).exists() else None
    outdir = video.parent / "clips"
    outdir.mkdir(exist_ok=True)
    for i, c in enumerate(clips, 1):
        start, end = float(c["start"]), float(c["end"])
        out = outdir / f"clip{i:02d}.mp4"
        vf = []
        if a.aspect == "9:16":
            vf.append("crop='min(iw,ih*9/16)':'min(ih,iw*16/9)',scale=1080:1920")
        srt = outdir / f"clip{i:02d}.srt"
        if transcript and not a.no_captions and _write_srt(transcript, start, end, srt):
            style = ("FontName=DejaVu Sans,FontSize=14,Bold=1,PrimaryColour=&H00FFFFFF,"
                     "OutlineColour=&H00000000,BorderStyle=1,Outline=2,Alignment=2,MarginV=60")
            vf.append(f"subtitles={srt.as_posix()}:force_style='{style}'")
        cmd = ["ffmpeg", "-y", "-loglevel", "error", "-ss", str(start), "-i", str(video),
               "-t", str(end - start)]
        if vf:
            cmd += ["-vf", ",".join(vf)]
        cmd += ["-c:v", "libx264", "-preset", "veryfast", "-crf", "21",
                "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", str(out)]
        subprocess.run(cmd, check=True)
        print(f"{out}  {end - start:.1f}s  {c.get('title', '')}")


# ---------- Postiz ----------
def _postiz():
    import requests

    key = os.environ.get("POSTIZ_API_KEY")
    if not key:
        sys.exit("POSTIZ_API_KEY is not set (Postiz -> Settings -> Public API).")
    s = requests.Session()
    s.headers["Authorization"] = key
    return s


def cmd_integrations(a):
    r = _postiz().get(f"{POSTIZ_URL}/integrations", timeout=30)
    r.raise_for_status()
    for i in r.json():
        state = "disabled" if i.get("disabled") else "ok"
        print(f"{i['id']}  {i.get('identifier', i.get('providerIdentifier', '?')):<12} "
              f"{i.get('name', '')}  [{state}]")


def cmd_post(a):
    s = _postiz()
    with open(a.file, "rb") as f:
        r = s.post(f"{POSTIZ_URL}/upload", files={"file": (Path(a.file).name, f, "video/mp4")},
                   timeout=600)
    r.raise_for_status()
    media = r.json()
    settings = json.loads(a.settings) if a.settings else {}
    body = {
        "type": a.type,
        "date": a.date or __import__("datetime").datetime.utcnow().isoformat() + "Z",
        "shortLink": False,
        "tags": [],
        "posts": [{
            "integration": {"id": ch},
            "value": [{"content": a.caption, "image": [{"id": media["id"], "path": media["path"]}]}],
            "settings": settings,
        } for ch in a.channel],
    }
    r = s.post(f"{POSTIZ_URL}/posts", json=body, timeout=60)
    if not r.ok:
        sys.exit(f"Postiz {r.status_code}: {r.text}")
    print(json.dumps(r.json(), indent=1))


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)

    f = sub.add_parser("fetch"); f.add_argument("url")
    f.add_argument("--cookies", help="Netscape cookies.txt (or set YTDLP_COOKIES)")
    f.add_argument("--max-height", type=int, default=1080)
    f.set_defaults(fn=cmd_fetch)

    t = sub.add_parser("transcribe"); t.add_argument("video")
    t.add_argument("--model", default="small", help="tiny|base|small|medium|large-v3")
    t.set_defaults(fn=cmd_transcribe)

    c = sub.add_parser("cut"); c.add_argument("video"); c.add_argument("clips")
    c.add_argument("--aspect", choices=["9:16", "source"], default="9:16")
    c.add_argument("--no-captions", action="store_true")
    c.set_defaults(fn=cmd_cut)

    sub.add_parser("integrations").set_defaults(fn=cmd_integrations)

    po = sub.add_parser("post"); po.add_argument("file")
    po.add_argument("--channel", action="append", required=True, help="integration id (repeatable)")
    po.add_argument("--caption", default="")
    po.add_argument("--type", choices=["draft", "schedule", "now"], default="draft")
    po.add_argument("--date", help="ISO time for --type schedule")
    po.add_argument("--settings", help='provider settings JSON, e.g. \'{"__type":"youtube","title":"..","type":"public"}\'')
    po.set_defaults(fn=cmd_post)

    a = p.parse_args()
    a.fn(a)


if __name__ == "__main__":
    main()
