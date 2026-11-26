#!/bin/bash
set -e; cd "$(dirname "$0")"
L="-loop 1 -framerate 30 -t 18 -i"
lab(){ # in st en
 echo "[$1]format=rgba,fade=t=in:st=$2:d=0.5:alpha=1,fade=t=out:st=$(echo "$3-0.4"|bc):d=0.4:alpha=1[$4]"; }
ffmpeg -v error -y -i work/s1.mp4 -i work/s3.mp4 -i work/s2.mp4 -i work/s4.mp4 \
 $L ov/shade.png $L ov/title.png $L ov/smash.png $L ov/waffle.png $L ov/twister.png $L ov/end.png \
 -f lavfi -t 5.8 -i color=c=black:s=1080x1920:r=30 $L ov/wm.png \
 -filter_complex "
 [0]settb=AVTB,fps=30[a];[1]settb=AVTB,fps=30[b];[2]settb=AVTB,fps=30[c];[3]settb=AVTB,fps=30[d];[10]settb=AVTB,fps=30,format=yuv420p[k];
 [a][b]xfade=transition=fade:duration=0.5:offset=4.53[ab];
 [ab][c]xfade=transition=smoothleft:duration=0.5:offset=7.56[abc];
 [abc][d]xfade=transition=fade:duration=0.5:offset=9.69[abcd];
 [abcd][k]xfade=transition=fadeblack:duration=0.6:offset=11.22,fade=t=in:st=0:d=0.8,noise=alls=5:allf=t[v];
 [4]format=rgba,fade=t=in:st=0.3:d=0.6:alpha=1,fade=t=out:st=3.9:d=0.6:alpha=1[sh];
 [5]format=rgba,fade=t=in:st=0.7:d=0.7:alpha=1,fade=t=out:st=3.8:d=0.6:alpha=1[ti];
 $(lab 6 5.0 7.6 l1);$(lab 7 7.95 9.7 l2);$(lab 8 10.05 11.15 l3);
 [11]format=rgba,fade=t=in:st=4.4:d=0.6:alpha=1,fade=t=out:st=10.9:d=0.4:alpha=1[wm];
 [9]format=rgba,fade=t=in:st=12.0:d=0.8:alpha=1[en];
 [v][sh]overlay=enable='lt(t,4.6)'[v1];
 [v1][ti]overlay=y='-30*max(0,1-(t-0.7)/0.9)':enable='lt(t,4.5)'[v2];
 [v2][l1]overlay=x='-70*pow(max(0,1-(t-5.0)/0.7),2)':enable='between(t,5,7.6)'[v3];
 [v3][l2]overlay=x='-70*pow(max(0,1-(t-7.95)/0.7),2)':enable='between(t,7.95,9.7)'[v4];
 [v4][l3]overlay=x='-70*pow(max(0,1-(t-10.05)/0.7),2)':enable='between(t,10.05,11.15)'[v5];
 [v5][wm]overlay=enable='between(t,4.4,11.3)'[v6];
 [v6][en]overlay=y='25*max(0,1-(t-12)/1)':enable='gte(t,12)',fade=t=out:st=16.3:d=0.7,format=yuv420p[out]" \
 -map "[out]" -an -t 17.0 -c:v libx264 -preset slow -crf 19 -maxrate 16M -bufsize 32M -profile:v high -pix_fmt yuv420p \
 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -movflags +faststart out.mp4
