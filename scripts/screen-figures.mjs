// SPDX-License-Identifier: MPL-2.0
// 「画面を操作した後」の図の定義。写すのは scripts/render-screen-figures.mjs。
// 配布ZIPの履歴を Plus Editor で開き、会話の順に実際に操作する。
import assert from 'node:assert/strict';
import {branch as branchLine,openFolder} from './practice-folder.mjs';
/** t は画面と履歴の言葉を、作る図の言語に置き換える。 */
export function screensFor(t,locale){
 const branch=q=>branchLine(q,t);
 const wide={width:1400,height:860},start=(p,name)=>openFolder(p,`docs/${locale?locale+'/':''}exercises/${name}.zip`,name,name,wide,t);
 const row=(q,text)=>q.locator('text='+JSON.stringify(text)).filter({visible:true}).first();
 const item=(q,text)=>q.getByText(text,{exact:true}).filter({visible:true}).last();
 const dialog=q=>q.locator('dialog[open]').last();
 /** 履歴の引出しの、説明の下から last の行まで。 */
 const history=async(q,last,extra=[])=>{const a=await branch(q).first().boundingBox(),b=await row(q,last).boundingBox();return [{x:4,y:a.y+a.height+8,width:294,height:b.y+b.height+24-a.y-a.height-8},...extra]};
 const menu=async(q,text)=>{const r=await row(q,text).boundingBox(),all=q.locator('button:visible',{hasText:/^\s*⋯\s*$/});for(let i=0;i<await all.count();i++){const b=await all.nth(i).boundingBox();if(b.x<300&&Math.abs(b.y+b.height/2-r.y-r.height/2-10)<22){await all.nth(i).click();await q.waitForTimeout(600);return}}assert.fail('menu '+text)};
 const close=async q=>{await q.keyboard.press('Escape');await q.waitForTimeout(500)};
 const back=async(q,text)=>{await menu(q,text);await item(q,t('この版に戻す…')).click();await q.waitForTimeout(2500)};
 const confirm=async q=>{await dialog(q).getByRole('button',{name:t('復元してコミット')}).click();await q.waitForTimeout(5000)};
 const A=t('A: 基準の5個'),NORMAL=t('B: 正常な時間制限');
 return {
  'vibe-intro':{
   'practice-07':{open:true,caption:'A の右端の「⋯」を押すと出るメニュー：見るだけなら「この版を開く」',alt:'履歴の A の行の「⋯」から出たメニュー。「この版を開く」が赤い枠で囲まれている。その下に「この版に戻す…」がある。',
    async steps(p){const q=await start(p,'history-intro');await menu(q,A);return {page:q,clip:await history(q,A,[item(q,t('コミットの ID をコピー'))]),pad:6,marks:[item(q,t('この版を開く'))],text:[t('この版を開く'),t('この版に戻す'),t('B: 星を6個に変更')]}}},
   'practice-08':{caption:'「この版に戻す…」の確認：変わるファイルを読んでから「復元してコミット」',alt:'「この版に戻す…」の画面。変更されるファイルの一覧があり、「復元してコミット」が赤い枠で囲まれている。',
    async steps(q){await close(q);await back(q,A);const d=dialog(q);return {clip:[d],marks:[d.getByRole('button',{name:t('復元してコミット')})],text:['project.source.json',t('復元してコミット'),t('キャンセル')]}}},
   'practice-09':{caption:'復元後の履歴：B も A も残り、上に新しいコミットが増える',alt:'履歴のいちばん上に復元のコミットがあり、その下に B: 星を6個に変更、A: 基準の5個 が残っている。',
    async steps(q){await confirm(q);return {clip:await history(q,A),text:['Restore',t('B: 星を6個に変更'),A]}}}},
  'vibe-restore':{
   'restore-practice-02':{open:true,caption:'B の「⋯」→「この版を開く」：見るだけなので、今の C は変わらない',alt:'履歴は上から C: 二重加点の不具合、B: 正常な時間制限、A: 基準。B の「⋯」のメニューで「この版を開く」が赤い枠で囲まれている。',
    async steps(p){const q=await start(p,'history-restore');await menu(q,NORMAL);return {page:q,clip:await history(q,t('A: 基準'),[item(q,t('コミットの ID をコピー'))]),pad:6,marks:[item(q,t('この版を開く'))],text:[t('この版を開く'),t('C: 二重加点の不具合'),NORMAL]}}},
   'restore-practice-04':{caption:'確認の画面：まずは「キャンセル」で閉じ、何も変わらないことを確かめる',alt:'「この版に戻す…」の画面。変更されるファイルの一覧があり、「キャンセル」が赤い枠で囲まれている。',
    async steps(q){await close(q);await back(q,NORMAL);const d=dialog(q);return {clip:[d],marks:[d.getByRole('button',{name:t('キャンセル')})],text:['project.source.json',t('キャンセル'),t('復元してコミット')]}}},
   'restore-practice-05':{caption:'「復元してコミット」の後：C・B は残り、その上に R が増える',alt:'履歴のいちばん上に復元のコミット R があり、その下に C: 二重加点の不具合、B: 正常な時間制限、A: 基準 が残っている。',
    async steps(q){await dialog(q).getByRole('button',{name:t('キャンセル')}).click();await q.waitForTimeout(600);await back(q,NORMAL);await confirm(q);return {clip:await history(q,t('A: 基準')),text:['Restore',t('C: 二重加点の不具合'),NORMAL]}}}},
 };
}
