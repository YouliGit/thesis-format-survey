/* 问卷交互层：渲染、校验、草稿、导出 */
(function () {
  'use strict';

  var SECTIONS = window.SURVEY_SECTIONS || [];
  var META = window.SURVEY_META || {};
  var CORE = window.SurveyCore;
  var STORAGE_KEY = 'thesis-format-survey:draft:v1';
  var OTHER_PREFIX = '其他：';

  var GLOBAL_INDEX = {};
  (function () {
    var n = 0;
    SECTIONS.forEach(function (section) {
      section.questions.forEach(function (question) {
        GLOBAL_INDEX[question.id] = ++n;
      });
    });
  })();

  var state = {
    current: 0,
    answers: {},
    startedAt: Date.now(),
    submitted: false
  };

  /* 当前读取到的草稿，restart 时必须一并置空，否则会复活旧答案 */
  var draft = null;

  var el = {
    intro: document.getElementById('intro'),
    survey: document.getElementById('survey'),
    result: document.getElementById('result'),
    startBtn: document.getElementById('startBtn'),
    resetBtn: document.getElementById('resetBtn'),
    draftHint: document.getElementById('draftHint'),
    sectionLabel: document.getElementById('sectionLabel'),
    progressText: document.getElementById('progressText'),
    progressBar: document.getElementById('progressBar'),
    progressFill: document.getElementById('progressFill'),
    sectionTitle: document.getElementById('sectionTitle'),
    sectionDesc: document.getElementById('sectionDesc'),
    questionList: document.getElementById('questionList'),
    errorBox: document.getElementById('errorBox'),
    prevBtn: document.getElementById('prevBtn'),
    nextBtn: document.getElementById('nextBtn'),
    submitBtn: document.getElementById('submitBtn'),
    resultSummary: document.getElementById('resultSummary'),
    downloadCsvBtn: document.getElementById('downloadCsvBtn'),
    downloadWideBtn: document.getElementById('downloadWideBtn'),
    downloadJsonBtn: document.getElementById('downloadJsonBtn'),
    restartBtn: document.getElementById('restartBtn'),
    versionLabel: document.getElementById('versionLabel')
  };

  /* ---------- 存储 ---------- */

  function readDraft() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return null;
      return data;
    } catch (error) {
      return null;
    }
  }

  function saveDraft() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        answers: state.answers,
        current: state.current,
        startedAt: state.startedAt,
        updatedAt: Date.now()
      }));
    } catch (error) {
      /* 隐私模式或 file:// 限制时静默降级 */
    }
  }

  function clearDraft() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      /* ignore */
    }
  }

  /* ---------- 答案读写 ---------- */

  function hasOtherValue(value) {
    return typeof value === 'string' && value.indexOf(OTHER_PREFIX) === 0;
  }

  function splitOther(value) {
    return hasOtherValue(value) ? value.slice(OTHER_PREFIX.length) : '';
  }

  function setAnswer(id, value) {
    state.answers[id] = value;
    saveDraft();
    refreshProgress();
  }

  /* ---------- 渲染 ---------- */

  function renderSection() {
    var section = SECTIONS[state.current];
    if (!section) return;

    el.sectionLabel.textContent = '第 ' + (state.current + 1) + ' / ' + SECTIONS.length + ' 部分';
    el.sectionTitle.textContent = section.title;
    el.sectionDesc.textContent = section.desc || '';
    el.questionList.innerHTML = '';

    section.questions.forEach(function (question) {
      el.questionList.appendChild(renderQuestion(question));
    });

    el.prevBtn.disabled = state.current === 0;
    var isLast = state.current === SECTIONS.length - 1;
    el.nextBtn.hidden = isLast;
    el.submitBtn.hidden = !isLast;

    el.errorBox.hidden = true;
    refreshProgress();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderQuestion(question) {
    var inputType = question.type === 'multi' ? 'checkbox' : 'radio';
    var answer = state.answers[question.id];

    var wrap = document.createElement('div');
    wrap.className = 'question';
    wrap.dataset.id = question.id;
    wrap.dataset.type = question.type;

    var title = document.createElement('div');
    title.className = 'q-title';
    title.innerHTML =
      '<span class="q-index">' + GLOBAL_INDEX[question.id] + '</span>' +
      '<span class="q-text"></span>' +
      (question.required === false ? '<span class="q-optional">选填</span>' : '<span class="q-required">*</span>');
    title.querySelector('.q-text').textContent = question.title;
    wrap.appendChild(title);

    if (question.type === 'text' || question.type === 'longtext') {
      var field = document.createElement(question.type === 'text' ? 'input' : 'textarea');
      field.className = 'text-field';
      field.name = question.id;
      field.value = typeof answer === 'string' ? answer : '';
      field.placeholder = question.placeholder || '请输入';
      if (question.type === 'longtext') {
        field.rows = 4;
      }
      field.addEventListener('input', function () {
        setAnswer(question.id, field.value);
      });
      wrap.appendChild(field);
      return wrap;
    }

    var list = document.createElement('div');
    list.className = 'options' + (question.type === 'scale' ? ' options-scale' : '');
    var otherInput = null;

    question.options.forEach(function (option) {
      var label = CORE.optionLabel(option);
      var withInput = CORE.allowInput(option);

      var item = document.createElement('label');
      item.className = 'option';
      if (question.type === 'scale') item.classList.add('option-scale');

      var input = document.createElement('input');
      input.type = inputType;
      input.name = question.id;
      input.value = label;

      if (question.type === 'multi') {
        var selected = Array.isArray(answer) && answer.some(function (item2) {
          return item2 === label || item2.indexOf(label + '：') === 0;
        });
        input.checked = selected;
      } else if (typeof answer === 'string') {
        input.checked = answer === label || answer.indexOf(label + '：') === 0;
      }

      input.addEventListener('change', function () {
        handleOptionChange(question, input, withInput);
      });

      var text = document.createElement('span');
      text.className = 'option-text';
      text.textContent = label;

      item.appendChild(input);
      item.appendChild(text);

      if (withInput) {
        var inline = document.createElement('input');
        inline.type = 'text';
        inline.className = 'other-input';
        inline.name = question.id + '_other';
        inline.id = question.id + '_other';
        inline.placeholder = '请填写';
        inline.hidden = !input.checked;
        inline.value = splitOther(answer);
        inline.addEventListener('click', function (event) {
          event.stopPropagation();
        });
        inline.addEventListener('input', function () {
          applyOther(question, input, withInput, inline.value);
        });
        item.appendChild(inline);
        otherInput = inline;
      }

      list.appendChild(item);
    });

    wrap.appendChild(list);

    if (question.max) {
      var note = document.createElement('p');
      note.className = 'q-note';
      note.textContent = '最多选 ' + question.max + ' 项';
      wrap.appendChild(note);
    }

    return wrap;
  }

  function handleOptionChange(question, input, withInput) {
    if (question.type === 'multi') {
      var values = Array.isArray(state.answers[question.id])
        ? state.answers[question.id].slice()
        : [];

      if (input.checked && withInput) {
        var typed = input.parentElement.querySelector('.other-input');
        values = values.filter(function (value) {
          return value !== input.value && value.indexOf(input.value + '：') !== 0;
        });
        values.push(input.value + '：' + ((typed && typed.value.trim()) || ''));
      } else if (input.checked) {
        values.push(input.value);
      } else {
        values = values.filter(function (value) {
          return value !== input.value && value.indexOf(input.value + '：') !== 0;
        });
      }

      if (question.max && values.length > question.max) {
        input.checked = false;
        showError('「' + question.title + '」最多选 ' + question.max + ' 项。');
        return;
      }
      setAnswer(question.id, values);
      syncOtherInput(question, input, withInput);
      return;
    }

    if (input.checked) {
      var current = withInput ? input.value + '：' : input.value;
      setAnswer(question.id, current);
    }
    syncOtherInput(question, input, withInput);
  }

  function syncOtherInput(question, input, withInput) {
    if (!withInput) return;
    var wrap = input.closest('.question');
    if (!wrap) return;
    var otherInput = wrap.querySelector('.other-input');
    if (!otherInput) return;
    otherInput.hidden = !input.checked;
    if (input.checked) {
      otherInput.focus();
    }
  }

  function applyOther(question, input, withInput, text) {
    if (!withInput || !input.checked) return;
    if (question.type === 'multi') {
      var values = Array.isArray(state.answers[question.id])
        ? state.answers[question.id].slice()
        : [];
      values = values.filter(function (value) {
        return value !== input.value && value.indexOf(input.value + '：') !== 0;
      });
      values.push(input.value + '：' + text.trim());
      setAnswer(question.id, values);
    } else {
      setAnswer(question.id, input.value + '：' + text.trim());
    }
  }

  /* ---------- 进度与校验 ---------- */

  function refreshProgress() {
    var percent = CORE.progressPercent(SECTIONS, state.answers);
    el.progressText.textContent = percent + '%';
    el.progressFill.style.width = percent + '%';
    el.progressBar.setAttribute('aria-valuenow', String(percent));
  }

  function showError(message) {
    el.errorBox.textContent = message;
    el.errorBox.hidden = false;
  }

  function clearError() {
    el.errorBox.hidden = true;
  }

  function markInvalid(section, result) {
    section.questions.forEach(function (question) {
      var node = el.questionList.querySelector('[data-id="' + question.id + '"]');
      if (!node) return;
      node.classList.toggle('invalid', result.missing.indexOf(question.id) !== -1);
    });
  }

  function nextPage() {
    clearError();
    var section = SECTIONS[state.current];
    var result = CORE.validate(section.questions, state.answers);
    if (!result.ok) {
      markInvalid(section, result);
      showError(result.missing.length
        ? '还有 ' + result.missing.length + ' 道必答题没有完成，已用红框标出。'
        : '多选题超过上限，请调整后再继续。');
      var first = el.questionList.querySelector('.question.invalid');
      if (first) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (state.current < SECTIONS.length - 1) {
      state.current += 1;
      saveDraft();
      renderSection();
    }
  }

  function prevPage() {
    if (state.current > 0) {
      state.current -= 1;
      saveDraft();
      renderSection();
    }
  }

  function submit() {
    clearError();
    var all = [];
    SECTIONS.forEach(function (section) {
      section.questions.forEach(function (question) {
        all.push(question);
      });
    });
    var result = CORE.validate(all, state.answers);
    if (!result.ok) {
      var firstId = result.missing[0] || result.overflow[0];
      var sectionIndex = 0;
      SECTIONS.forEach(function (section, index) {
        section.questions.forEach(function (question) {
          if (question.id === firstId) sectionIndex = index;
        });
      });
      state.current = sectionIndex;
      renderSection();
      var pageResult = CORE.validate(SECTIONS[sectionIndex].questions, state.answers);
      markInvalid(SECTIONS[sectionIndex], pageResult);
      showError('还有 ' + result.missing.length + ' 道必答题没有完成，已跳到对应部分。');
      return;
    }

    state.submitted = true;
    saveDraft();

    var stat = CORE.countAnswered(SECTIONS, state.answers);
    var minutes = Math.max(1, Math.round((Date.now() - state.startedAt) / 60000));
    el.resultSummary.textContent =
      '共完成 ' + stat.answered + ' / ' + stat.total + ' 题，用时约 ' + minutes + ' 分钟。请选择导出格式。';
    el.survey.hidden = true;
    el.result.hidden = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------- 导出 ---------- */

  function timestamp() {
    var now = new Date();
    var pad = function (n) { return String(n).padStart(2, '0'); };
    return now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) +
      '-' + pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds());
  }

  function download(filename, content, mime) {
    var blob = new Blob([content], { type: mime + ';charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function downloadLongCsv() {
    download('论文排版问卷_逐题_' + timestamp() + '.csv',
      CORE.CSV_BOM + CORE.answersToCSV(SECTIONS, state.answers), 'text/csv');
  }

  function downloadWideCsv() {
    download('论文排版问卷_一行一份_' + timestamp() + '.csv',
      CORE.CSV_BOM + CORE.answersToWideCSV(SECTIONS, state.answers), 'text/csv');
  }

  function downloadJson() {
    download('论文排版问卷_' + timestamp() + '.json',
      CORE.toJSON(SECTIONS, state.answers), 'application/json');
  }

  /* ---------- 生命周期 ---------- */

  function start() {
    el.intro.hidden = true;
    el.result.hidden = true;
    el.survey.hidden = false;
    renderSection();
  }

  function restart() {
    clearDraft();
    draft = null;
    state = { current: 0, answers: {}, startedAt: Date.now(), submitted: false };
    el.result.hidden = true;
    el.survey.hidden = true;
    el.intro.hidden = false;
    el.draftHint.hidden = true;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function init() {
    if (el.versionLabel) {
      el.versionLabel.textContent = 'v' + (META.version || '1.0.0');
    }
    var draftData = readDraft();
    draft = draftData;
    if (draft && draft.answers && Object.keys(draft.answers).length) {
      el.draftHint.hidden = false;
      el.draftHint.innerHTML = '检测到上次未完成的进度（已答 ' +
        CORE.countAnswered(SECTIONS, draft.answers).answered + ' 题），点击“开始填写”可继续。';
    }

    el.startBtn.addEventListener('click', function () {
      if (draft && draft.answers) {
        state.answers = draft.answers;
        state.current = Math.min(draft.current || 0, SECTIONS.length - 1);
        state.startedAt = draft.startedAt || Date.now();
      }
      start();
    });

    el.resetBtn.addEventListener('click', function () {
      if (!window.confirm('确定清空上次填写的进度吗？此操作不可恢复。')) return;
      clearDraft();
      draft = null;
      state.answers = {};
      state.current = 0;
      el.draftHint.hidden = true;
    });

    el.prevBtn.addEventListener('click', prevPage);
    el.nextBtn.addEventListener('click', nextPage);
    el.submitBtn.addEventListener('click', submit);
    el.downloadCsvBtn.addEventListener('click', downloadLongCsv);
    el.downloadWideBtn.addEventListener('click', downloadWideCsv);
    el.downloadJsonBtn.addEventListener('click', downloadJson);
    el.restartBtn.addEventListener('click', restart);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
