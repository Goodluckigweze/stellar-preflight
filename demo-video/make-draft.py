#!/usr/bin/env python3
"""Assemble demo draft: real terminal output segments + labelled live capture
slots + synced voiceover. Site segments are NOT faked; parent browser capture
replaces slots 1,2,3,6. Loudness normalized with ffmpeg loudnorm."""
import subprocess, pathlib, textwrap
from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "demo-video"
W, H = 1280, 720
BG, INK, YEL, PAPER = (20,19,16), (20,19,16), (245,197,24), (250,246,235)
RED, GREEN = (220,60,50), (46,160,80)

def font(size, bold=False):
    names = ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold
             else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
             "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf" if bold
             else "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"]
    for n in names:
        if pathlib.Path(n).exists(): return ImageFont.truetype(n, size)
    return ImageFont.load_default()

def mono(size):
    for n in ["/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
              "/usr/share/fonts/truetype/noto/NotoSansMono-Regular.ttf"]:
        if pathlib.Path(n).exists(): return ImageFont.truetype(n, size)
    return font(size)

CAPTIONS = [
 "Stellar payments settle in five seconds and cannot be reversed.",
 "Exchange deposit, no memo. Signing blocked. Add memo, green.",
 "Fake USDC. Wrong issuer. Red, stop.",
 "Wallet developer: one file, one function. Copied code running.",
 "Demo agent calls check_payment, gets red, stops itself.",
 "Verified on Stellar testnet. No keys. No custody. Read only.",
]

def caption(d, text):
    d.rectangle([0, H-92, W, H], fill=(0,0,0))
    d.text((W//2, H-46), text, font=font(30, True), fill=(255,255,255), anchor="mm")

def slot(i, title, action):
    img = Image.new("RGB", (W,H), PAPER); d = ImageDraw.Draw(img)
    d.rectangle([0,0,W,86], fill=INK)
    d.text((40,43), "goodluckigweze.github.io/stellar-preflight", font=mono(30), fill=YEL, anchor="lm")
    d.text((40,150), title, font=font(52, True), fill=INK)
    y = 240
    for line in textwrap.wrap(action, 52):
        d.text((40,y), line, font=font(34), fill=(60,55,45)); y += 48
    d.rounded_rectangle([40,y+20,760,y+92], 16, fill=YEL)
    d.text((64,y+56), "LIVE CAPTURE SLOT - record real site here", font=font(26,True), fill=INK, anchor="lm")
    caption(d, CAPTIONS[i-1]); img.save(OUT/f"frames/seg{i}.png")

def terminal(i, title, command, output_file):
    img = Image.new("RGB", (W,H), (16,18,22)); d = ImageDraw.Draw(img)
    d.rectangle([0,0,W,70], fill=(32,36,44))
    d.text((32,35), title, font=font(28,True), fill=YEL, anchor="lm")
    y = 104
    d.text((36,y), "$ " + command, font=mono(27), fill=(140,220,160)); y += 52
    for raw in (OUT/output_file).read_text().splitlines():
        for line in textwrap.wrap(raw, 74) or [""]:
            col = RED if "RED" in line or "STOP" in line or "FAIL" in line else \
                  GREEN if "GREEN" in line or "GO." in line else (230,232,238)
            d.text((36,y), line, font=mono(23), fill=col); y += 32
            if y > H-130: break
    caption(d, CAPTIONS[i-1]); img.save(OUT/f"frames/seg{i}.png")

slot(1, "Stellar Preflight", "Live site hero. Wallet SDK first angle on screen.")
slot(2, "Exchange, no memo", "Tap Exchange, no memo. Red blocks signing. Type memo, green.")
slot(3, "Fake USDC", "Tap Fake USDC. Red, wrong issuer, exact fix shown.")
terminal(4, "Copy the wallet code. Paste it. Run it.",
         "node scripts/demo-wallet-sdk.mjs", "sdk-output.txt")
terminal(5, "Agent acts, then stops itself",
         "node scripts/demo-agent.mjs", "agent-output.txt")
slot(6, "Proof on testnet", "Scroll to proof strip. Thirteen verified transaction hashes.")

# durations from voice files
durs = []
for i in range(1,7):
    out = subprocess.check_output(["ffprobe","-v","error","-show_entries",
        "format=duration","-of","csv=p=0",str(OUT/f"voice/seg{i}.mp3")], text=True)
    durs.append(float(out.strip()) + 0.4)

# segment videos with voice, then concat, then loudnorm
parts = []
for i, dur in enumerate(durs, 1):
    part = OUT/f"frames/part{i}.mp4"; parts.append(part)
    subprocess.run(["ffmpeg","-y","-loop","1","-i",str(OUT/f"frames/seg{i}.png"),
        "-i",str(OUT/f"voice/seg{i}.mp3"),"-t",str(dur),"-r","30",
        "-c:v","libx264","-pix_fmt","yuv420p","-c:a","aac","-ar","48000",
        "-af","apad","-shortest",str(part)], check=True, capture_output=True)

lst = OUT/"frames/concat.txt"
lst.write_text("".join(f"file '{p}'\n" for p in parts))
raw = OUT/"stellar-preflight-demo-draft-raw.mp4"
subprocess.run(["ffmpeg","-y","-f","concat","-safe","0","-i",str(lst),
    "-c","copy",str(raw)], check=True, capture_output=True)
final = OUT/"stellar-preflight-demo-draft.mp4"
subprocess.run(["ffmpeg","-y","-i",str(raw),"-c:v","copy",
    "-af","loudnorm=I=-14:TP=-1:LRA=11","-c:a","aac","-ar","48000",str(final)],
    check=True, capture_output=True)
print("durations", [round(d,1) for d in durs], "total", round(sum(durs),1))
print(final)
