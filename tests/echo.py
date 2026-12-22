"""Measure the two calls and two responses on the encoded sound and picture.

These measurements tell us which side changed energy and when. They do not
decide whether the edits read or whether the taps sound natural.
"""
import json
from pathlib import Path
from subprocess import check_output, Popen, PIPE
import sys
import numpy as np

movie = sys.argv[1] if len(sys.argv) > 1 else 'Threads-Secret-Knock.mp4'
clock = json.loads((Path(__file__).parent.parent/'cinema/clock.json').read_text())
read = ['ffmpeg','-v','error','-xerror','-i',movie]
snd = np.frombuffer(check_output(read+['-vn','-f','f32le','-ac','2','-ar','48000','-']),'<f4').reshape(-1,2)
# Spatial photometry excludes the middle where lettering sometimes crosses.
energy=[]
with Popen(read+['-an','-vf','scale=192:108','-f','rawvideo','-pix_fmt','rgb24','-'],stdout=PIPE) as proc:
    while raw := proc.stdout.read(192*108*3):
        rgb = np.frombuffer(raw,'u1').reshape(108,192,3).astype(float)
        energy.append([np.mean((rgb[:,a:b,:]/255)**2.2) for a,b in [(0,85),(107,192)]])
    assert proc.wait()==0
energy=np.asarray(energy)
assert len(energy)==clock['duration']*60

for at, voice, note in clock['taps']:
    frame=round(at*60)
    k=round(at*48000)
    window=snd[k:k+round(.065*48000)]
    level=10*np.log10(np.mean(window**2,axis=0)+1.e-11)
    tail=10*np.log10(np.mean(snd[k-3500:k-550]**2)+1.e-11)
    pre=energy[max(frame-5,0):frame-1].mean(axis=0)
    post=energy[frame+1:frame+6].mean(axis=0)
    contrast=level.max()-tail
    print(f'{at:6.3f}s  attack {contrast:+4.1f} dB  pan R-L {level[1]-level[0]:+4.1f} dB'
          f'  luminous change L {post[0]-pre[0]:+.4f} R {post[1]-pre[1]:+.4f}')
    assert contrast > 2.0, ('weak impact',at)
    assert level.argmax()==int(voice==1),('wrong speaker',at)
    if voice:
        assert (post-pre).argmax()==int(voice==1), ('light did not follow speaker',at)
