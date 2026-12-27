# Wing-O Wrapped film

One continuous 21 second shot, 1080x1920, drawn with three.js. Pile sizes are true to scale with the wing counts in `film.js` (`P`), and the words and cut times are in `TXT`.

Stills: `node shot.js s out 0.8,5,12.8`
Frames: `node shot.js r out 60 0 3 1260` (fps, worker number, workers, total frames), then
`ffmpeg -framerate 60 -i out/%05d.jpg -filter_complex "tmix=frames=2,fps=30,format=gbrp,$(cat post.txt)" ...`

three.js is MIT licensed (three.module.min.js, 0.170.0).
