#!/bin/bash
set -e
cd "$(dirname "$0")"
G="hqdn3d=1.5:1.5:4:4,eq=contrast=1.12:brightness=-0.03:saturation=1.1:gamma=0.96,colorbalance=rs=-0.03:gs=0.0:bs=0.05:rm=0.02:bm=-0.02:rh=0.06:gh=0.02:bh=-0.05,curves=master='0/0.02 0.25/0.21 0.75/0.80 1/0.97',unsharp=5:5:0.6,vignette=angle=PI/4.5"
SLOW="setpts=1.5*(PTS-STARTPTS),minterpolate=fps=30:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1"
# name src start end zoom xfrac yfrac
shot(){ n=$1; s=$2; a=$3; b=$4; z=$5; xf=$6; yf=$7
 ffmpeg -v error -y -ss $a -to $b -i work/${s}s.mp4 -an -vf "crop=iw/$z:ih/$z:(iw-iw/$z)*$xf:(ih-ih/$z)*$yf,scale=1080:1920:flags=lanczos,$SLOW,$G,format=yuv420p" -c:v libx264 -crf 14 -preset medium work/$n.mp4 &
}

shot s2 B 4.6 6.4 1.18 0.5 0.35

shot s4 B 9.9 11.3 1.2 0.8 0.3
wait
