#!/usr/bin/env bash
set -euo pipefail
export THREADS_FFMPEG="$(command -v ffmpeg)"
export PATH="$PWD/cinema/codec:$PATH"
export OPENBLAS_NUM_THREADS=1
mkdir -p film-cache
node cinema/conduct.mjs
if [ ! -f conversation.wav ]; then python3 cinema/score.py; fi
video-shell --size 1920x1080 --fps 60 --history 0 --crf 16 --ram-mib 384 --temp-dir "$PWD/film-cache" cinema/edit.vsh
sha256sum Threads-Secret-Knock.mp4
