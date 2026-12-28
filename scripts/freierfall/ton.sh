#!/bin/bash
# Tonspuren für beide Edits aus der Aufnahme schneiden und aussteuern: ton.sh <aufnahme.mp4> <Ziel>
m() { ffmpeg -v error -y -i "$1" -vn -af "atrim=$2:$3,asetpts=PTS-STARTPTS,volume=$6dB,alimiter=limit=0.84:level=disabled:attack=3:release=60,afade=t=in:d=0.02,afade=t=out:st=$4:d=0.14,apad=pad_dur=0.1" -b:a 256k "$5"; }
m "$1" 0 21.66 21.5 "$2/a.mp3" "${3:-3}"
m "$1" 7.95 32.05 23.9 "$2/b.mp3" "${3:-3}"
