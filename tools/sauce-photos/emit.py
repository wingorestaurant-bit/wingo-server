import json; from looks import ALL; from gen import BIT
o={}
for a in ALL:
    b=[BIT[k][0][0] for k in a['bits'] if k in BIT][:4]
    if 'parm' in a['bits']: b=['#fff6da']+b[:3]
    if a['kind']=='rub': o[a['slug']]=[a.get('a',a['c']),a.get('b','#1a1410' if a['plate']=='rub' else '#c9a35c'),'r',b]
    else: o[a['slug']]=[a['c'],a['cream'],a['gloss'],b]
open('looks.json','w').write('{\n'+',\n'.join('    '+json.dumps(k)+':'+json.dumps(v,separators=(',',':')) for k,v in o.items())+'\n  }')
