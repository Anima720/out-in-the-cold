from scene_book import width,height,params,run
from qa_browser import game
with game(width,height,params) as (pg,ev):
 run(pg,ev,pg.folder,True)

