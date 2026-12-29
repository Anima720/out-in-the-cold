"""Check material coverage from completed QA scans of one build of the renderer.
Usage: python Tools/material_audit.py <suffix> [<suffix> ...]
"""
from pathlib import Path
from collections import Counter
import sys,json,re
root=Path(__file__).resolve().parents[1]
qa=root/'QA'
essential={'prism','pumpsteel','sump','sodium','pennants','ridgemist','column'}
def scan(tags):
    by_type=Counter()
    generic=Counter()
    missing=[]
    files=[]
    for tag in tags:
        assert re.fullmatch('[a-zA-Z0-9_-]+',tag)
        paths=sorted(qa.glob('*'+tag+'/materials-*.jsonl'))
        assert paths,tag
        for p in paths:
            if p in files:continue
            files.append(p)
            for line in p.open(encoding='utf8'):
                row=json.loads(line)
                if row[7]:
                    missing.append([p.parent.name,row[1],*row[3:7]])
                if row[5]:
                    by_type[row[5]]+=1
                else:
                    generic[row[4]]+=1
    total=sum(by_type.values())+sum(generic.values())
    data=dict(scans=len(files),entries=total,native=dict(by_type.most_common()),standard=dict(generic.most_common()),unsupported=missing)
    dest=qa/('materials-'+'-'.join(tags)+'.json')
    dest.write_text(json.dumps(data,indent=2,ensure_ascii=False),'utf8')
    assert not missing,missing[:3]
    absent=essential-set(by_type)
    assert not absent,absent
    print('PASS',total,'material records in',len(files),'scans,',len(by_type),'specialized families +',sum(generic.values()),'standard definitions, no unsupported shader in sampled scenes')
if __name__=='__main__':scan(sys.argv[1:])
