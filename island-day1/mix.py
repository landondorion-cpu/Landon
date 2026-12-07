"""Sound for Island Day 1: low trending-style beat, effects on the picture's clock, voice on top.
Run inside the film folder: python3 mix.py  -> audio.wav"""
import os, sys
import numpy as np
SKILL = "/root/.claude/skills/synced/d3ec1640-0d7e-45c5-bb4e-8409d034e307_5f081d55-54ff-442a-ab0c-0f7a6544a34f/stickman"
sys.path.insert(0, SKILL + "/scripts")
from audio_kit import Mix, SR, _lp, _hp, _bp

DUR, VO_AT = 61.0, .1
m = Mix(DUR, seed=21)
T = lambda d: np.arange(int(d * SR)) / SR

def tone(t, f, d, g, pan=0, wave="sine", dec=6., w=.2):
    k = T(d); ph = 2 * np.pi * (f(k) if callable(f) else f * k)
    s = np.sin(ph) if wave == "sine" else np.sign(np.sin(ph)) * .6 if wave == "sq" else 2 * ((ph / (2 * np.pi)) % 1) - 1
    m.put(t, s * np.exp(-k * dec) * np.minimum(1, k / .004), g, pan, w)

# ---------------- music: 100 bpm, kept low, with cuts that act as pattern interrupts ----------------
BPM = 100; beat = 60 / BPM
gate = m.curve([(0, 1), (30.85, 1), (30.9, 0), (33.35, 0), (33.4, 1), (53.75, 1), (53.85, .35), (59.55, .35), (59.6, 0), (DUR, 0)])
mus = np.zeros(m.N)
def mput(t, s, g):
    i = int(t * SR); j = min(m.N, i + len(s))
    if 0 <= i < m.N: mus[i:j] += s[: j - i] * g
kick = (lambda k: np.sin(2 * np.pi * (45 * k + 90 * (1 - np.exp(-k * 30)) / 30)) * np.exp(-k * 9))(T(.4))
clap = _bp(m.noise(int(.18 * SR)), 900, 3000) * np.exp(-T(.18) * 22)
hat = _hp(m.noise(int(.05 * SR)), 6000) * np.exp(-T(.05) * 90)
roots = [41, 41, 38, 36]  # F, F, D, C (low notes, midi)
nf = lambda v: 440 * 2 ** ((v - 69) / 12)
n = 0; t = 0.0
while t < DUR:
    bar = n // 4; q = n % 4; r = roots[bar % 4]
    mput(t, kick, .9 if q in (0, 2) else 0)
    if q in (1, 3): mput(t, clap, .5)
    mput(t, hat, .22); mput(t + beat / 2, hat, .15)
    if q in (0, 2):  # sub bass
        k = T(beat * 1.6); mput(t, np.sin(2 * np.pi * nf(r) * k) * np.minimum(1, k / .01) * np.exp(-k * 1.4), .5)
    if q == 0 or (q == 2 and bar % 2):  # pluck hook
        for i, iv in enumerate([12, 19, 24] if bar % 2 == 0 else [12, 16, 19]):
            k = T(.5); f = nf(r + 12 + iv)
            mput(t + i * beat / 3, _lp((np.sin(2 * np.pi * f * k) + .3 * np.sin(4 * np.pi * f * k)) * np.exp(-k * 7), 3000), .14)
    t += beat; n += 1
dropped = _lp(mus, 500)
lo = m.curve([(0, 0), (53.75, 0), (53.85, 1), (DUR, 1)])
mus = (mus * (1 - lo) + dropped * lo) * gate * .55
m.mus[0] += mus; m.mus[1] += mus

# ---------------- ambience ----------------
k = m.t
for ch in range(2):
    m.dry[ch] += _lp(m.noise(), 500) * .09 * (1 + .7 * np.sin(2 * np.pi * .18 * k + ch)) * m.curve([(0, 1), (50.4, 1), (50.6, .3), (53.8, .3), (54, 0), (DUR, 0)])
m.rain_bed([(0, 0), (50.5, 0), (50.8, .9), (53.7, .9), (53.9, 0), (DUR, 0)])
m.wind_bed([(0, 0), (53.8, 0), (54.3, .45), (DUR, .45)])

# ---------------- effects ----------------
def whoosh(t, g=.35): m.whoosh(t, 0, .6, g)
def pop(t, f=520):
    tone(t, lambda k: f * k + 600 * (1 - np.exp(-k * 40)) / 40, .12, .45, 0, "sine", 30)
def scratch(t):
    d = .35; k = T(d); f = 300 + 900 * np.abs(np.sin(2 * np.pi * 4.5 * k))
    s = _bp(m.noise(len(k)), 400, 3500) * .6 + np.sin(2 * np.pi * np.cumsum(f) / SR) * .5
    m.put(t, s * np.exp(-k * 4), .55, 0, .1)
def boom(t, g=.8): m.sfx("impactsoft-heavy-002", t, .5, 260, g, 0, .4)

# 0:00 wave slap + record scratch
m.nb(.24, 80, 900, 1.1, .03, .9, 1.0); m.splash(.3, 0, 1.2); m.nb(.32, 1500, 6000, .6, .01, .5, .25); boom(.3, .7)
scratch(.95)
whoosh(3.33)
pop(5.7); pop(6.71, 600)
m.cloth(9.0, 0, .3); m.cloth(9.6, 0, .25)
# zip
for i in range(14): m.nb(10.5 + i * .022, 2500, 7000, .015, .001, .01, .25 + i * .01)
boom(12.05, .9); whoosh(12.0, .25)
# error beep
tone(16.6, 880, .14, .35, 0, "sq", 3); tone(16.8, 440, .22, .35, 0, "sq", 3)
# crunch
for i, dt in enumerate([0, .05, .11, .16, .24, .3]): m.nb(20.75 + dt, 700, 4500, .05, .002, .04, .5 - i * .05)
whoosh(22.5, .2)
# tick-tock
for i in range(6): m.tick(24.5 + i * .5, .2, .3 if i % 2 else -.3)
for i in range(6): tone(24.5 + i * .5, 2000 if i % 2 == 0 else 1500, .05, .12, 0, "sine", 60)
# buzzer + shake hit
tone(28.6, 110, .55, .32, 0, "sq", 2.5); tone(28.6, 116, .55, .25, 0, "saw", 2.5); boom(28.6, .9)
# silence, then ding
for f in (1320, 2640, 3960): tone(32.16, f, 1.4, .3 / (f / 1320), 0, "sine", 3.5)
# crack, glug
m.sfx("impactwood-heavy-001", 34.42, 1.25, 4000, .7, 0, .2); m.nb(34.44, 1500, 5000, .08, .002, .06, .3)
for i in range(7):
    t0 = 35.45 + i * .27; k = T(.16); f = 180 + 120 * np.exp(-k * 25) + i * 8
    m.put(t0, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-k * 18) + _bp(m.noise(len(k)), 200, 900) * .3 * np.exp(-k * 25), .4, 0, .3)
# freeze: scratch, fizz, bleh
scratch(40.12); whoosh(40.1, .3)
fz = _hp(m.noise(int(2.2 * SR)), 3500) * (m.rng.random(int(2.2 * SR)) > .992) * 3 + _hp(m.noise(int(2.2 * SR)), 5000) * .08
m.put(41.6, fz * np.minimum(1, T(2.2) / .5) * np.linspace(1, .5, len(fz)), .3, 0, .2)
k = T(.5); f = np.interp(k, [0, .5], [190, 110]); saw = 2 * ((np.cumsum(f) / SR) % 1) - 1
m.put(44.2, _bp(saw, 300, 1400) * np.sin(np.pi * k / .5) * (1 + .4 * np.sin(2 * np.pi * 22 * k)), 1.1, 0, .1)
boom(44.2, .4)
# sparkle
for i, (dt, f) in enumerate([(0, 2637), (.08, 3136), (.16, 3951), (.3, 3520), (.42, 4699)]): tone(46.85 + dt, f, .5, .1, (-1) ** i * .4, "sine", 9)
whoosh(46.8, .25)
# rain drips into the bottle
for i in range(10): m.sfx("impactglass-light-00%d" % (i % 5), 51.1 + i * .25, 1.6, 6000, .12, .1, .2)
whoosh(50.5, .25); whoosh(53.8, .3); whoosh(57.1, .35)
pop(59.6, 480)

# ---------------- voice ----------------
m.voice("vo.wav", at=VO_AT, gain_db=-3.0)
m.curve_orig = m.curve
_c = m.curve
m.curve = lambda kk: np.ones(m.N) if kk and kk[0] == (0, 0) and len(kk) == 5 else _c(kk)  # no fade in/out: the film loops
m.write("audio.wav")
