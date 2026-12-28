"""M4 press/release, same-frame aim and sustained fire in the offline build."""
from qa_browser import game


def main():
    with game(640, 360, 'q=low&god=1') as (_, ev):
        result = ev("""() => {
          const g = __G, input = __input, w = __WP;
          function ready() {
            // The station approach starts facing down at empty snow.
            __begin(4);
            __sim(.5);
            if (w.cur !== 'm4' || w.ammo !== 30 || w.ubOn || !__P.enabled ||
                __P.mounted || w.hidden || g.timeScale !== 1)
              throw Error('Expected a ready first-person M4 at checkpoint 4');
          }
          function tap() {
            ready();
            const view = () => g.camera.getWorldDirection(new __THREE.Vector3());
            const before = view(), impact = g.fx.impact, onShot = g.onPlayerShot;
            let ray, reported;
            // Observe the actual hit as well as the shot event. The weapon
            // reuses its direction vector when it computes the muzzle pose.
            g.fx.impact = function(point, ...args) {
              ray = point.clone().sub(g.camera.position).normalize();
              return impact.call(this, point, ...args);
            };
            g.onPlayerShot = function(origin, dir) {
              reported = dir.clone();
              return onShot.call(this, origin, dir);
            };
            try {
              input.mdx = 200;
              input.lmbPressed = true;
              input.lmb = false;
              __sim(1/60, 1/60);
              const after = view();
              const shot = {ammo: w.ammo, consumed: !input.lmbPressed,
                            turn: before.angleTo(after),
                            hitError: ray?.angleTo(after) ?? null,
                            shotError: reported?.angleTo(after) ?? null};
              __sim(.25);
              return {...shot, settled: w.ammo};
            } finally {
              g.fx.impact = impact;
              g.onPlayerShot = onShot;
            }
          }
          function burst(hz) {
            ready();
            const step = 1/hz, frames = [];
            input.lmb = input.lmbPressed = true;
            // Exactly one tick per call avoids rounding up an accumulated
            // duration. Use ammo deltas so excess shots cannot go unnoticed.
            for (let i = 0; i < 2*hz; i++) {
              const ammo = w.ammo;
              __sim(step, step);
              if (w.ammo !== ammo) {
                if (w.ammo !== ammo-1) throw Error('Unexpected ammo change at '+hz+' Hz');
                frames.push(i);
              }
            }
            input.lmb = false;
            __sim(.25);
            return {hz, frames, settled: w.ammo};
          }
          return {tap: tap(), bursts: [30, 60, 144].map(burst)};
        }""")

        tap = result['tap']
        assert tap['consumed'] and tap['ammo'] == tap['settled'] == 29, tap
        # A 200-count turn dwarfs M4 hip spread (0.026 rad) and first-shot recoil.
        assert tap['turn'] > .3, tap
        for key in ('hitError', 'shotError'):
            assert tap[key] is not None and tap[key] < .05, tap
        print('PASS one short press and same-frame impact', tap)

        for burst in result['bursts']:
            hz, frames = burst['hz'], burst['frames']
            assert len(frames) == 25 and frames[0] == 0 and burst['settled'] == 5, burst
            # Quantization may delay any shot by one frame, never cumulatively.
            drift = max(abs(frame / hz - i * .080) for i, frame in enumerate(frames))
            assert drift <= 1 / hz + 1e-8, (burst, drift)
            print(f'PASS {hz} Hz, 25 shots, peak schedule error {drift*1000:.2f} ms')


if __name__ == '__main__':
    main()
