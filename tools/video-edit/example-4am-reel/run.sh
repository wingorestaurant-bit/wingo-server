#!/usr/bin/env bash
# Rebuilds the "4 AM" reel from the original phone video:  ./run.sh original.mp4 workfolder
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; export SRC="$(realpath "$1")"; mkdir -p "$2"; cd "$2"
C="${VIDEO_TOOLS:-$HOME/.cache/video-tools}"; export RVM="$C/rvm.onnx"
cp "$here"/*.py "$here"/*.js "$here"/*.html "$here"/art/* .
par() { local p=(); for r in "${@:2}"; do $1 $r & p+=($!); done; for x in "${p[@]}"; do wait "$x"; done; }
seg=("0 137" "137 274" "274 410" "410 546")
ffmpeg -v error -y -i "$SRC" -vf "fps=10,scale=432:768" -start_number 0 -q:v 2 t%03d.jpg
python3 face.py; python3 base.py >/dev/null; python3 skin.py >/dev/null
echo "1/4 cleaning the picture"; par "python3 den.py" "${seg[@]}"
printf "file d_%s.mp4\n" 0000 0137 0274 0410 > d.txt; ffmpeg -v error -y -f concat -i d.txt -c copy den.mp4
echo "2/4 cutting you out from the background"; par "python3 mat.py" "${seg[@]}"
python3 -c "import numpy as np;np.save('matte.npy',np.concatenate([np.load(f'm_{a:04d}.npy') for a in (0,137,274,410)]))"
echo "3/4 captions and sound"; par "node rv.js" "0 155" "155 310" "310 465" "465 618"
python3 "$here/../clean_voice.py" "$SRC" voice.wav; python3 snd.py
echo "4/4 putting it together"; par "python3 comp.py" "0 137" "137 274" "274 410" "410 618"
printf "file c_%s.mp4\n" 0000 0137 0274 0410 > c.txt
ffmpeg -v error -y -f concat -i c.txt -i mix_music.wav -c:v libx264 -preset fast -crf 18 -maxrate 15M -bufsize 22M -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 192k -movflags +faststart reel.mp4
ffmpeg -v error -y -i reel.mp4 -i mix_nomusic.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -movflags +faststart reel_no_music.mp4
echo "Done: $PWD/reel.mp4"
