// SPDX-License-Identifier: MPL-2.0
// Render the three authored semantic states. These are original educational
// figures, not recordings of an AI conversation or screenshots of the Editor.
import {mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import omggif from 'omggif';
import {localeArgument, wording} from './locale.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = process.env.VIBE_DIAGRAM_SOURCE || path.join(root, 'exercises/units');
const locale = localeArgument(process.argv);
const out = process.env.VIBE_DIAGRAM_OUTPUT || path.join(root, 'docs', locale ?? '', 'talk-lessons');
const categories = ['機能', '用語', 'Plus Editor', 'FAQ'];
const colors = {
    '機能': ['#eaf2ff','#285da7'],
    '用語': ['#ede9fc','#6040a5'],
    'Plus Editor': ['#e4f3ef','#216c58'],
    'FAQ': ['#fff2e0','#845219']
};
// Artwork is selected by the author, independently of caption wording.
const shapes = new Set('doc chat folder blocks spark play check compare history restore branch lock wrench share star clock sound fail search link'.split(' '));
function artwork(figure) {
    assert.equal(figure.visuals.length, 3, figure.title);
    const layout = figure.layout ?? 'steps';
    assert.ok(['steps', 'fork', 'delta'].includes(layout), figure.title);
    const flow = figure.visuals.map(pair => {
        const [shape,label,...extra] = pair.split('=');
        assert.ok(shapes.has(shape) && label && !extra.length, pair);
        return {shape,label};
    });
    return {layout,flow};
}

const python = String.raw`
import sys, json, math, os, subprocess
from PIL import Image, ImageDraw, ImageFont
payload=json.load(sys.stdin)
words=payload["words"]
W,H=640,360
out=payload["out"]
fontpath=os.environ.get("VIBE_DIAGRAM_FONT") or subprocess.check_output(["fc-match","-f","%{file}","Noto Sans CJK JP"],text=True).strip()
boldpath=os.environ.get("VIBE_DIAGRAM_BOLD_FONT") or subprocess.check_output(["fc-match","-f","%{file}","Noto Sans CJK JP:style=Bold"],text=True).strip()
if "CJK" not in fontpath and "VIBE_DIAGRAM_FONT" not in os.environ:
    raise SystemExit("Install Noto Sans CJK JP (fonts-noto-cjk) or set VIBE_DIAGRAM_FONT.")
cache={}
def font(size,bold=False):
    key=(size,bold)
    if key not in cache: cache[key]=ImageFont.truetype(boldpath if bold else fontpath,size)
    return cache[key]
def txt(d, xy, val, size=16, color="#19273a", bold=False, anchor=None):
    d.text(xy,val,font=font(size,bold),fill=color,anchor=anchor)
def wrap(d,s,f,limit):
    lines=[]
    for para in s.splitlines():
        cur=""
        # Languages with spaces break between words.
        if payload["spaced"]:
            for word in para.split(" "):
                if cur and d.textlength(cur+" "+word,font=f)>limit: lines.append(cur);cur=word
                else: cur=(cur+" "+word) if cur else word
            lines.append(cur);continue
        for ch in para:
            if cur and d.textlength(cur+ch,font=f)>limit:
                # Avoid starting lines with common Japanese closing punctuation.
                if ch in "、。）」』】！？": cur+=ch;ch=""
                lines.append(cur);cur=""
            cur+=ch
        lines.append(cur)
    return lines
def text_box(d,s,box,maxsize,minsize,color,bold=False):
    x,y,w,h=box
    for size in range(maxsize,minsize-1,-1):
        f=font(size,bold); lines=wrap(d,s,f,w-8)
        lineh=math.ceil(size*1.38)
        if len(lines)*lineh<=h:
            for j,line in enumerate(lines): txt(d,(x,y+j*lineh),line,size,color,bold)
            return
    raise ValueError("Text overflow (no clipping permitted): "+s)
def rounded(d,box,r,fill,stroke=None,width=1):
    d.rounded_rectangle(box,radius=r,fill=fill,outline=stroke,width=width)
def draw_icon(d,x,y,shape,c):
    # Consistent 64px visual lexicon, each icon tied to the caption's concept.
    def line(coords,w=3): d.line([(x+a,y+b) for a,b in coords],fill=c,width=w,joint="curve")
    def rect(a,b,w,h,r=3): d.rounded_rectangle((x+a,y+b,x+a+w,y+b+h),r,outline=c,width=3)
    def circle(cx,cy,r): d.ellipse((x+cx-r,y+cy-r,x+cx+r,y+cy+r),outline=c,width=3)
    if shape=="doc":
        line([(16,7),(41,7),(50,16),(50,56),(16,56),(16,7)]);line([(40,7),(40,18),(50,18)])
        for yy,xx in [(28,42),(35,42),(42,36)]:line([(23,yy),(xx,yy)])
    elif shape=="chat":
        line([(10,12),(54,12),(54,44),(31,44),(19,54),(19,44),(10,44),(10,12)])
        line([(19,22),(44,22)]);line([(19,30),(36,30)])
    elif shape=="folder":
        line([(8,17),(27,17),(33,23),(56,23),(56,52),(8,52),(8,17)]);line([(8,28),(56,28)])
    elif shape=="blocks":
        line([(10,13),(54,13),(54,25),(36,25),(36,30),(27,30),(27,25),(10,25),(10,13)])
        line([(10,33),(27,33),(27,38),(36,38),(36,33),(54,33),(54,46),(10,46),(10,33)])
    elif shape=="spark":
        line([(32,6),(39,24),(58,32),(39,39),(32,58),(24,39),(6,32),(24,24),(32,6)])
        line([(52,5),(52,19)]);line([(45,12),(59,12)]);line([(10,45),(10,57)]);line([(4,51),(16,51)])
    elif shape=="play":
        rect(7,10,50,43,5);line([(26,21),(43,32),(26,43),(26,21)])
    elif shape=="check":
        rect(11,10,42,45,5)
        for yy in [20,35]:line([(19,yy+3),(23,yy+7),(30,yy-1)]);line([(34,yy+3),(45,yy+3)])
    elif shape=="compare":
        rect(6,12,23,40,4);rect(35,12,23,40,4)
        for yy in [23,31,39]:line([(12,yy),(22,yy)])
        line([(41,23),(51,23)]);line([(41,28),(51,36)]);line([(51,28),(41,36)])
    elif shape=="history":
        circle(32,32,22);line([(32,17),(32,32),(43,32)]);line([(7,12),(7,26),(21,26)])
    elif shape=="restore":
        line([(18,13),(6,25),(18,37)]);line([(6,25),(35,25)])
        d.arc((x+18,y+25,x+52,y+59),270,90,fill=c,width=3)
    elif shape=="branch":
        line([(16,15),(16,49)]);line([(16,30),(40,30),(40,21)]);line([(16,40),(48,40),(48,48)])
        for a,b in [(16,10),(16,54),(40,16),(48,53)]:circle(a,b,5)
    elif shape=="lock":
        rect(14,26,36,28,4);d.arc((x+22,y+7,x+42,y+28),180,360,fill=c,width=3)
        line([(22,17),(22,26)]);line([(42,17),(42,26)]);line([(32,36),(32,45)])
    elif shape=="wrench":
        line([(42,9),(33,10),(26,16),(23,24),(25,30),(8,47),(7,52),(11,57),(17,57),(33,39),(40,40),(49,36),(54,28),(54,19),(42,30),(33,21),(42,9)])
    elif shape=="share":
        line([(20,32),(40,19)]);line([(20,32),(40,45)])
        for a,b in [(13,32),(47,15),(47,49)]:circle(a,b,7)
    elif shape=="star":
        pts=[]
        for i in range(10):
            angle=math.pi*i/5-math.pi/2;r=27 if i%2==0 else 12
            pts.append((32+r*math.cos(angle),32+r*math.sin(angle)))
        line(pts+[pts[0]])
    elif shape=="clock":
        circle(32,32,23);line([(32,15),(32,32),(45,40)])
    elif shape=="sound":
        line([(7,24),(18,24),(30,14),(30,50),(18,40),(7,40),(7,24)])
        d.arc((x+22,y+20,x+54,y+44),-72,72,fill=c,width=3)
        d.arc((x+24,y+13,x+62,y+51),-65,65,fill=c,width=3)
    elif shape=="fail":
        circle(32,32,24);line([(21,21),(43,43)]);line([(21,43),(43,21)])
    elif shape=="search":
        circle(26,26,17);line([(38,38),(56,56)],5)
    elif shape=="link":
        rect(4,20,34,24,8);rect(26,20,34,24,8)
    else: raise ValueError(shape)

def comparison(d,fig,step,soft,dark):
    focus=([0,2,2] if fig["terms"] else [1,2,2])[step]
    for i,(name,count,gap) in enumerate(zip(words["versions"],[5,6,6],[60,60,50])):
        y=86+i*47
        rounded(d,(25,y,615,y+42),7,soft if i==focus else "#ffffff",dark,1)
        txt(d,(75,y+20),name,17,dark,True,"mm")
        for j in range(count):
            x=145+round(j*gap*0.82)
            pts=[(x+math.cos(k*math.pi/5-math.pi/2)*(15 if k%2==0 else 7),
                  y+20+math.sin(k*math.pi/5-math.pi/2)*(15 if k%2==0 else 7)) for k in range(10)]
            d.polygon(pts,fill="#ffce56",outline="#805612",width=2)
        txt(d,(456,y+20),words["count"].replace("#",str(count)),17,dark,True,"mm")
        txt(d,(550,y+20),words["gap"].replace("#",str(gap)),17,"#ac3024" if i==2 else dark,True,"mm")
        if i==2 and step>=1:d.rounded_rectangle((497,y+4,604,y+38),6,outline="#ac3024",width=3)
    txt(d,(320,68),fig["flow"][step]["label"],16,dark,True,"mm")

def alternatives(d,fig,step,soft,dark):
    for i,(label,value) in enumerate(zip("ABC",words["branches"])):
        x,y=[(34,122),(342,79),(342,163)][i]
        if i: d.line([(228,153),(270,153),(316,y+31),(342,y+31)],fill=dark,width=4)
        rounded(d,(x,y,x+194,y+60),11,soft if step==i else "#ffffff",dark,4 if step==i else 1)
        txt(d,(x+24,y+30),label,22,dark,True,"mm")
        txt(d,(x+112,y+30),value,17,dark,True,"mm")
    txt(d,(158,97),fig["flow"][step]["label"],16,dark,True,"mm")

def render(fig,step):
    im=Image.new("RGB",(W,H),"#f8fafc");d=ImageDraw.Draw(im)
    soft,dark=fig["colors"]
    txt(d,(24,12),fig["category"]+words["dot"]+fig["unitTitle"],13,dark,True)
    text_box(d,fig["title"],(24,34,508,61),22,17,"#19273a",True)
    rounded(d,(550,14,614,42),12,soft)
    txt(d,(582,28),str(step+1)+" / 3",15,dark,True,"mm")
    if fig["layout"]=="delta":
        comparison(d,fig,step,soft,dark)
    elif fig["layout"]=="fork":
        alternatives(d,fig,step,soft,dark)
    else:
        for i,node in enumerate(fig["flow"]):
            x=43+i*188
            active=i==step
            color=dark if i<=step else "#45556a"
            if node["shape"]=="fail": color="#af3126"
            rounded(d,(x,102,x+176,224),12,soft if active else "#ffffff",color,2)
            draw_icon(d,x+56,109,node["shape"],color)
            if d.textlength(node["label"],font=font(16,True))>168: raise ValueError(node["label"])
            txt(d,(x+88,190),node["label"],16,color,True,"mm")
            txt(d,(x+88,211),words["scene"].replace("#",str(i+1)),12,"#536679",anchor="mm")
            if i<2:
                # Flow arrows live in the inter-card gutter, never cover either card.
                ax=x+179;ay=164
                d.line([(ax,ay),(ax+7,ay)],fill="#586b80",width=2)
                d.polygon([(ax+6,ay-4),(ax+12,ay),(ax+6,ay+4)],fill="#586b80")
    rounded(d,(24,234,616,347),10,"#ffffff","#c5d2de")
    txt(d,(39,241),words["scene"].replace("#",str(step+1)),13,dark,True)
    for i in range(3):rounded(d,(528+26*i,252,550+26*i,257),2,dark if i==step else "#dbe3ec")
    text_box(d,fig["frames"][step],(39,266,560,77),19,14,"#19273a")
    return im
for fig in payload["diagrams"]:
    images=[render(fig,i) for i in range(3)]
    for i,im in enumerate(images):
        im.save(os.path.join(out,fig["stills"][i]),optimize=True)
    images[0].save(os.path.join(out,fig["gif"]),save_all=True,append_images=images[1:],duration=[2600,2600,2600],loop=0,disposal=2,optimize=False)
    print(fig["id"],flush=True)
`;

async function main() {
    const files=(await readdir(source)).filter(s=>s.endsWith('.json')).sort();
    assert(files.length>0,'単元JSONがありません。');
    const diagrams=[], t=await wording(root,locale,['diagrams',...locale?files.map(f=>f.slice(0,-5)):[]]);
    for(const file of files){
        const {id:unitId,title:unitTitle,figures}=JSON.parse(await readFile(path.join(source,file),'utf8'));
        const unit={id:unitId,title:t(unitTitle),figures};
        assert.match(unit.id,/^vibe-[a-z0-9-]+$/);
        assert.equal(typeof unit.title,'string');
        assert.equal(unit.figures.length,4);
        assert.deepEqual(unit.figures.map(f=>f.category).sort(),[...categories].sort());
        for(const [i,category] of categories.entries()){
            const f=unit.figures.find(f=>f.category===category);
            assert.equal(typeof f.title,'string');
            assert.equal(f.frames.length,3);
            for(const frame of f.frames)assert(typeof frame==='string'&&frame.trim());
            const id=unit.id+'-'+(i+1);
            const stills=[1,2,3].map(n=>'assets/'+id+'-'+n+'.png');
            const {layout,flow}=artwork(f);
            diagrams.push({id,unit:unit.id,unitTitle:unit.title,title:t(f.title),category:t(category),frames:t.all(f.frames),gif:'assets/'+id+'.gif',poster:stills[0],stills,layout,flow:flow.map(node=>({...node,label:t(node.label)})),terms:category==='用語',colors:colors[category]});
        }
    }
    await mkdir(path.join(out,'assets'),{recursive:true});
    assert.equal(new Set(diagrams.map(d=>d.id)).size,diagrams.length,'Duplicate diagrams');
    const words={versions:['基準','要求','実際'].map(x=>t(x)),count:t('#個'),gap:t('間隔 #'),scene:t('場面 #'),dot:locale?': ':'・',
        branches:['共通の基準版','星の個数だけ','制限時間だけ'].map(x=>t(x))};
    const p=spawnSync(process.env.PYTHON || 'python3',['-c',python],{input:JSON.stringify({out,diagrams,spaced:!!locale,words}),encoding:'utf8',maxBuffer:8*1024*1024});
    if(p.error) throw p.error;
    if(p.status!==0)throw new Error(p.stderr||p.stdout||'Diagram render failed');
    console.log(p.stdout.trim());
    for(const f of diagrams){
        const decoded=new omggif.GifReader(await readFile(path.join(out,f.gif)));
        assert.equal(decoded.numFrames(),3,f.id);
        assert.equal(decoded.width,640);assert.equal(decoded.height,360);
        for(let i=0;i<3;i++)assert.equal(decoded.frameInfo(i).delay,260);
        delete f.flow; delete f.colors; delete f.layout; delete f.terms;
    }
    t.finish(['diagrams']);
    await writeFile(path.join(out,'diagrams.json'),JSON.stringify({version:1,diagrams},null,2)+'\n');
    console.log('Generated '+diagrams.length+' figures.');
}
await main();
