/**
 * 问卷核心逻辑：与 DOM 无关，浏览器和 Node 都能用。
 * 浏览器：window.SurveyCore
 * Node：  require('./assets/survey-core.js')
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SurveyCore = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var CSV_BOM = '\uFEFF';

  function optionLabel(option) {
    return typeof option === 'string' ? option : option.label;
  }

  function allowInput(option) {
    return typeof option === 'object' && option !== null && option.allowInput === true;
  }

  function normalizeQuestion(question) {
    var options = (question.options || []).map(function (option) {
      return typeof option === 'string'
        ? { label: option, allowInput: false }
        : { label: option.label, allowInput: option.allowInput === true };
    });
    return {
      id: question.id,
      type: question.type,
      title: question.title,
      required: question.required !== false,
      max: question.max || 0,
      placeholder: question.placeholder || '',
      options: options
    };
  }

  function flattenQuestions(sections) {
    var result = [];
    (sections || []).forEach(function (section) {
      (section.questions || []).forEach(function (question) {
        result.push(normalizeQuestion(question));
      });
    });
    return result;
  }

  function isEmpty(value) {
    if (value === undefined || value === null) return true;
    if (typeof value === 'string') return value.trim() === '';
    if (Array.isArray(value)) {
      return value.filter(function (item) {
        return !isEmpty(item);
      }).length === 0;
    }
    return false;
  }

  function isAnswered(question, value) {
    var q = normalizeQuestion(question);
    if (q.type === 'multi') {
      if (!Array.isArray(value) || value.length === 0) return false;
      return value.some(function (item) {
        return !isEmpty(item);
      });
    }
    if (q.type === 'single' || q.type === 'scale') {
      return typeof value === 'string' && value !== '';
    }
    return typeof value === 'string' && value.trim() !== '';
  }

  function exceedsMax(question, value) {
    var q = normalizeQuestion(question);
    if (q.type !== 'multi' || !q.max) return false;
    return Array.isArray(value) && value.length > q.max;
  }

  /**
   * 校验一组题目，返回 { ok, missing: [id], overflow: [id] }
   */
  function validate(questions, answers) {
    var missing = [];
    var overflow = [];
    (questions || []).forEach(function (raw) {
      var question = normalizeQuestion(raw);
      var value = answers ? answers[question.id] : undefined;
      if (question.required && !isAnswered(question, value)) {
        missing.push(question.id);
      }
      if (exceedsMax(question, value)) {
        overflow.push(question.id);
      }
    });
    return {
      ok: missing.length === 0 && overflow.length === 0,
      missing: missing,
      overflow: overflow
    };
  }

  function formatAnswer(question, value) {
    var q = normalizeQuestion(question);
    if (isEmpty(value)) return '';
    if (q.type === 'multi') {
      return value.join('；');
    }
    return String(value).trim();
  }

  function csvEscape(value) {
    var text = value === undefined || value === null ? '' : String(value);
    if (/[",\r\n]/.test(text)) {
      return '"' + text.replace(/"/g, '""') + '"';
    }
    return text;
  }

  /**
   * 长表：一行一题，适合逐题统计。
   */
  function answersToCSV(sections, answers) {
    var questions = flattenQuestions(sections);
    var lines = ['题号,题目,答案'];
    questions.forEach(function (question, index) {
      lines.push([
        csvEscape('Q' + (index + 1)),
        csvEscape(question.title),
        csvEscape(formatAnswer(question, answers ? answers[question.id] : ''))
      ].join(','));
    });
    return lines.join('\r\n');
  }

  /**
   * 宽表：一行一份答卷，适合合并多人数据做交叉分析。
   */
  function answersToWideCSV(sections, answers) {
    var questions = flattenQuestions(sections);
    var header = questions.map(function (question, index) {
      return csvEscape('Q' + (index + 1) + ' ' + question.title);
    });
    var row = questions.map(function (question) {
      return csvEscape(formatAnswer(question, answers ? answers[question.id] : ''));
    });
    return [header.join(','), row.join(',')].join('\r\n');
  }

  function toJSON(sections, answers) {
    var questions = flattenQuestions(sections);
    return JSON.stringify({
      exportedAt: new Date().toISOString(),
      answers: questions.reduce(function (acc, question, index) {
        acc[question.id] = {
          no: index + 1,
          title: question.title,
          value: answers ? answers[question.id] : ''
        };
        return acc;
      }, {})
    }, null, 2);
  }

  function countAnswered(sections, answers) {
    var questions = flattenQuestions(sections);
    var answered = questions.filter(function (question) {
      return isAnswered(question, answers ? answers[question.id] : '');
    }).length;
    return { answered: answered, total: questions.length };
  }

  function progressPercent(sections, answers) {
    var stat = countAnswered(sections, answers);
    if (stat.total === 0) return 0;
    return Math.round((stat.answered / stat.total) * 100);
  }

  return {
    CSV_BOM: CSV_BOM,
    optionLabel: optionLabel,
    allowInput: allowInput,
    normalizeQuestion: normalizeQuestion,
    flattenQuestions: flattenQuestions,
    isEmpty: isEmpty,
    isAnswered: isAnswered,
    exceedsMax: exceedsMax,
    validate: validate,
    formatAnswer: formatAnswer,
    csvEscape: csvEscape,
    answersToCSV: answersToCSV,
    answersToWideCSV: answersToWideCSV,
    toJSON: toJSON,
    countAnswered: countAnswered,
    progressPercent: progressPercent
  };
});
