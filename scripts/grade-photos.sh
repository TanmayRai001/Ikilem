#!/usr/bin/env bash
# Grades every source photo in assets-src/photos into public/images/*.webp with
# one shared treatment (see README "Photography"). Re-run after adding photos.
#   colour : low saturation, warm shadows, cool-neutral highlights, deep blacks, grain
#   mono   : black and white, hard contrast, grain
#   sepia  : warm monochrome for fog / haze imagery
set -euo pipefail
cd "$(dirname "$0")/.."
SRC=assets-src/photos
OUT=public/images

MONO="portrait-silhouette portrait-profile portrait-curls portrait-young portrait-gaze portrait-jacket portrait-arch rain-water work-suit hands-reach portrait-suit"
SEPIA="fog-road fog-forest sea-of-clouds mist-pines solitude-lake"

GRAIN="noise=alls=7:allf=t"
VIGNETTE="vignette=PI/5"
COLOUR="eq=saturation=0.52:contrast=1.14:brightness=-0.035:gamma=0.94,colorbalance=rs=0.06:gs=0.015:bs=-0.05:rm=0.025:bm=-0.025:rh=0.02:bh=-0.03,curves=all='0/0.02 0.3/0.22 0.7/0.72 1/0.94'"
MONOF="hue=s=0,eq=contrast=1.28:brightness=-0.03:gamma=0.92,curves=all='0/0.01 0.25/0.14 0.75/0.82 1/0.96'"
SEPIAF="hue=s=0,eq=contrast=1.1:brightness=-0.02,colorbalance=rs=0.14:gs=0.06:bs=-0.1:rm=0.1:gm=0.04:bm=-0.08:rh=0.06:bh=-0.05,curves=all='0/0.03 0.4/0.33 1/0.93'"

has() { [[ " $1 " == *" $2 "* ]]; }

for f in "$SRC"/*.jpg; do
  id=$(basename "$f" .jpg)
  if has "$MONO" "$id"; then g=$MONOF; elif has "$SEPIA" "$id"; then g=$SEPIAF; else g=$COLOUR; fi
  ffmpeg -nostdin -v error -y -i "$f" -vf "scale=640:960:force_original_aspect_ratio=increase,crop=640:960,$g,$VIGNETTE,$GRAIN" -c:v libwebp -quality 76 "$OUT/$id.webp"
  echo "graded $id"
done
