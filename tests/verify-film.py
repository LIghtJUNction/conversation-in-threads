"""Verify format, timing and decoded image continuity for the delivered print."""
import json
import hashlib
import pathlib
import subprocess
import sys
import numpy as np

path = pathlib.Path(sys.argv[1] if len(sys.argv)>1 else "Threads-Secret-Knock.mp4")
info = json.loads(subprocess.check_output([
    "ffprobe", "-v", "error", "-show_streams", "-of", "json", str(path)
]))
video, audio = info["streams"]
assert video["codec_name"] == "h264" and video["pix_fmt"] == "yuv420p"
assert (video["width"], video["height"], video["avg_frame_rate"]) == (1920,1080,"60/1")
assert audio["codec_name"] == "aac" and int(audio["sample_rate"]) == 48000 and audio["channels"] == 2
assert all(abs(float(s["duration"])-56) < 1/60 for s in (video,audio))
times = np.array([float(t) for t in subprocess.check_output([
    "ffprobe","-v","error","-select_streams","v:0","-show_entries","packet=pts_time",
    "-of","csv=p=0",str(path)
], text=True).splitlines()])
assert len(times) == 3360 and np.max(np.abs(np.sort(times)-np.arange(3360)/60)) < .00001
decode = ["ffmpeg","-v","error","-xerror","-i",str(path)]
cmd = decode + ["-an","-vf","scale=240:135,format=gray","-fps_mode","passthrough","-f","rawvideo","-"]
prev = None
deltas, light = [], []
with subprocess.Popen(cmd, stdout=subprocess.PIPE) as p:
    for i in range(3360):
        pixels = np.frombuffer(p.stdout.read(240*135),np.uint8).astype(np.int16)
        assert len(pixels)==240*135, ("Truncated frame",i)
        light.append(float((pixels > 40).mean()))
        if prev is not None:
            deltas.append(float(np.mean(np.abs(pixels-prev))))
        prev=pixels
    assert not p.stdout.read() and p.wait()==0
assert min(light)>.005 and min(deltas)>0
pcm = np.frombuffer(subprocess.check_output(decode+["-vn","-f","f32le","-"]),"<f4").reshape(-1,2)
assert abs(len(pcm)/48000-56) < .03 and np.isfinite(pcm).all()
result = dict(sha256=hashlib.sha256(path.read_bytes()).hexdigest(), frames=len(light),
              smallestLitFraction=min(light), meanAbsoluteFrameChange=np.mean(deltas),
              smallestFrameChange=min(deltas), largestFrameChange=max(deltas),
              largestChangeAt=(np.argmax(deltas)+1)/60, audioPeak=float(np.abs(pcm).max()),
              stereoRMS=np.sqrt(np.mean(pcm**2,axis=0)).tolist())
print(json.dumps(result,indent=2))
