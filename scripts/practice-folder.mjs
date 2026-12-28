// SPDX-License-Identifier: MPL-2.0
// 配布ZIPの練習フォルダを、ブラウザー内の作品フォルダとして Plus Editor で開く（図を作るときだけ使う）。
import fs from 'node:fs/promises';
import {unzipSync} from 'fflate';
const git=(q,t)=>q.locator(`[title="${t('Git 履歴')}"]:visible`).first();
/** 履歴の引出しの「作業中のブランチは…」の行。 */
export const branch=(q,t)=>q.getByText(new RegExp(t('作業中のブランチは'))).first();
/** zip の中の folder を title の名前で入れ、「ブラウザーに保存したフォルダを開く…」から開く。履歴の引出しも開いておく。 */
export async function openFolder(page,zip,folder,title=folder.split('/').pop(),viewport={width:1280,height:800},t=text=>text){
 const files=Object.entries(unzipSync(await fs.readFile(zip))).filter(([n])=>n.startsWith(folder+'/')&&!n.endsWith('/')).map(([n,b])=>[n.slice(folder.length+1),Buffer.from(b).toString('base64')]);
 await page.evaluate(async({files,title})=>{
  const put=async(d,f,bytes)=>{const s=f.split('/'),n=s.pop();for(const x of s)d=await d.getDirectoryHandle(x,{create:true});const w=await(await d.getFileHandle(n,{create:true})).createWritable();await w.write(bytes);await w.close()};
  const at=async(d,...names)=>{for(const n of names)d=await d.getDirectoryHandle(n,{create:true});return d},root=await navigator.storage.getDirectory(),id=crypto.randomUUID(),now=Date.now();
  const project=await at(root,'turbowarp-plus','projects',id);for(const [f,b] of files)await put(project,f,Uint8Array.from(atob(b),c=>c.charCodeAt(0)));
  await put(await at(root,'turbowarp-plus','project-info'),id+'.json',new TextEncoder().encode(JSON.stringify({title,projectPath:'',createdAt:now,updatedAt:now})));
 },{files,title});
 if(!await page.getByRole('button',{name:t('ブラウザーに保存したフォルダを開く…')}).count())await git(page,t).click();
 // 作品フォルダは新しいタブで開く。
 const [tab]=await Promise.all([page.context().waitForEvent('page'),page.getByRole('button',{name:t('ブラウザーに保存したフォルダを開く…')}).last().click()]);
 await tab.setViewportSize(viewport);await tab.getByText(title,{exact:true}).last().click({timeout:90000});await tab.waitForTimeout(700);
 await tab.getByRole('button',{name:t('開く'),exact:true}).last().click();await tab.locator('.dv-tab',{hasText:t('ローカル Git')}).first().waitFor({timeout:60000});await tab.waitForTimeout(5000);
 if(!await branch(tab,t).count())await git(tab,t).click();
 await tab.waitForTimeout(3000);return tab;
}
