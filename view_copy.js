(function () {
  'use strict';

  function init() {
    var data = window.viewCopyData;
    if (!data) return;

    // 라이믹스 본문 래퍼: class="document_{글번호}_{회원번호} rhymix_content xe_content"
    var content = document.querySelector(
      '.rhymix_content[class*="document_' + data.srl + '_"],' +
      '.xe_content[class*="document_' + data.srl + '_"],' +
      '[class*="document_' + data.srl + '_"].rhymix_content,' +
      '[class*="document_' + data.srl + '_"].xe_content,' +
      '[class*="document_' + data.srl + '_"]'
    );
    if (!content) return;
    // 댓글 등 다른 document_ 요소 제외: 본문에 가까운 큰 블록 우선
    if (!content.classList.contains('rhymix_content') && !content.classList.contains('xe_content')) {
      var better = content.querySelector('.rhymix_content, .xe_content') || content;
      content = better;
    }

    var box = document.createElement('div');
    box.className = 'view_copy view_copy_' + data.align;

    var msg = document.createElement('span');
    msg.className = 'view_copy_msg';
    msg.setAttribute('aria-live', 'polite');
    box.appendChild(msg);

    var timer;
    function notify(text) {
      msg.textContent = text;
      clearTimeout(timer);
      timer = setTimeout(function () { msg.textContent = ''; }, 2000);
    }

    function addButton(label, handler) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      btn.addEventListener('click', handler);
      box.appendChild(btn);
      return btn;
    }

    // 본문에서 텍스트만 추출
    function getBodyText() {
      var clone = content.cloneNode(true);
      var removes = clone.querySelectorAll('script, style, noscript, iframe, video, audio, object, embed, img, .document_popup_menu, .view_copy');
      Array.prototype.forEach.call(removes, function (el) { el.parentNode.removeChild(el); });

      // innerText는 화면에 그려진 요소라야 줄바꿈이 유지됨
      clone.style.cssText = 'position:absolute;left:-99999px;top:0;width:' + content.offsetWidth + 'px';
      document.body.appendChild(clone);
      var body = clone.innerText.replace(/\u00a0/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
      document.body.removeChild(clone);
      return body;
    }

    function getCharCountLabel() {
      return getBodyText().replace(/\s/g, '').length.toLocaleString() + '자';
    }

    function getText() {
      var body = getBodyText();
      if (!data.info) return body;

      return [
        '제목: ' + data.title,
        '작성자: ' + data.author,
        '작성일: ' + data.date,
        '주소: ' + data.url,
        '----------------------------------------',
        '',
        body
      ].join('\n');
    }

    // http 환경 및 구형 브라우저용 복사 (안내 문구를 지정하지 않으면 본문 복사 안내)
    function legacyCopy(text, okText, failText) {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.cssText = 'position:fixed;left:-99999px;top:0';
      document.body.appendChild(area);
      area.select();
      area.setSelectionRange(0, text.length);
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(area);
      notify(ok ? (okText || '복사했습니다. (' + getCharCountLabel() + ')') : (failText || '복사에 실패했습니다.'));
    }

    // 텍스트를 클립보드로 복사하고 결과 안내 (Clipboard API, 실패하면 legacyCopy)
    function copyText(text, okText, failText) {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(
          function () { notify(okText); },
          function () { legacyCopy(text, okText, failText); }
        );
      } else {
        legacyCopy(text, okText, failText);
      }
    }

    addButton('게시글 복사', function () {
      copyText(getText(), '복사했습니다. (' + getCharCountLabel() + ')', '복사에 실패했습니다.');
    });

    // 본문 글자수(공백 제외) 표시 — 설정에서 켠 경우만
    if (data.charCount) {
      var countEl = document.createElement('span');
      countEl.className = 'view_copy_count';
      countEl.textContent = getCharCountLabel();
      box.appendChild(countEl);
    }

    addButton('TXT 저장', function () {
      var name = data.title.replace(/[\\\/:*?"<>|\u0000-\u001f]/g, '_').trim().slice(0, 80) || 'document_' + data.srl;
      // BOM + CRLF: 윈도우 메모장에서 한글과 줄바꿈이 깨지지 않도록 처리
      var blob = new Blob(['\ufeff' + getText().replace(/\r?\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' });
      var link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = name + '.txt';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
    });

    // 공유 — 설정에서 켠 경우만
    // navigator.share가 있으면(모바일 크롬 등) 시스템 공유 시트를 열고, 없으면 글 주소를 클립보드로 복사
    if (data.share !== false) {
      addButton('공유', function () {
        function copyUrl() {
          copyText(data.url, '주소를 복사했습니다.', '주소 복사에 실패했습니다.');
        }
        if (typeof navigator.share === 'function') {
          navigator.share({ title: data.title, url: data.url }).then(
            function () { notify('공유했습니다.'); },
            function (err) {
              // 사용자가 공유 시트를 닫은 경우는 안내하지 않음
              if (err && err.name === 'AbortError') return;
              copyUrl();
            }
          );
        } else {
          copyUrl();
        }
      });
    }

    content.parentNode.insertBefore(box, content);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
