import test from "node:test";
import assert from "node:assert/strict";
import {questions, emptyAnswers, choose, summarize} from "../docs/model.mjs";

const [weight, face, method, habits] = questions;
test("四題、空白起始、首題選項互斥", () => {
  assert.equal(questions.length, 4);
  const first = emptyAnswers();
  first[0].push("under3");
  assert.deepEqual(emptyAnswers(), [[], [], [], []]);
  assert.deepEqual(choose(weight, ["under3"], "under5"), ["under5"]);
});
test("每種臉部選項在 5 × 7 × 7 種單選背景下都保持原文", () => {
  for (const [id,label] of face.options)
    for (const [w] of weight.options)
      for (const [m] of method.options)
        for (const [h] of habits.options) {
          const report = summarize([[w],[id],[m],[h]]);
          assert.deepEqual(report[1].values, [label]);
        }
});
test("所有有效複選組合只顯示勾選內容", () => {
  const regular = face.options.filter(([id]) => !face.exclusive.includes(id));
  for (let mask = 1; mask < 2 ** regular.length; mask++) {
    const picks = regular.filter((_, i) => mask & (1 << i));
    const selected = picks.reduce((values, [id]) => choose(face, values, id), []);
    assert.deepEqual(summarize([[],selected,[],[]])[1].values, picks.map(([,label]) => label));
  }
});
test("無變化、不確定、略過等選項在兩個切換方向都互斥", () => {
  for (const q of [face, method, habits]) {
    const [regular] = q.options.find(([id]) => !q.exclusive.includes(id));
    for (const id of q.exclusive) {
      assert.deepEqual(choose(q,[regular],id),[id]);
      assert.deepEqual(choose(q,[id],regular),[regular]);
      assert.deepEqual(choose(q,[id],id),[]);
    }
  }
});
test("返回改選會移除舊答案，其他三題原樣保留", () => {
  const answers = [["atleast5"],["eyes","cheeks"],["activity"],["stress"]];
  answers[1] = choose(face, answers[1], "none");
  assert.deepEqual(summarize(answers).map(row => row.values),
    [["減少 5 公斤以上"],["沒有明顯變化"],["增加運動或日常活動"],["感到壓力較大"]]);
});
