"""Default R2 comfort explicitly sets shake to zero. The AI's exposure and
on-screen warning should remain direction-sensitive even without flash haze."""
from gd import ROOT
import os
assert 'R2_MOTION' not in os.environ
p=ROOT/'Origin/tools/test_fieldcraft.py'
s=p.read_text('utf8')
classic="assert front['peak']>2*back['peak']>0,(front,back)"
assert s.count(classic)==1
s=s.replace(classic,"assert front['peak']==back['peak']==0,(front,back)").replace("PASS flashbang warning","PASS steady preset, zero overlay plus flashbang warning")
exec(compile(s,str(p),'exec'))
