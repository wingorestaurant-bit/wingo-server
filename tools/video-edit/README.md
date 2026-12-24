# Video editing tools

What we use to edit Wing-O reels, saved so the next video starts from here. Nothing in this folder is part of the website, and no video footage is kept here.

    ./install.sh                                   # once: gets the free tools (Linux, needs ffmpeg and Node with Playwright)
    python3 clean_voice.py phone.mp4 voice.wav     # takes wind and hiss off the voice, keeps it in time with the lips
    ./example-4am-reel/run.sh phone.mp4 work/      # rebuilds the "4 AM" snowstorm reel
    ./install.sh repos                             # downloads the source of every repo in repos.txt

`example-4am-reel/` is a worked example, not a template: the caption words, times and zooms are set for that one video.
For a new video, change the words and times in `v2.html` (captions and backdrops), `base.py` (zooms), `comp.py` (cut-outs and colour) and `snd.py` (sound).

## The repos

"Business use" is what each repo's own licence said on 24 December 2026. Check again before relying on one. Not legal advice.

### Used now

| Repo | For | Business use |
|---|---|---|
| [DeepFilterNet](https://github.com/Rikorose/DeepFilterNet) | Voice cleanup | Yes (MIT / Apache) |
| [RobustVideoMatting](https://github.com/PeterL1n/RobustVideoMatting) | Cutting the person out from the background | Yes to make videos (GPL applies if we hand out the software) |
| [faster-whisper](https://github.com/SYSTRAN/faster-whisper) | Turning speech into timed captions | Yes (MIT) |

FFmpeg, OpenCV and Playwright do the rest.

### Work on a normal computer, for when a video needs them

| Repo | For | Business use |
|---|---|---|
| [moviepy](https://github.com/Zulko/moviepy) | Cutting and joining clips with Python | Yes (MIT) |
| [editly](https://github.com/mifi/editly) | Quick slideshows and joined clips | Yes (MIT) |
| [motion-canvas](https://github.com/motion-canvas/motion-canvas) | Animated graphics; the free choice for deal templates | Yes (MIT) |
| [remotion](https://github.com/remotion-dev/remotion) | Repeatable deal videos | **Free only up to 3 employees.** Bigger companies need a paid licence |
| [rembg](https://github.com/danielgatis/rembg) | Removing a photo's background | Code yes (MIT); check the model you pick |
| [demucs](https://github.com/adefossez/demucs) | Splitting voice from music | Code yes (MIT) |
| [piper](https://github.com/OHF-Voice/piper1-gpl) | Computer voice-over | Yes to make audio (GPL); check the voice you pick |
| [OpenColorIO](https://github.com/AcademySoftwareFoundation/OpenColorIO) | Film-style colour management | Yes (BSD) |

### Need a computer with a strong graphics card to be practical

| Repo | For | Business use |
|---|---|---|
| [ComfyUI](https://github.com/Comfy-Org/ComfyUI) | Running AI picture and video models | Yes to make videos (GPL); check each model |
| [Wan2.2](https://github.com/Wan-Video/Wan2.2) | AI video | Yes (Apache) |
| [LTX-Video](https://github.com/Lightricks/LTX-Video) | AI video | Code yes (Apache); check the model's own licence |
| [sam2](https://github.com/facebookresearch/sam2) | Cutting out any object | Yes (Apache) |
| [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) | Enlarging low-quality footage; can change faces | Yes (BSD) |
| [RIFE](https://github.com/hzwer/ECCV2022-RIFE) | Smooth slow motion | Yes (MIT) |
| [COLMAP](https://github.com/colmap/colmap) | 3D from photos | Yes (BSD) |

### Do not use for Wing-O ads as they are

| Repo | Why |
|---|---|
| [Wav2Lip](https://github.com/Rudrabha/Wav2Lip) | "Any form of commercial use is strictly prohibited" (left out of `repos.txt`) |
| [co-tracker](https://github.com/facebookresearch/co-tracker) | Non-commercial licence |
| [audiocraft](https://github.com/facebookresearch/audiocraft) | The music models are non-commercial |
| [LivePortrait](https://github.com/KlingTeam/LivePortrait) | One part it relies on (InsightFace) is non-commercial and must be replaced first |

Big editors such as Blender, Kdenlive and Godot are apps: install them from their own websites.
