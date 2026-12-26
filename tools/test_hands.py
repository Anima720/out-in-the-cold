"""After node build.mjs, run python tools/test_hands.py [--morph] [--verbose].
All poses must be free of self-intersections. Moving grip depth is diagnostic as the
released hand can move away from the model-space grip during an animation.
"""
import argparse
from pathlib import Path
from qa_browser import game

args = argparse.ArgumentParser(description=__doc__)
args.add_argument('--morph', action='store_true')
args.add_argument('--verbose', action='store_true')
args.add_argument('--max-mm', type=float, default=3.5, help='allowable glove compression against a grip')
options = args.parse_args()
with game(480, 270, 'q=low&god=1&handlog') as (_, evaluate):
    # All weapons are built at boot. Load the two additional first-person rigs.
    evaluate('__begin(8,"start");__WP.equipWork();__begin(7);__sim(.04)')
    check = Path(__file__).with_name('check_gloves.js').read_text(encoding='utf-8')
    results = evaluate(check, {'morph': options.morph})

static = [r for r in results if not r['t']]
tags = {r['name'].split()[-1] for r in static}
expected = set('rifleR rifleL magHand pistolR pistolL iglaR iglaL rpgR rpgL rocket pkmCover carry nade knife dshkR dshkL lamp spanner point'.split())
assert not expected - tags, f'Missing grips {expected - tags}'
assert len(static) >= 40, f'Incomplete hand log ({len(static)})'
bad = []
for row in results:
    fault = row['cross'] or row['other'] or row['flipped'] or (not row['t'] and (row['mm'] or 0) > options.max_mm)
    if options.verbose or fault:
        print(row)
    if fault:
        bad.append(row['name'])
peak = max(static, key=lambda r: r['mm'] or 0)
print(f"{len(static)} static poses, {len(results)-len(static)} morph samples, peak static compression {peak['mm']} mm ({peak['name']})")
if options.morph:
    assert len(results) > len(static), 'No animated grips found'
assert not bad, f'Glove geometry failed on {bad}'
print('PASS hand geometry')
