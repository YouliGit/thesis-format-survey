import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('../data/questions.js');
const core = require('../assets/survey-core.js');

const SECTIONS = globalThis.SURVEY_SECTIONS;

test('题库结构完整：6 个部分、49 道题、ID 唯一', () => {
  assert.equal(SECTIONS.length, 6);
  const questions = core.flattenQuestions(SECTIONS);
  assert.equal(questions.length, 49);
  const ids = questions.map((q) => q.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('题型齐全，且必填标记正确', () => {
  const questions = core.flattenQuestions(SECTIONS);
  const types = new Set(questions.map((q) => q.type));
  for (const type of ['single', 'multi', 'scale', 'text', 'longtext']) {
    assert.ok(types.has(type), `缺少题型 ${type}`);
  }
  const optional = questions.filter((q) => q.required === false).map((q) => q.id);
  assert.deepEqual(optional, ['q47', 'q48', 'q49']);
});

test('isEmpty 能识别空值', () => {
  assert.equal(core.isEmpty(''), true);
  assert.equal(core.isEmpty('   '), true);
  assert.equal(core.isEmpty(null), true);
  assert.equal(core.isEmpty(undefined), true);
  assert.equal(core.isEmpty([]), true);
  assert.equal(core.isEmpty(['', ' ']), true);
  assert.equal(core.isEmpty('Word'), false);
  assert.equal(core.isEmpty(['Word']), false);
});

test('单选题：未选判为未答，选中判为已答', () => {
  const q = { id: 't1', type: 'single', title: '单选题', options: ['A', 'B'] };
  assert.equal(core.isAnswered(q, ''), false);
  assert.equal(core.isAnswered(q, undefined), false);
  assert.equal(core.isAnswered(q, 'A'), true);
});

test('多选题：空数组未答，有选项已答', () => {
  const q = { id: 't2', type: 'multi', title: '多选题', options: ['A', 'B'] };
  assert.equal(core.isAnswered(q, []), false);
  assert.equal(core.isAnswered(q, ['']), false);
  assert.equal(core.isAnswered(q, ['A']), true);
});

test('多选题上限：超过 max 触发 overflow', () => {
  const q = { id: 't3', type: 'multi', title: '限选', max: 3, options: ['A', 'B', 'C', 'D'] };
  assert.equal(core.exceedsMax(q, ['A', 'B', 'C']), false);
  assert.equal(core.exceedsMax(q, ['A', 'B', 'C', 'D']), true);
  const result = core.validate([q], { t3: ['A', 'B', 'C', 'D'] });
  assert.equal(result.ok, false);
  assert.deepEqual(result.overflow, ['t3']);
});

test('填空题：只有空白字符视为未答', () => {
  const q = { id: 't4', type: 'text', title: '填空' };
  assert.equal(core.isAnswered(q, '   '), false);
  assert.equal(core.isAnswered(q, '内容'), true);
});

test('选填题不参与必答校验', () => {
  const q = { id: 't5', type: 'text', title: '选填', required: false };
  const result = core.validate([q], {});
  assert.equal(result.ok, true);
  assert.deepEqual(result.missing, []);
});

test('validate 返回缺失题号列表', () => {
  const questions = [
    { id: 'a', type: 'single', title: 'A', options: ['1'] },
    { id: 'b', type: 'single', title: 'B', options: ['1'] }
  ];
  const result = core.validate(questions, { a: '1' });
  assert.equal(result.ok, false);
  assert.deepEqual(result.missing, ['b']);
});

test('csvEscape 处理逗号、引号、换行', () => {
  assert.equal(core.csvEscape('普通文本'), '普通文本');
  assert.equal(core.csvEscape('含,逗号'), '"含,逗号"');
  assert.equal(core.csvEscape('含"引号"'), '"含""引号"""');
  assert.equal(core.csvEscape('第一行\n第二行'), '"第一行\n第二行"');
});

test('长表导出：表头 + 49 行', () => {
  const answers = { q1: 'Word', q2: '会基础排版' };
  const csv = core.answersToCSV(SECTIONS, answers);
  const lines = csv.split('\r\n');
  assert.equal(lines[0], '题号,题目,答案');
  assert.equal(lines.length, 1 + 49);
  assert.ok(lines[1].startsWith('Q1,您主要用什么工具写论文？,Word'));
});

test('宽表导出：表头与数据都只有一行', () => {
  const answers = { q1: 'Word' };
  const csv = core.answersToWideCSV(SECTIONS, answers);
  const lines = csv.split('\r\n');
  assert.equal(lines.length, 2);
  assert.equal(lines[0].split(',').length >= 49, true);
  assert.ok(lines[1].startsWith('Word'));
});

test('多选题导出用中文分号连接', () => {
  const questions = [{ id: 'm', type: 'multi', title: '多选', options: ['A', 'B'] }];
  const csv = core.answersToCSV([{ questions }], { m: ['A', 'B'] });
  assert.ok(csv.includes('A；B'));
});

test('“其他”选项的补充文本能完整导出', () => {
  const questions = [{
    id: 'o',
    type: 'single',
    title: '其他题',
    options: ['A', { label: '其他', allowInput: true }]
  }];
  const csv = core.answersToCSV([{ questions }], { o: '其他：自建模板' });
  assert.ok(csv.includes('其他：自建模板'));
});

test('进度统计：已答数与百分比', () => {
  const stat = core.countAnswered(SECTIONS, { q1: 'Word', q2: '会基础排版' });
  assert.equal(stat.total, 49);
  assert.equal(stat.answered, 2);
  assert.equal(core.progressPercent(SECTIONS, { q1: 'Word' }), 2);
  assert.equal(core.progressPercent(SECTIONS, {}), 0);
});

test('JSON 导出包含全部题目与元信息', () => {
  const json = JSON.parse(core.toJSON(SECTIONS, { q1: 'Word' }));
  assert.ok(json.exportedAt);
  assert.equal(Object.keys(json.answers).length, 49);
  assert.equal(json.answers.q1.value, 'Word');
  assert.equal(json.answers.q1.no, 1);
});
