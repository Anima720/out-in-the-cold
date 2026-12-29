"""Keyboard focus and B events from the Godot host, with trace at each knock."""
from qa_browser import game,frame
with game(960,540) as (pg,ev):
 ev("""window.fstats=[];for(let k of ['focus','blur','keyup','keydown'])window.addEventListener(k,e=>fstats.push([e.type,e.code, e.target.dataset?.k||e.target.className,__G.frame,__G.north?.knocks]),true);""")
 pg.click('[data-p=chap]')
 pg.wait_for_function("[...document.querySelectorAll('.chap img')].every(i=>i.naturalWidth>800)")
 for i in range(6):
  pg.locator('.chap').nth(i).focus()
  print('focus',i,ev("[document.hasFocus(),document.activeElement.dataset.k,document.querySelector('.title-frame figcaption span').innerText,fstats.splice(0)]"))
 for i in range(3):
  ev("""__begin(8,'knock');__sim(.46);
  __P.pos.set(-9.97,0,-3.1);__P.vel.set(0,0,0);__P.yaw=.02;__P.pitch=-.14;__sim(.25)""")
  if i==1:frame(pg,3)
  def snap():return ev("[__G.north.phase,__G.north.knocks,__input.waiting,__G.frame,__input.epoch,[...__input.pressed],[...__input.down],fstats.splice(0)]")
  print('Loop',i,snap())
  for k in range(3):
   pg.keyboard.down('b')
   ev('__sim(.072)')
   pg.keyboard.up('b')
   ev('__sim(.054)')
   print('Knock',k,snap())
  ev('__sim(1.64)')
  print('Outcome',snap())

