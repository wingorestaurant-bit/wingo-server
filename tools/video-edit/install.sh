#!/usr/bin/env bash
# Gets the tools that work on a normal computer (no graphics card needed). Safe to run again.
#   ./install.sh          the working set (about 60 MB plus Python packages)
#   ./install.sh repos    also download the source of the other listed repos (large)
set -euo pipefail
cd "$(dirname "$0")"
C="${VIDEO_TOOLS:-$HOME/.cache/video-tools}"; mkdir -p "$C"
command -v ffmpeg >/dev/null || { echo "Install ffmpeg first"; exit 1; }
get() { # file sha256 url
  if ! echo "$2  $C/$1" | sha256sum -c --status 2>/dev/null; then
    curl -fsSL --retry 3 -o "$C/$1.part" "$3"; echo "$2  $C/$1.part" | sha256sum -c --status || { echo "$1: wrong checksum, stopped"; rm -f "$C/$1.part"; exit 1; }
    mv "$C/$1.part" "$C/$1"
  fi; echo "ok  $1"; }
python3 -m pip install -q -r requirements.txt
[ "$(uname -sm)" = "Linux x86_64" ] || { echo "The voice cleaner here is the Linux build; get yours at github.com/Rikorose/DeepFilterNet/releases"; exit 1; }
get deep-filter 70775e251eee44c0f2451a1e833326cf8bcbbe304d3e7cd12851e6fce72ef7da https://github.com/Rikorose/DeepFilterNet/releases/download/v0.5.6/deep-filter-0.5.6-x86_64-unknown-linux-musl
chmod +x "$C/deep-filter"
get rvm.onnx 75f3c96aafe7c54c53012f0fe8075bbddc7494a5e043ba10359ec00a2730d11a https://huggingface.co/sentientsai/rvm-mobilenetv3/resolve/main/rvm_720x1280.onnx
if [ "${1:-}" = repos ]; then
  mkdir -p "$C/repos"
  grep -vE '^(#|$)' repos.txt | while read -r r _; do
    d="$C/repos/${r##*/}"; [ -d "$d/.git" ] && { echo "have $r"; continue; }
    GIT_LFS_SKIP_SMUDGE=1 git clone -q --depth 1 --filter=blob:limit=5m "https://github.com/$r" "$d" </dev/null && echo "got  $r" || echo "FAILED $r"
  done
fi
echo "Tools are in $C"
