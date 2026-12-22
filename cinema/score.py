"""Original score for A Conversation in Threads. No recorded samples.

    python cinema/score.py
    python cinema/score.py --study   # two contrasting 6.4s entry cues
"""
from pathlib import Path
import json
from sys import argv
import numpy as np
from scipy import signal
from scipy.io import wavfile

RATE = 48000
timeline = json.loads(Path(__file__).with_name('clock.json').read_text())
DURATION = timeline['duration']
N = RATE * DURATION
rng = np.random.default_rng(17931)
dry = np.zeros((N, 2), np.float64)
send = np.zeros_like(dry)
tau = 2*np.pi
sin, exp = np.sin, np.exp

def hz(note):
    return 440 * 2**((note-69)/12)

def clock(length):
    return np.arange(round(length*RATE))/RATE

def contour(t, attack, end=.18):
    return (1-exp(-3.6*t/attack))**2 * np.clip((t[-1]-t)/end,0,1)**2

def place(time, samples, level, pos=0., wet=.36):
    start = round(time*RATE)
    a,b = max(0,-start),min(len(samples),N-start)
    if b<=a:
        return
    angle = (np.clip(pos,-1,1)+1)*np.pi/4
    for channel, pan in enumerate((np.cos(angle),sin(angle))):
        part = (samples*pan)[a:b]*level
        dry[start+a:start+b,channel] += part
        send[start+a:start+b,channel] += part*wet

def noise(t, lo, hi):
    sos = signal.butter(2, [lo,hi], 'bandpass',fs=RATE,output='sos')
    a = signal.sosfilt(sos,rng.normal(0.,1.,len(t)))
    return a/max(1.e-6,np.std(a))

def pluck(time,note,vol,pos,blue=False,life=3.8):
    t = clock(life)
    f = hz(note)
    v = np.zeros_like(t)
    # Two preparations of the same virtual strings. The cold voice
    # accents isolated, slightly inharmonic upper partials.
    weights = [1,.26,.09,.24,.04,.075,.038,.03] if blue else [1,.56,.28,.13,.108,.055,.028,.024]
    for j,amp in enumerate(weights,1):
        ratio=j*np.sqrt(1+(.00031 if blue else .000082)*j*j)
        phase=tau*f*ratio*(t + .00012*(1-exp(-34*t)))
        v+=amp*(sin(phase)+.37*sin(phase*1.00182+.34))*exp(-(3.8+1.1*j**.87)*t/life)
    v+=noise(t,970,4200)*(.041 if blue else .066)*exp(-68*t)
    place(time,v*contour(t,.028 if blue else .012),vol,pos,.54 if blue else .37)

def bow(time,note,length,vol,pos,attack=1.6,glide=.0):
    t=clock(length)
    f=hz(note)
    env=sin(np.pi*np.clip(t/length,0,1))**.76*contour(t,attack,.55)
    for i in range(3):
        drift = (i-1)*.0026+rng.uniform(-.00054,.00054)
        w=rng.uniform(4.5,5.6)
        arg=rng.uniform(-np.pi,np.pi)
        phase=tau*f*((1+drift)*t+.00016*sin(3.8*t+arg)+
                       .000055*sin(tau*w*t+arg)*env+.09*glide*(1-exp(-t/.09)))
        v = sin(phase)+.345*sin(phase*2+.21)+.234*sin(phase*3+arg)
        v+=(.086*sin(5*phase)+.042*sin(7*phase)+.026*sin(9*phase))*(1+.42*sin(t*1.9))
        v+=.020*noise(t,510,2360)
        place(time,env*v,vol*.47,pos+(i-1)*.29,.445)

def floor(time,note,length,vol):
    t=clock(length)
    f=hz(note)
    phase=tau*f*(t+.0011*sin(1.43*t))
    env=sin(np.pi*t/length)**.62
    place(time,env*(sin(phase)+.31*sin(phase*2)+.17*sin(3.*phase)),vol,0,.14)

def soundboard(time,note,vol):
    t=clock(2.6)
    phase=tau*hz(note)*(t+.044*(1-exp(-20*t)))
    v=(sin(phase)+.41*sin(phase*2)*exp(-4*t)+.21*sin(phase*3.018)*exp(-2.5*t))
    place(time,v*exp(-2.78*t)*contour(t,.032),vol,0,.31)

def stroke(time,length,note,level,pos,travel,rise=True):
    t=clock(length)
    a=t/length
    # The bow moves between the loudspeakers along with the visible pulse.
    env=sin(np.pi*a)**1.65
    if rise: env*=a*2
    else: env*=(1-a)*2
    v=noise(t,380,4400)*.235+noise(t,2100,8600)*.065
    f=hz(note)
    for mult in (1.,1.502,2.003,3.01,4.17):
        v+=sin(tau*f*mult*t*(1+(.024 if rise else -.054)*a))*rng.uniform(.16,.31)*(.33+.67*env)
    place(time,env*v,level,pos+a*travel,.73)

def filaments(start,span,count,vol,direction):
    scale=[62,69,72,76,79,81,86,88,93]
    for k in range(count):
        x=(k+rng.uniform(0,.45))/count
        note=scale[int((len(scale)-1)*x)] + rng.uniform(-.14,.14)
        t=clock(rng.uniform(.24,.68))
        v=sin(tau*hz(note)*t)+.19*sin(tau*hz(note)*2.032*t)
        place(start+span*x, v*exp(-t*12)*contour(t,.032,.082),
              vol*(.46+.54*np.sin(np.pi*x))*rng.uniform(.41,1.08),direction*(x*1.6-.8),.69)

def map_time(t):
    if t <= 0: return t
    a = timeline['cues']
    if t > a[-1]: return DURATION+(t-a[-1])/.35
    return np.interp(t,a,frame_clock)

frame_clock = np.arange(len(timeline['cues']))*.01
def adapted(fn, shape=0):
    # Retime attacks and releases rather than pitch-shifting the mix.
    def perform(time,*args):
        args=list(args)
        at=map_time(time)
        if shape:
            i=shape-1
            args[i]=map_time(time+args[i])-at
        return fn(at,*args)
    return perform

def score():
    bow, floor, stroke, filaments, soundboard, pluck=(
        adapted(globals()[func],span) for func,span in [
         ('bow',2),('floor',2),('stroke',1),('filaments',1),('soundboard',0),('pluck',0)])

    # The first sound already has a body behind it.
    bow(-2.7,50,5.9,.076,-.36)
    bow(-1.95,57,6.25,.048,.41)
    # Keep the first five impacts unambiguous.
    stroke(-.16,.69,62,.026,-.73,1.28)
    filaments(.045,.51,12,.007,1)
    pluck(1.60,69,.061,.39,True)
    pluck(2.37,65,.067,-.49)
    # Two different phrase lengths. Their downbeats meet at the recoil.
    for at,n,l,v in [(1.86,34,4.55,.14),(4.78,36,4.68,.147),(7.96,33,2.05,.128),
                     (11.25,31,5.8,.115),(14.56,38,4.42,.142),(17.55,34,4.72,.167),
                     (20.64,36,4.1,.143),(23.45,38,4.62,.185),(26.7,29,4.82,.158),
                     (29.77,34,4.22,.173),(32.4,36,4.3,.176),(35.12,33,4.67,.14),
                     (38.06,38,5.83,.127)]:
        floor(at,n,l,v)
    chords=[
      (1.2,5.35,[46,53,60,69],.057),(4.7,5.08,[48,55,62,67],.058),
      (7.5,2.50,[45,52,58,64],.046),(10.94,5.4,[43,53,57,62],.041),
      (13.75,5.4,[50,57,64,65],.053),(17.24,5.13,[46,53,57,65],.064),
      (20.19,5.02,[48,55,62,64],.063),(23.,5.26,[50,57,65,72],.072),
      (26.2,5.6,[41,53,60,67,69],.078),(29.14,5.15,[46,53,62,69,76],.082),
      (32.04,5.29,[48,55,62,67,77],.081),(34.9,4.97,[45,52,59,64],.069),
      (37.9,6.12,[50,57,64,66,69],.055)]
    for at,length,notes,amp in chords:
        for k,note in enumerate(notes):
            bow(at+.092*k,note,length-.061*k,amp/(1+.24*k),[-.17,.34,-.54,.2,.53][k],1.25,-.011)
    for at,note,amp in [(5.24,62,.107),(6.3,65,.107),(7.19,69,.135),
                         (8.59,64,.109),(11.97,50,.096),(13.97,57,.087),(14.91,62,.137),
                         (16.3,65,.11),(17.78,69,.12),(20.99,67,.13),(23.6,62,.155),
                         (26.85,65,.149),(30.15,69,.116),(32.6,74,.134),(36.43,64,.113),
                         (38.9,69,.111),(40.81,66,.106),(42.15,62,.017)]:
        pluck(at,note,amp,-.42 if at<21 else .47,at>=21)
    for at,note,amp in [(6.75,72,.072),(7.89,76,.12),(8.31,81,.058),
                         (11.18,69,.074),(12.46,72,.068),(13.64,76,.088),(15.56,81,.13),
                         (16.93,76,.094),(18.38,65,.107),(19.85,60,.094),(21.66,62,.126),
                         (24.43,69,.118),(27.66,72,.107),(29.4,65,.129),(31.04,62,.118),
                         (33.43,67,.105),(35.5,64,.087),(37.52,59,.083),(39.92,57,.083),
                         (41.66,64,.019)]:
        pluck(at,note,amp,.54 if at<21 else -.49,at<21)
    for at,n in [(7.26,38),(8.98,33),(15.15,38),(17.88,34),(21.,36),(23.8,38),
                 (27.0,41),(29.56,34),(32.47,36),(35.72,33),(39.24,38)]:
        soundboard(at,n,.23 if at in [8.98,29.56,32.47] else .147)
    for a,l,n,amp,st,end in [
      (4.1,1.75,57,.033,-.6,.12),(6.76,.93,69,.062,-.58,.68),
      (7.53,.84,76,.048,.63,-.21),(8.44,.64,58,.076,-.06,.73),
      (8.93,1.04,45,.086,.14,-.86),(12.34,2.18,62,.039,.67,-.15),
      (14.27,1.01,69,.067,-.76,.37),(15.07,.93,76,.069,.61,-.31),
      (16.1,1.06,65,.055,-.7,.55),(18.73,1.93,62,.043,.67,-.65),
      (22.47,2.07,57,.048,-.72,.55),(25.8,2.7,65,.055,.67,-.57),
      (28.43,1.52,50,.061,-.52,.61),(31.29,1.72,69,.087,-.67,.61),
      (34.52,1.22,64,.061,.65,-.36),(37.18,2.36,57,.044,-.36,.33),
      (39.49,1.35,69,.043,.59,-.64)]:
        stroke(a,l,n,amp,st,end-st,a!=8.93)
    for a,l,k,v,d in [(7.27,.56,18,.013,1),(8.84,.51,14,.014,-1),(14.77,.86,25,.014,-1),
                       (16.62,1.6,23,.012,1),(18.32,3.04,41,.009,-1),(21.31,3.18,47,.01,1),
                       (25.07,2.8,57,.011,-1),(28.72,1.18,22,.015,1),(31.3,1.86,41,.019,1),
                       (32.37,1.16,31,.016,-1),(38.72,1.89,26,.009,-1)]:
        filaments(a,l,k,v,d)
    # The pulse splinters into alternating ostinati while silk is in flight.
    for j,notes in enumerate([(50,57,65,69,62,57),(46,53,60,65,69,65),
                              (48,55,64,67,62,55),(50,57,62,69,72,76),
                              (53,60,67,69,72,77),(46,53,62,65,69,76)]):
        for k,n in enumerate(notes):
            pan=(-1 if k%2==0 else 1)*.56
            pluck(16.41+2.665*j+.444*k+.025*sin(k*5.),n,.032+(5-k)*.0045,pan,k%2,1.67)
    # Leave a breath at the break.
    t=clock(DURATION)
    duck=1.-.89*exp(-((t-13.48)/1.21)**4)
    duck*=1.-.42*exp(-((t-4.49)/1.10)**4)
    duck*=1.-.87*np.clip((t-46.1)/2.25,0,1)
    dry[:]*=duck[:,None]
    send[:]*=duck[:,None]

def knock(when, voice, index, style='wood'):
    # Two dry rosewood taps, three softer porcelain taps. At the end the
    # porcelain resonates in the same cavity as the rosewood.
    blue=voice%2
    t=clock(1.35)
    freq=hz(([74,76,69] if blue else [57,62])[index])
    a=(.52 if voice==1 else -.53)
    if voice==3: a=-.405
    fall=11. if blue else 18.
    body=np.zeros_like(t)
    for j,(ratio,amp) in enumerate([(1,1.),(1.51,.33),(2.013,.62),(3.97,.25),(5.17,.14)]):
        ph=tau*freq*ratio*(t+.00053*(1-exp(-165*t)))
        body+=amp*sin(ph)*exp(-fall*(1+.44*j)*t)
    skin=noise(t,115,2940)*exp(-120*t)*.49 + noise(t,1040,6900)*exp(-255*t)*.26
    impact=sin(tau*(106 if not blue else 161)*t+2.2*(1-exp(-124*t)))*exp(-24*t)
    env=(1-exp(-1100*t))**2
    level=([.36,.319,.402] if blue else [.36,.397])[index]
    if style=='distant': level*=.51
    place(when,env*(.82*body+skin+impact*.78),level,a,.25 if voice!=1 else .42)
    string=sin(tau*freq*t)+.21*sin(tau*freq*2.001*t)
    place(when+.009,string*contour(t,.026)*exp(-3.2*t),.066,a,.61)
    if voice>=2:
        place(when+.017,env*sin(2*np.pi*(73 if voice==2 else 110)*t)*exp(-10*t),.15,-.41,.12)

def voices(style='wood'):
    for when,voice,index in timeline['taps']:
        knock(when,voice,index,style)
    # A taut, rising friction sound and its sudden release.
    t=clock(2.74)
    z=t/2.74
    rub=noise(t,800,3930)*.37+noise(t,161,710)*.23
    ph=tau*(113*t+5.1*t**3)+.45*sin(49*t)
    rub+=(sin(ph)+.29*sin(ph*2.024))*.36
    place(9.115,rub*(z**2)*contour(t,.11,.042),.169,-.27+.62*z,.32)
    t=clock(.92)
    snap=noise(t,350,5300)*exp(-66*t)+sin(tau*51*t+19*(1-exp(-85*t)))*exp(-13*t)
    place(11.864,snap*contour(t,.004),.22,.34,.42)
    stroke(12.02,1.17,66,.044,.69,-.37,False)
    # One strand rustles at each inscription. Do not add a bell for every word.
    for a,b,txt,v in timeline['writing']:
        side=(-.56 if v==0 else .59) if a<48 else -.45
        t=clock(.78)
        grit=noise(t,680,4690)*(.6+.37*sin(21*t))
        place(a+.045,grit*sin(np.pi*t/.78)**1.88,.009 if a!=11.83 else .021,side,.29)
    # A question, a cool return, a low shared fifth after the last echo.
    bow(12.42,62,3.45,.029,.43,1.8,-.072)
    pluck(14.77,50,.077,-.55,False,3.1)
    pluck(17.35,74,.106,.58,True,3.6)
    bow(45.1,54,4.63,.049,-.4)
    bow(46.6,57,4.8,.04,.4)
    floor(47.7,38,8.45,.063)
    bow(49.41,50,6.77,.046,-.4)
    bow(50.41,57,5.74,.039,.29)
    bow(52.43,66,3.85,.055,-.45)
    bow(52.69,62,3.56,.057,.33)
    bow(52.88,69,3.63,.035,-.19)
    filaments(52.84,1.17,17,.010,-1)
    stroke(52.77,2.45,62,.031,-.36,.19)


def mix(path):
    out=dry.copy()
    # A small resonant body plus a much wider, darker diffuse room.
    for c in [0,1]:
        t=clock(3.8)
        impulse=noise(t,115.,6410.)
        impulse*=exp(-2.31*t)*(1-exp(-13*t))
        impulse/=np.sqrt(impulse@impulse)
        for a,l in [(.036,.25),(.063,.193),(.109,.16),(.157,.12)]:
            impulse[round((a+c*.005)*RATE)]+=l
        out[:,c]+=signal.fftconvolve(send[:,c]+.25*send[:,1-c],impulse)[:N]*.8
    out=signal.sosfilt(signal.butter(2,30,'high',fs=RATE,output='sos'),out,axis=0)
    t=clock(DURATION)
    out*=np.clip(t/.014,0,1)[:,None]*np.clip((DURATION-t)/1.24,0,1)[:,None]**1.67
    out=np.tanh(out*1.68)
    out*=.704/np.max(np.abs(out))
    wavfile.write(path,RATE,np.rint(out*32767).astype(np.int16))
    print(path,'RMS',20*np.log10(np.std(out)),flush=True)

if __name__=='__main__':
    score()
    voices()
    mix('conversation.wav')
    if '--study' in argv:
        wavfile.write('wood.wav',RATE,wavfile.read('conversation.wav')[1][:round(RATE*6.4)])
        # A competing, softer opening in which the response is less percussive.
        rng=np.random.default_rng(17931)
        dry.fill(0);send.fill(0)
        score()
        voices('distant')
        stroke(-.02,1.74,57,.097,-.53,.92)
        bow(-.51,50,4.,.082,.23)
        mix('distant.wav')
        wavfile.write('distant.wav',RATE,wavfile.read('distant.wav')[1][:round(RATE*6.4)])
