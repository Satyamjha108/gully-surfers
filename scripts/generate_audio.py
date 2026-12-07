#!/usr/bin/env python3
"""
Generate an upbeat Indian street-funk / dhol-sitar endless-runner soundtrack
using FluidSynth + GeneralUser-GS.sf2 and encode to a compact loopable MP3.
"""
import os
import struct
import subprocess
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_MP3 = os.path.join(ROOT, "public", "audio", "gully-beat.mp3")
SOUNDFONT = "/tmp/GeneralUser-GS.sf2"


def varlen(val: int) -> bytes:
    buf = [val & 0x7F]
    val >>= 7
    while val:
        buf.append((val & 0x7F) | 0x80)
        val >>= 7
    return bytes(reversed(buf))


def build_midi(path: str) -> None:
    tpq = 480
    bpm = 132
    tempo_us = int(60_000_000 / bpm)
    bars = 8
    total_ticks = bars * 4 * tpq

    tracks: list[bytes] = []

    def make_track(events: list[tuple[int, bytes]]) -> bytes:
        events.sort(key=lambda e: e[0])
        raw = bytearray()
        last_t = 0
        for t, msg in events:
            delta = max(0, t - last_t)
            last_t = t
            raw.extend(varlen(delta))
            raw.extend(msg)
        raw.extend(varlen(0))
        raw.extend(b"\xFF\x2F\x00")
        return b"MTrk" + struct.pack(">I", len(raw)) + bytes(raw)

    # Track 0: Tempo
    tempo_bytes = struct.pack(">I", tempo_us)[1:]
    tracks.append(make_track([(0, b"\xFF\x51\x03" + tempo_bytes)]))

    # Track 1: Sitar lead (Program 104, Ch 0) - Catchy Raga Bhairav / Desi groove
    sitar_events: list[tuple[int, bytes]] = [(0, bytes([0xC0, 104])), (0, bytes([0xB0, 7, 102]))]
    # Scale degrees in D Phrygian Dominant (Raga Ahir/Bhairav street vibe): D4, Eb4, F#4, G4, A4, Bb4, C5, D5
    riff_a = [
        (0, 62, 180, 110), (240, 66, 180, 100), (480, 67, 220, 108), (720, 69, 220, 112),
        (960, 70, 180, 105), (1200, 69, 180, 102), (1440, 67, 200, 105), (1680, 66, 200, 98),
    ]
    riff_b = [
        (0, 62, 180, 112), (240, 63, 180, 100), (480, 66, 200, 108), (720, 69, 240, 114),
        (960, 74, 220, 115), (1200, 72, 180, 105), (1440, 70, 200, 104), (1680, 69, 220, 108),
    ]
    for bar in range(bars):
        base = bar * 4 * tpq
        pattern = riff_a if bar % 2 == 0 else riff_b
        for off, note, dur, vel in pattern:
            sitar_events.append((base + off, bytes([0x90, note, vel])))
            sitar_events.append((base + off + dur, bytes([0x80, note, 0])))
    tracks.append(make_track(sitar_events))

    # Track 2: Slap/Synth Bass (Program 38, Ch 1)
    bass_events: list[tuple[int, bytes]] = [(0, bytes([0xC1, 38])), (0, bytes([0xB1, 7, 108]))]
    for bar in range(bars):
        base = bar * 4 * tpq
        root = 38 if bar % 4 < 2 else (43 if bar % 4 == 2 else 41)
        pattern = [
            (0, root, 220, 118), (480, root + 12, 160, 98),
            (720, root, 180, 108), (960, root, 220, 115),
            (1440, root + 7, 180, 102), (1680, root + 10, 180, 105),
        ]
        for off, note, dur, vel in pattern:
            bass_events.append((base + off, bytes([0x91, note, vel])))
            bass_events.append((base + off + dur, bytes([0x81, note, 0])))
    tracks.append(make_track(bass_events))

    # Track 3: Brass stabs / Bollywood accent (Program 61, Ch 2)
    brass_events: list[tuple[int, bytes]] = [(0, bytes([0xC2, 61])), (0, bytes([0xB2, 7, 82]))]
    for bar in range(bars):
        if bar % 2 == 1:
            base = bar * 4 * tpq
            for chord_t in (0, 1440):
                for n in (50, 54, 57):
                    brass_events.append((base + chord_t, bytes([0x92, n, 92])))
                    brass_events.append((base + chord_t + 190, bytes([0x82, n, 0])))
    tracks.append(make_track(brass_events))

    # Track 4: Dhol + Street Percussion (Ch 9)
    perc_events: list[tuple[int, bytes]] = [(0, bytes([0xB9, 7, 118]))]
    # 36=Kick, 38=Snare, 42=ClosedHat, 46=OpenHat, 60=HiBongo/Tabla, 61=LoBongo/Dhol
    for bar in range(bars):
        base = bar * 4 * tpq
        for step in range(16):
            t = base + step * (tpq // 4)
            if step in (0, 6, 8, 14):
                perc_events.append((t, bytes([0x99, 36, 120])))
                perc_events.append((t + 80, bytes([0x89, 36, 0])))
            if step in (4, 12):
                perc_events.append((t, bytes([0x99, 38, 108])))
                perc_events.append((t + 80, bytes([0x89, 38, 0])))
            # Dhol / Tabla chaal swing
            if step in (0, 3, 6, 8, 11, 14):
                drum = 61 if step in (0, 8) else 60
                perc_events.append((t, bytes([0x99, drum, 112])))
                perc_events.append((t + 80, bytes([0x89, drum, 0])))
            # Hi-hat groove
            hat = 46 if step in (2, 10) else 42
            vel = 88 if step % 2 == 0 else 64
            perc_events.append((t, bytes([0x99, hat, vel])))
            perc_events.append((t + 60, bytes([0x89, hat, 0])))
    # Keep track exact length
    perc_events.append((total_ticks, bytes([0x89, 42, 0])))
    tracks.append(make_track(perc_events))

    header = b"MThd" + struct.pack(">IHHH", 6, 1, len(tracks), tpq)
    with open(path, "wb") as f:
        f.write(header)
        for tr in tracks:
            f.write(tr)


def main() -> None:
    os.makedirs(os.path.dirname(OUT_MP3), exist_ok=True)
    if not os.path.exists(SOUNDFONT):
        raise SystemExit(f"Missing soundfont at {SOUNDFONT}")
    with tempfile.TemporaryDirectory() as tmp:
        mid_path = os.path.join(tmp, "gully.mid")
        wav_path = os.path.join(tmp, "gully.wav")
        build_midi(mid_path)
        subprocess.run(
            ["fluidsynth", "-ni", "-F", wav_path, "-r", "44100", "-g", "0.9", SOUNDFONT, mid_path],
            check=True,
        )
        # Trim exact 8 bars at 132 BPM = 14.5454s and encode compact MP3
        exact_sec = f"{(8 * 4 * 60 / 132):.4f}"
        subprocess.run(
            [
                "ffmpeg", "-y", "-i", wav_path,
                "-t", exact_sec,
                "-af", "loudnorm=I=-16:TP=-1.5:LRA=8",
                "-c:a", "libmp3lame", "-b:a", "128k",
                OUT_MP3,
            ],
            check=True,
        )
    print(f"Generated {OUT_MP3} ({os.path.getsize(OUT_MP3)} bytes)")


if __name__ == "__main__":
    main()
