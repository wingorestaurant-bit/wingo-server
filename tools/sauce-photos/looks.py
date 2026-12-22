# What each sauce really looks like. Parts: colour, cream 0-1, gloss 0-1.4, bits
import json,re
def hx(h): return tuple(int(h[i:i+2],16)/255 for i in (1,3,5))
P={ # name: (colour, cream, gloss, {bits})
"buffalo":('#d8480c',.0,1.0,{}), "medium":('#cf4a10',0,1,{}), "mild":('#dd7418',.0,1,{}), "not so hot":('#d9681a',0,.95,{}), "hot":('#b8200a',0,1.05,{'chili':90,'seed':40}),
"devil's kiss":('#a51a0c',0,1.25,{'chili':150,'seed':80}), "honey garlic":('#b0600f',0,1.35,{'garlic':80}), "lemon pepper sauce":('#d9a62c',.15,1,{'pepper':330,'zest':130}),
"dry lemon pepper":('#d8b23a',0,.7,{'pepper':330,'zest':130}), "ranch":('#f3eddc',1,.8,{'pepper':90,'herb':230}), "honey dill":('#efdb9c',.8,1.05,{'dill':430}), "creamy dill pickle":('#e8e4b8',.9,.8,{'dill':380,'relish':80}),
"greek":('#d2b45c',.1,.8,{'herb':520,'garlic':90,'pepper':70}), "creamy greek":('#eee4c4',.95,.8,{'herb':420,'pepper':60}), "teriyaki":('#4a2008',0,1.4,{'sesame':150}),
"sweet spicy thai":('#d2441a',0,1.35,{'chili':260,'seed':170,'garlic':60}), "sweet thai":('#d2551f',0,1.35,{'chili':200,'seed':120}), "pineapple curry":('#d9971a',.25,1.05,{'pine':70,'herb':60}), "caribbean jerk":('#5a2e12',0,.9,{'pepper':200,'herb':190,'chili':60}),
"maple bbq":('#74300c',0,1.35,{}), "honey bbq":('#80300c',0,1.35,{}), "hot bbq":('#7a1a08',0,1.1,{'chili':150,'pepper':80}), "mesquite bbq":('#4b1d0d',0,1.05,{'pepper':170}), "forty creek bbq":('#561f0b',0,1.3,{'pepper':50}),
"south pacific bbq":('#93380f',0,1.25,{'pine':60,'sesame':60}), "southwestern bbq":('#86290d',0,1,{'chili':120,'pepper':140,'herb':50}), "applewood bbq":('#6a2410',0,1.1,{'pepper':80}), "bbq":('#641d0a',0,1.2,{'pepper':50}), "hickory":('#55220f',0,1,{'pepper':140}),
"garlic parmesan":('#e6d3a0',.45,.9,{'parm':1,'herb':160}), "parmesan":('#ecdcae',.5,.7,{'parm':1}), "caesar":('#eadfbe',.95,.8,{'pepper':200,'garlic':60}), "blue cheese":('#eeeade',1,.75,{'blue':95,'pepper':50}),
"honey mustard":('#d99a17',.3,1.1,{'mseed':90}), "mustard melon":('#d99e22',.3,1.1,{'mseed':80}), "creamy chipotle":('#d07338',.7,.85,{'chili':80,'pepper':110}), "thousand island":('#e08a5a',.7,.8,{'relish':130}),
"dry cajun":('#a8431a',0,.7,{'pepper':180,'herb':150,'chili':90}), "cajun":('#a5380f',0,.95,{'pepper':230,'herb':170,'chili':90}), "herb & garlic":('#cfae5e',.2,.9,{'herb':480,'garlic':210}), "pizza":('#b02c12',.05,.85,{'herb':300,'garlic':90}), "italian":('#c9a550',0,.8,{'herb':520,'chili':60}),
"apricot honey":('#dc8216',0,1.35,{'fruit':50}), "orange ginger":('#e0700f',0,1.3,{'zest2':120,'sesame':40}), "plum":('#561c1c',0,1.35,{}), "raspberry pepper":('#8e1a1c',0,1.3,{'pepper':260,'seed':170}), "strawberry":('#b8241a',0,1.35,{'seed':200}), "sweet and sour":('#cc2a12',0,1.4,{}),
"jalapeno cheddar":('#e0a02c',.6,.9,{'jal':150,'chili':40}), "mango habanero":('#de7a10',0,1.25,{'chili':130,'seed':80}), "mango":('#e58f16',0,1.25,{'fruit':50}), "coconut":('#f4ecdc',1,.8,{'coco':150}), "lime":('#dcc87a',.1,.9,{'zestg':170}), "sea salt":('#dfc890',.1,.7,{'salt':260}),
"dead angel":('#7d0c06',0,1.1,{'chili':330,'seed':140}), "honey buffalo":('#d4560d',0,1.35,{}), "honey is hot":('#c4400c',0,1.35,{'chili':120}), "honey's too hot":('#ac2409',0,1.35,{'chili':230,'seed':100}), "african pepper":('#b02a0a',0,1.05,{'chili':260,'herb':100,'garlic':80,'seed':100}),
"salt & pepper":('#dcc890',.2,.7,{'salt':150,'pepper':330}), "dry dill":('#c9a83c',.1,.8,{'dill':480}), "dry greek":('#d2b45c',.2,.7,{'herb':560,'pepper':70}),
}
ALIAS={"creamy greek":"creamy greek","greek wet":"greek","sweet and spicy thai":"sweet spicy thai","herb and garlic":"herb & garlic","pizza wings":"pizza","lemon pepper":"lemon pepper sauce","dead angel (carolina reaper)":"dead angel","hot fantasy":"jalapeno cheddar","hot fantasy (jalapeno cheddar)":"jalapeno cheddar","creamy bliss":"caesar","lime juice":"lime"}
# dry rubs: grain colour, second grain colour, powder colour, powder amount, extra bits
R={"All Dressed":('#d8571f','#7a2a14','#c8501c',.5,{'herb':150,'salt':120}),"Dry BBQ":('#a8481c','#4a1c0c','#94391a',.55,{'pepper':80}),"Dry Buffalo":('#e05a18','#a02a0c','#d24a12',.6,{}),"Dry Cajun":('#b8481c','#2c1a12','#a5401c',.5,{'herb':190,'chili':110}),"Creole":('#c2602a','#33201a','#b04e22',.42,{'herb':260,'garlic':110}),
"Dill Pickle":('#d9d79a','#4f6b22','#cfc682',.35,{'dill':460}),"Greek":('#e0d6ac','#4a5a22','#c8b478',.25,{'herb':640}),"Greek Dry":('#e0d6ac','#4a5a22','#c8b478',.25,{'herb':640}),"Hickory":('#80401e','#2a140c','#6e3218',.55,{'pepper':120}),"Italian":('#c8b070','#55602a','#b89a5a',.2,{'herb':600,'chili':120}),
"Lemon Pepper":None,"Ketchup":('#c8281a','#8c140e','#bd2417',.68,{}),"Mango Habanero":('#ee8a1c','#b8300c','#e07a18',.52,{'chili':170}),"Citrus Pepper":('#f0a820','#1c1814','#d9a040',.15,{'zest2':160,'zestg':90}),"Maple Bacon":('#b06a2c','#5a1c10','#96521e',.45,{'bacon':170}),"Montreal Style":('#d8c8a8','#17130f','#b08a58',.1,{'chili':200,'salt':200,'garlic':170,'pepper':240,'seed':80}),
"Parmesan":'parm',"Parmesan Dry":'parm',"Salt & Pepper":('#f4f0e6','#15120f','#d8c8a4',.1,{'salt':330,'pepper':220}),"Salt & Vinegar":('#f6f2e8','#c8b48c','#eee2c4',.4,{'salt':420}),"Sour Cream & Chives":('#f2ecd8','#3f7a24','#efe6ca',.5,{'chive':330}),"White Cheddar":('#f4e4b0','#d8b468','#f0dca0',.62,{}),
"Sriracha":('#d43414','#7c140a','#c42c10',.62,{'chili':150,'garlic':60}),"Hot & Honey Dry":('#d88a1e','#a8280e','#c8701a',.45,{'chili':200}),"Applewood BBQ":('#a04422','#4c1a10','#8c3418',.52,{'pepper':90}),"Brown Bourbon":('#8a5024','#34180c','#74401c',.55,{'sugar':200}),"Hot BBQ":('#b23412','#4a120a','#9c2c10',.58,{'chili':190}),"The Garlic Vault":('#ecdcb0','#8a6a34','#d8c088',.3,{'garlic':420,'herb':130})}
def part(t):
    t=t.strip().lower(); t=ALIAS.get(t,t)
    if t in P: return P[t]
    raise KeyError(t)
CLEAR={'greek wet':.75,'lemon pepper':.55,'herb and garlic':.7,'herb & garlic':.7,'italian':.8,'pineapple curry':.3,'dry lemon pepper':.6}
W={"hot":1.15,"ranch":1,"dry lemon pepper":.55,"dry dill":.4,"dry cajun":.8,"dry greek":.45,"salt & pepper":.25,"parmesan":.5,"italian":.5,"teriyaki":1.0,"lemon pepper":.5}
def look(g,n):
    if n in R and (g=='Rub It' or n in('Greek Dry','Parmesan Dry')):
        r=R[n]
        if r is None: return dict(kind='rub',c='#d9b32c',plate='rub',raw=1,bits={'pepper':1,'zest':1})
        if r=='parm': return dict(kind='rub',c='#efe2b8',plate='parm',raw=1,bits={'parm':1})
        return dict(kind='rub',plate='rub',a=r[0],b=r[1],c=r[2],amt=r[3],bits=r[4])
    if n in('Buffalo Ranch','BBQ Ranch'): n='x ('+n.replace(' Ranch',' + Ranch')+')'
    m=re.search(r'\((.*)\)',n); key=n.lower()
    if m and '+' in m.group(1):
        ps=[p.strip().lower() for p in m.group(1).split('+')]; w=[W.get(p,1) for p in ps]; q=[part(p) for p in ps]
    else:
        ps=[key]; q=[part(key)]; w=[1]
    T=sum(w); cr0=[p[1] for p in q]; e=.42 if max(cr0)-min(cr0)>.4 else .9   # a red sauce stirred into ranch goes orange, not pink
    c=[(sum(wi*hx(p[0])[i]**e for wi,p in zip(w,q))/T)**(1/e) for i in range(3)]
    if e<.5 and c[0]-c[1]>.15: c=[min(1,c[0]*1.06),c[1]*(1.03 if c[0]-c[1]>.15 else .95),c[2]*(.74 if c[0]-c[1]>.15 else .92)]
    cream=sum(wi*p[1] for wi,p in zip(w,q))/T; gloss=sum(wi*p[2] for wi,p in zip(w,q))/T
    bits={}
    for wi,p in zip(w,q):
        for b,v in p[3].items(): bits[b]=max(bits.get(b,0), v if b=='parm' else v*(.75 if len(q)>1 else 1))
    if n.startswith('California Ranch'): c=list(hx('#e9a45e'))   # read off the real bottle
    if n.startswith('Wrench'): c=list(hx('#e9a044'))
    if n.startswith('Thai Coconut'): c=list(hx('#f3cfa6'))
    lum=.3*c[0]+.59*c[1]+.11*c[2]
    clear=CLEAR.get(ps[0],0) if len(ps)==1 else .45*sum(CLEAR.get(p,0)*wi for p,wi in zip(ps,w))/T
    if 'Zesty' in n: clear=.8
    plate='parm' if 'parm' in bits and cream<.5 else 'cream' if cream>=.62 and lum>.68 else 'toss' if cream>=.3 else 'light' if cream>=.15 or clear>=.4 else 'glaze'
    return dict(kind='sauce',plate=plate,c='#%02x%02x%02x'%tuple(int(v*255) for v in c),cream=round(cream,2),gloss=round(gloss,2),clear=round(clear,2),bits=bits)
def slug(g,n):
    s=re.sub(r'[^a-z0-9]+','-',re.sub(r"\(.*\)|['’]",'',n.lower())).strip('-'); return s+('-rub' if g=='Rub It' else '')
ALL=[dict(g=g,n=n,h=h,slug=slug(g,n),**look(g,n)) for g,L in json.load(open('sauces.json')) for n,h in L]
if __name__=='__main__':
    from collections import Counter
    print(len(ALL),len({a['slug'] for a in ALL}),Counter(a['plate'] for a in ALL))
