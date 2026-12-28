#!/bin/bash
# Tonspur aus der Aufnahme schneiden und aussteuern: ton.sh <aufnahme.mp4> <Dauer> <Ziel.mp3> <dB>
ffmpeg -v error -y -i "$1" -vn -af "atrim=0:$2,asetpts=PTS-STARTPTS,volume=${4:-0}dB,alimiter=limit=0.84:level=disabled:attack=3:release=60,afade=t=in:d=0.02,afade=t=out:st=$(echo "$2-0.2" | bc):d=0.2,apad=pad_dur=0.12" -b:a 256k "$3"
