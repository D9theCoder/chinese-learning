# Phonetic syllable clips (contrast drills)

Source: https://github.com/hugolpz/audio-cmn (`64k/syllabs/`, "syllabs v.2")

Upstream commit: f759a0f18f27690742957619e1248ed91e9b3f2c

Author: Chen Wang. License: CC-by-sa (CC BY-SA); see LICENSE in this directory.
The MP3 files are unmodified. They are app-added recordings of complete Mandarin
syllables, not textbook audio.

Tone rule: a syllable printed with a tone mark is played in that tone; a syllable
printed without one is played in the first tone. Syllables are played in the first
tone unless the lesson prints a tone mark.

File names, sizes, and SHA-256 digests are recorded in
lib/phonetics/syllable-manifest.json. Regenerate with
`node scripts/prepare-phonetic-syllables.mjs`.
