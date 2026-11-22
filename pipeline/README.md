# Clip pipeline: yt-dlp → transcript → clips → Postiz

Run from chat: "clip <YouTube URL> and post the best 3 to TikTok". Claude runs these steps:

```bash
pip install -r pipeline/requirements.txt          # ffmpeg must be installed
python3 pipeline/clipper.py fetch URL             # -> pipeline/work/<id>/source.mp4
python3 pipeline/clipper.py transcribe pipeline/work/<id>/source.mp4
#   Claude reads source.transcript.txt, picks the hooks, writes clips.json:
#   [{"start": 61.2, "end": 104.8, "title": "...", "caption": "..."}]
python3 pipeline/clipper.py cut pipeline/work/<id>/source.mp4 clips.json   # 9:16, burned captions
python3 pipeline/clipper.py integrations          # list Postiz channel ids
python3 pipeline/clipper.py post pipeline/work/<id>/clips/clip01.mp4 \
    --channel <id> --caption "..." --type draft   # draft | schedule --date ISO | now
```

Clip selection (the "ClipzAI" step) is done by Claude reading the timestamped transcript.
Nothing is posted publicly without the user confirming; the default is a Postiz draft.

## Configuration

| Variable | What |
|---|---|
| `POSTIZ_API_KEY` | Postiz → Settings → Public API |
| `POSTIZ_URL` | Default `https://api.postiz.com/public/v1`; self-hosted: `https://<host>/api/public/v1` |
| `YTDLP_COOKIES` | Path to a Netscape `cookies.txt` exported from a logged-in YouTube browser session. YouTube blocks cloud IPs without it. |

Some Postiz providers need `--settings`, e.g. YouTube:
`'{"__type":"youtube","title":"My clip","type":"public"}'`.
`pipeline/work/` is git-ignored.
