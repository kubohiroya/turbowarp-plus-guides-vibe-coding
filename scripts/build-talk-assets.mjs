// SPDX-License-Identifier: MPL-2.0
import {drawingSize} from './cast-art.ts';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile, copyFile} from 'node:fs/promises';
import path from 'node:path';
import {zipSync, strToU8} from 'fflate';
/** 英語版は、output に英語の名前（t で訳す）のスプライトを作る。 */
export async function buildTalkAssets(root, {output = path.join(root, 'docs/talk-lessons'), t = ja => ja} = {}) {
    const assets = path.join(output, 'assets');
    await mkdir(assets, {recursive:true});
    const save = async (filename, target, image, ext) => {
        const assetId = createHash('md5').update(image).digest('hex');
        target.costumes[0] = {...target.costumes[0], assetId, md5ext:assetId+'.'+ext, dataFormat:ext};
        await writeFile(path.join(assets, filename), zipSync({'sprite.json':strToU8(JSON.stringify(target)), [assetId+'.'+ext]:image},{mtime:new Date(1980,0,1)}));
    };
    const base = (name) => ({isStage:false,name,variables:{},lists:{},broadcasts:{},blocks:{},comments:{},currentCostume:0,costumes:[],sounds:[],volume:100,visible:false,x:0,y:0,size:100,direction:90,draggable:false,rotationStyle:"don't rotate"});
    for(const [actor,filename,name] of [['pura','pura-explain.svg',t('プラ（講座）')],['moko','moko-think.svg',t('モコ（講座）')]]){
        const image=await readFile(path.join(root,'story/assets',filename));
        const [width,height]=drawingSize(image);
        const target=base(name); target.size=9000/Math.max(width,height);
        target.costumes=[{name,bitmapResolution:1,rotationCenterX:width/2,rotationCenterY:height/2}];
        await copyFile(path.join(root,'story/assets',filename),path.join(assets,filename));
        await save(actor+'.sprite3',target,image,'svg');
    }
    await copyFile(path.join(root,'story/assets/moko-celebrate.svg'),path.join(assets,'moko-celebrate.svg'));
    const target=base(t('講座：星の個数のコード例（実習は別作品）'));
    target.costumes=[{name:t('星'),bitmapResolution:1,rotationCenterX:50,rotationCenterY:50}];
    const star=strToU8('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><path d="M50 4l13 30 33 3-25 22 8 33-29-17-29 17 8-33L4 37l33-3z" fill="#ffd45b" stroke="#9a6429" stroke-width="3"/></svg>');
    target.variables.count=[t('星の個数（例）'),5];
    target.blocks={key:{opcode:'event_whenkeypressed',next:'set',parent:null,inputs:{},fields:{KEY_OPTION:['g',null]},shadow:false,topLevel:true,x:45,y:45},
      set:{opcode:'data_setvariableto',next:null,parent:'key',inputs:{VALUE:[1,[4,'5']]},fields:{VARIABLE:[t('星の個数（例）'),'count']},shadow:false,topLevel:false}};
    await save('practice.sprite3',target,star,'svg');
}
