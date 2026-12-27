"""Verify the recorded Long Watch score in a built offline page.

Run with python tools/test_watch_music.py after building. Each wave uses one
infantry ticket to exercise the actual music transitions quickly. The separate
test_watch_finale.py covers full wave plans and combat.
"""
from playwright.sync_api import TimeoutError as PlaywrightTimeout

from qa_browser import game


PREP = ('WATCH_PULSE', 'WATCH_COAST')
COMBAT = ('WATCH_RELAY', 'WATCH_SQUALL', 'WATCH_BREAKER', 'WATCH_FLIGHT',
          'WATCH_TITAN', 'WATCH_ZENITH')
WIN = 'WATCH_DAYBREAK'

# Capture the actual AudioBufferSource start, including the cold-start handoff
# from loading to playback. The observer forwards every call and stores no PCM.
PROBE = """ids => {
  const music = window.__MUSIC || {};
  const packed = ids.map(id => {
    const data = music[id] || '';
    const h = atob(data.slice(0, 8));
    const mp3 = h.startsWith('ID3') ||
      (h.charCodeAt(0) === 255 && (h.charCodeAt(1) & 0xe0) === 0xe0);
    return [id, data.length, mp3];
  });
  const plays = [];
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function(...args) {
    const result = start.apply(this, args);
    if (this.buffer?.duration > 2) {
      const id = Object.keys(__A.cues).find(k => __A.cues[k] === this.buffer);
      if (id) {
        const entry = {id, when: Math.max(this.context.currentTime, args[0] || 0), done:false};
        plays.push(entry);
        this.addEventListener('ended', () => entry.done = true, {once:true});
      }
    }
    return result;
  };
  __begin(90);
  __sim(.12);
  const ctx = __A.ctx;
  function meter(node) {
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 4096;
    node.connect(analyser);
    const data = new Float32Array(analyser.fftSize);
    return () => {
      analyser.getFloatTimeDomainData(data);
      let sum = 0;
      for (const x of data) sum += x*x;
      return Math.sqrt(sum / data.length);
    };
  }
  function startWave(n) {
    const s = __G.survival;
    if (s.phase !== 'prepare') throw Error('Expected preparation before wave ' + n);
    s.plan.units = [s.plan.units.find(u => !u.vehicle && u.role !== 'jugg')];
    __input.pressed.add('Enter');
    __sim(.04, .02);
    if (s.phase !== 'combat' || s.wave !== n) throw Error('Cannot start wave ' + n);
  }
  function clearWave(n) {
    const s = __G.survival;
    for (let i=0; i<12 && s.phase==='combat'; i++) {
      __killAll();
      __sim(.2, .05);
    }
    if (s.cleared !== n) throw Error('Cannot clear wave ' + n);
  }
  window.scoreQA = {
    startWave, clearWave, raw:meter(__A.musicCue), mixed:meter(__A.scoreLevel),
    playing: () => plays.filter(p => !p.done && p.when <= ctx.currentTime),
    cached: () => ids.filter(id => __A.cues[id])
  };
  return packed;
}"""

# Read channels in the page. Limit the work for long takes and return only
# measurements. The energy envelope distinguishes accidentally reused tracks.
MEASURE = """id => {
  const b = __A.cues[id];
  const stride = Math.max(1, Math.floor(b.length / 48000));
  const energy = Array(32).fill(0);
  let peak = 0, count = 0, sum = 0;
  for (let channel = 0; channel < b.numberOfChannels; channel++) {
    const samples = b.getChannelData(channel);
    for (let i = 0; i < b.length; i += stride) {
      const x = samples[i];
      if (!Number.isFinite(x)) throw Error('Non-finite PCM in ' + id);
      energy[Math.floor(i * energy.length / b.length)] += x*x;
      peak = Math.max(peak, Math.abs(x));
      sum += x*x;
      count++;
    }
  }
  return {seconds:b.duration, bytes:4*b.length*b.numberOfChannels,
          rms:Math.sqrt(sum/count), peak, shape:energy.map(x => Math.round(x*1000))};
}"""


def main():
    with game(params='q=low&god=1') as (pg, ev):
        packed = ev(PROBE, PREP + COMBAT + (WIN,))
        missing = [name for name, size, mp3 in packed if size < 4096 or not mp3]
        assert not missing, ('Missing or invalid packed challenge MP3s', missing)
        pg.wait_for_function("__A.ctx.state==='running' && __A.musicReady")
        measured = {}

        def audible(name):
            # Sample the live audio clock independently of the frozen game
            # clock. Require a source using this very recording and signal on
            # both sides of the music fader, after the previous cue's release.
            try:
                pg.wait_for_function("""id => {
                  const live = scoreQA.playing();
                  return __A.scoreName === id && __A.cues[id] && __A.ctx.state === 'running' &&
                    live.length === 1 && live[0].id === id &&
                    __A.ctx.currentTime - live[0].when > .65 &&
                    scoreQA.cached().length <= 2 && scoreQA.raw() > .001 && scoreQA.mixed() > .0001;
                }""", arg=name, polling=50, timeout=30000)
            except PlaywrightTimeout as exc:
                state = ev("""({score:__A.scoreName, context:__A.ctx.state, cached:scoreQA.cached(),
                    playing:scoreQA.playing(), raw:scoreQA.raw(), mixed:scoreQA.mixed()})""")
                raise AssertionError(('Expected one audible recording', name, state)) from exc
            if name in measured:
                return
            info = ev(MEASURE, name)
            assert info['seconds'] > 2 and info['peak'] > .02 and info['rms'] > .001, (name, info)
            assert sum(n > 0 for n in info['shape']) > 10, (name, info)
            assert all(info['shape'] != v['shape'] for v in measured.values()), ('Duplicate cue', name)
            measured[name] = info
            print(f"PASS {name}  {info['seconds']:.2f}s  RMS {info['rms']:.4f}", flush=True)

        def pause():
            pg.keyboard.press('Escape')
            pg.wait_for_function("__G.paused && __A.ctx.state==='suspended'")

        def resume(action):
            pg.locator(f'.menu.pause [data-a="{action}"]').click()
            pg.wait_for_function('!__input.waiting')
            if ev('__G.paused && __input.lockFailed'):
                pg.locator('[data-a=keylook]').click()
            pg.wait_for_function("!__G.paused && __A.ctx.state==='running'")

        def volume(value):
            pg.locator('.menu.pause input[data-pref=music]').evaluate("""(slider, value) => {
              slider.value = value;
              slider.dispatchEvent(new Event('input', {bubbles:true}));
            }""", value)

        audible(PREP[0])
        ev('scoreQA.startWave(1)')
        audible(COMBAT[0])
        pause()
        frozen = ev('[__A.ctx.currentTime, __G.survival.time]')
        volume(0)
        ev('__sim(.5)')
        assert ev('[__A.ctx.currentTime, __G.survival.time]') == frozen
        resume('resume')
        pg.wait_for_function("""t => __A.ctx.currentTime > t + .5 &&
            scoreQA.raw() > .001 && scoreQA.mixed() < .00001""",
                             arg=frozen[0], polling=50, timeout=15000)
        pause()
        volume(80)
        resume('resume')
        audible(COMBAT[0])
        pause()
        resume('restart')
        assert ev("__G.survival.phase === 'prepare' && __G.survival.wave === 0")
        audible(PREP[0])
        print('PASS pause, mute, restore and restart', flush=True)

        for wave, track in zip((1, 2, 3, 4, 5, 25), COMBAT):
            # Run repeated cues in bursts to expose late decodes that try to
            # restart an obsolete cue when the final wave has already begun.
            ev("""n => {
              for (let i=__G.survival.cleared+1; i<n; i++) {
                scoreQA.startWave(i);
                scoreQA.clearWave(i);
              }
              scoreQA.startWave(n);
            }""", wave)
            audible(track)
            ev('n => scoreQA.clearWave(n)', wave)
            if wave == 1:
                audible(PREP[1])
        assert ev("__G.survival.phase==='victory'")
        audible(WIN)
        assert set(measured) == set(PREP + COMBAT + (WIN,))
        pcm = sum(v['bytes'] for v in measured.values()) / 2**20
        print(f'PASS nine distinct recordings, {pcm:.1f} MiB total PCM across all plays', flush=True)

        ev('__sim(12.6, .05)')
        pg.locator('.watch-report [data-a=home]').click()
        pg.wait_for_function("__G.state==='title' && !__G.survival && __A.ctx.state==='suspended'")
        ev('__begin(5);__sim(.12)')
        audible('M5_DEFEND')
        print('PASS title shutdown and recorded campaign score', flush=True)


if __name__ == '__main__':
    main()
