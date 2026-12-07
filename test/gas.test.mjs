import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {scenarios} from '../docs/scenarios.mjs';
import {togglePoint} from '../docs/face.mjs';

const code = readFileSync(new URL('../gas/Code.gs', import.meta.url),'utf8');
const facts = [
  {key:'weight',text:'不確定或沒有量體重'}, {key:'face',text:'眼下凹陷或淚溝較明顯（右側）'},
  {key:'method',text:'調整飲食內容或份量'}, {key:'habits',text:'常熬夜或睡不好'},
  {key:'note',text:'拍照時，只有右眼下較明顯。'}
];
function sandbox() {
  const props = new Map(), calls=[];
  const prompts = ['summary',...Object.keys(scenarios).filter(k=>k!=='maintain')].map(k=>[k,k,'示範文字 '+k]);
  const limits = [['text_daily_limit','1'],['image_daily_limit','1']];
  const book = {getId:()=>'fixture',getSheetByName(name){
    const rows=name==='執行設定'?limits:prompts;
    return {getLastRow:()=>4+rows.length,getRange:()=>({getDisplayValues:()=>rows})};
  }};
  const properties={getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v),
    setProperties:batch=>Object.entries(batch).forEach(([k,v])=>props.set(k,v)),deleteProperty:k=>props.delete(k)};
  const ctx=vm.createContext({
    SpreadsheetApp:{getActiveSpreadsheet:()=>book},
    PropertiesService:{getScriptProperties:()=>properties},
    ContentService:{MimeType:{JSON:'JSON'},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})},
    LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
    Utilities:{formatDate:()=> '20261208',base64Decode:s=>Buffer.from(s,'base64'),newBlob:v=>({getBytes:()=>Buffer.from(v)})},
    UrlFetchApp:{fetch:(url,req)=>{
      calls.push({url,req});
      const result=url.endsWith('/responses')?{status:'completed',output:[{type:'message',content:[{type:'output_text',text:'我拍照時，只有右眼下較明顯。'}]}]}:{data:[{b64_json:'/9j/fixture'}]};
      return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(result)};
    }}
  });
  vm.runInContext(code,ctx);ctx.setupClinic();
  function post(data){return ctx.doPost({postData:{contents:JSON.stringify(data)}});}
  return {post,ctx,props,calls,prompts,limits,book,enable:()=>props.set('OPENAI_API_KEY','unit-test-placeholder')};
}
test('缺少金鑰與缺少同意皆不呼叫 OpenAI',()=>{
  const s=sandbox(); assert.equal(s.post({action:'summary',consent:true,facts}).code,'setup');
  s.enable();assert.equal(s.post({action:'summary',facts}).code,'invalid');assert.equal(s.calls.length,0);
});
test('提示詞隨編輯更新、僅傳送已填欄位與保留左右，醫師摘要不持久化',()=>{
  const s=sandbox();s.enable();s.prompts[0][2]='更新後的門診文字';s.ctx.onEdit({range:{getSheet:()=>({getName:()=>'OpenAI提示詞'})},source:s.book});
  const result=s.post({action:'summary',facts,consent:true,photo:'不應轉送'});
  assert.equal(result.text,'我拍照時，只有右眼下較明顯。');
  const sent=JSON.parse(s.calls[0].req.payload);assert.match(sent.instructions,/更新後/);assert.match(sent.input,/只有右眼下/);
  assert.doesNotMatch(JSON.stringify(sent),/不應轉送/);assert.equal(sent.store,false);
  assert.doesNotMatch(JSON.stringify([...s.props]),/只有右眼下/);
});
test('每日共用上限與停用設定都阻擋額外費用',()=>{
  const s=sandbox();s.enable();const payload={action:'summary',facts,consent:true};assert.equal(s.post(payload).ok,true);
  assert.equal(s.post(payload).code,'quota');assert.equal(s.calls.length,1);
  const zero=sandbox();zero.enable();zero.limits[0][1]='0';zero.ctx.setupClinic();
  assert.equal(zero.post(payload).code,'quota');assert.equal(zero.calls.length,0);
});
test('錯誤輸入、未知部位與遺漏欄位不呼叫模型',()=>{
  const s=sandbox();s.enable();assert.equal(s.post({action:'summary',facts:facts.slice(1),consent:true}).code,'invalid');
  assert.equal(s.post({action:'simulate',mode:'age',target:'任意',photo:'not-a-photo',keep:[],consent:true}).code,'invalid');assert.equal(s.calls.length,0);
});
test('所有付費情境與網站選項相符，僅送圖片與外觀選項',()=>{
  const b64=Buffer.from([255,216,255,224,0,16,11,12,13,14,255,217]).toString('base64');
  for (const [mode,{targets}] of Object.entries(scenarios)) {
    if(mode==='maintain')continue;
    for (const target of targets) {
      const s=sandbox();s.enable();const result=s.post({action:'simulate',mode,target,keep:['smile'],photo:'data:image/jpeg;base64,'+b64,consent:true,facts});
      assert.match(result.image,/^data:image\/jpeg;base64,/);const {url,req}=s.calls[0];
      assert.match(url,/\/images\/edits$/);assert.match(req.payload.prompt,/原本的笑紋/);
      assert.ok(req.payload['image[]']);assert.equal(req.payload.facts,undefined);
    }
  }
});
test('兩側標記可個別取消',()=>{assert.equal(togglePoint('right','left'),'both');assert.equal(togglePoint('both','right'),'left');assert.equal(togglePoint('left','left'),null);});
test('採用經診所帳號實測可用的影像模型',()=>{
  const s=sandbox();s.enable();
  const bytes=Buffer.from([255,216,255,224,0,16,11,12,13,14,255,217]);
  s.post({action:'simulate',mode:'light',target:'柔和側光',keep:[],photo:'data:image/jpeg;base64,'+bytes.toString('base64'),consent:true});
  assert.equal(s.calls[0].req.payload.model,'gpt-image-2.6-flare');
});
