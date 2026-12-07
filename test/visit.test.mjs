import test from 'node:test';
import assert from 'node:assert/strict';
import {formatVisitSummary} from '../docs/visit.mjs';

const summary = {date:'2026/12/08',facts:[{label:'我觀察到的',text:'眼下（右側）'}],goal:'我想看看下顎線',approved:'',questions:['回診如何追蹤？']};
test('下載的摘要分開記錄實際觀察、期望和患者問題',()=>{
  const text=formatVisitSummary(summary);
  assert.match(text,/我觀察到的：眼下（右側）/);
  assert.match(text,/我想討論的外觀情境\n我想看看下顎線/);
  assert.match(text,/這次想問醫師\n• 回診如何追蹤？/);
  assert.doesNotMatch(text,/我確認的 AI 整理/);
});
test('沒有選填資料時僅輸出自述；確認後的 AI 才列入',()=>{
  const text=formatVisitSummary({...summary,goal:'',questions:[],approved:'我只注意到右側。'});
  assert.doesNotMatch(text,/外觀情境|想問醫師/);assert.match(text,/我確認的 AI 整理\n我只注意到右側。/);
});
