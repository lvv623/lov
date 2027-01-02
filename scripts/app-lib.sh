#!/bin/sh
# Bibliotheken der App nach app/lib holen (nicht im Repository)
set -e
cd "$(dirname "$0")/../app/lib"; T=$(mktemp -d); (cd "$T" && npm init -y >/dev/null && npm i --ignore-scripts mediabunny@1.66.8 @mediabunny/aac-encoder@1.66.8 @mediapipe/tasks-vision@1.5.0)
N="$T/node_modules"; cp "$N/mediabunny/dist/bundles/mediabunny.min.mjs" mediabunny.js; cp "$N/@mediabunny/aac-encoder/dist/bundles/mediabunny-aac-encoder.min.mjs" aac.js
sed '/sourceMappingURL/d' "$N/@mediapipe/tasks-vision/vision_bundle.mjs" > vision.js; cp "$N/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js" "$N/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm" .
curl -sSfo selfie.bin https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite
curl -sSfo objekte.bin https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/latest/efficientdet_lite0.tflite; rm -r "$T"
