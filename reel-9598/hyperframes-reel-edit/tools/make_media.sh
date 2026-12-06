#!/usr/bin/env bash
# Rebuild the derived media from ../rawreel.mp4 (the original is never modified).
# 1) dialogue: Inworld Voice Isolator (offline model, per the person's voice-isolator skill),
#    then the skill's approved clarity treatment, loud: -14 LUFS, -1 dBTP.
# 2) picture: 1080x1920, 24 fps CFR, light temporal denoise for the 720p->1080p upscale, GOP 12
#    for seek-safety; the processed dialogue muxed in -> assets/media/aroll.mp4
# Needs: VI_ENV (venv with inworld-voice-isolation 1.0.0) and VI_MODEL (denoiser.safetensors,
# sha256 647335a6...ae53, inworld/voice-isolator @ 9b0285b3).
set -euo pipefail
cd "$(dirname "$0")/.."
SRC=../rawreel.mp4
mkdir -p work/iso assets/media
ffmpeg -y -hide_banner -loglevel error -i "$SRC" -map 0:a:0 -vn -ar 48000 -ac 1 work/iso/in-48k-mono.wav
if [ ! -f work/iso/isolated.wav ]; then
  HF_HUB_OFFLINE=1 OMP_NUM_THREADS=3 MKL_NUM_THREADS=3 "$VI_ENV/bin/voice-isolate" --device cpu --mode offline \
    --model "$VI_MODEL" --chunk-seconds 4 --overlap-seconds 1 \
    work/iso/in-48k-mono.wav work/iso/isolated.wav --background work/iso/background.wav --output-sr 48000
fi
# the skill's clarity treatment (unchanged), rendered to 24-bit WAV for muxing
ffmpeg -y -hide_banner -loglevel error -i work/iso/isolated.wav -vn \
  -af "highpass=f=120,equalizer=f=200:width_type=o:width=1:g=-5,equalizer=f=400:width_type=o:width=1:g=-3,equalizer=f=2500:width_type=o:width=1:g=+5,equalizer=f=5000:width_type=o:width=1.5:g=+3.5,equalizer=f=8000:width_type=o:width=1.5:g=+2,acompressor=threshold=-18dB:ratio=3:attack=5:release=100:makeup=2dB,loudnorm=I=-14:TP=-1:LRA=11" \
  -ar 48000 -c:a pcm_s24le work/dialogue_final.wav
ffmpeg -y -hide_banner -loglevel error -i "$SRC" -i work/dialogue_final.wav -map 0:v:0 -map 1:a:0 \
  -vf "fps=24,hqdn3d=1.2:1.2:4:4,scale=1080:1920:flags=lanczos,setsar=1,format=yuv420p" \
  -c:v libx264 -preset medium -crf 16 -g 12 -keyint_min 12 -sc_threshold 0 \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv \
  -c:a aac -b:a 256k -ar 48000 -ac 2 -shortest -movflags +faststart assets/media/aroll.mp4
echo "done: assets/media/aroll.mp4"
