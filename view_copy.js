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

    // TXT 파일 이름: 글 제목에서 사용할 수 없는 문자를 '_'로 바꾸고 80자로 자름
    function getTxtName() {
      return data.title.replace(/[\\\/:*?"<>|\u0000-\u001f]/g, '_').trim().slice(0, 80) || 'document_' + data.srl;
    }

    // TXT 파일 내용: BOM + CRLF (윈도우 메모장에서 한글과 줄바꿈이 깨지지 않도록 처리)
    function getTxtText() {
      return '\ufeff' + getText().replace(/\r?\n/g, '\r\n');
    }

    // TXT 저장과 파일 공유에서 함께 쓰는 다운로드
    function downloadTxt() {
      var blob = new Blob([getTxtText()], { type: 'text/plain;charset=utf-8' });
      var link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = getTxtName() + '.txt';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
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

    addButton('TXT 저장', downloadTxt);

    // 공유 — 설정에서 켠 경우만
    // '공유' 버튼을 누르면 '주소 공유' / '파일 공유' 메뉴를 연다
    if (data.share !== false) {
      // 주소 공유: navigator.share가 있으면(모바일 크롬 등) 시스템 공유 시트를 열고,
      // 없으면 글 주소를 클립보드로 복사
      function shareUrl() {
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
      }

      // 파일 공유: TXT 파일을 만들어 시스템 공유 시트로 보내고,
      // 파일 공유를 지원하지 않는 브라우저에서는 TXT 저장과 같은 다운로드로 대체
      function shareFile() {
        var file = null;
        try {
          file = new File([getTxtText()], getTxtName() + '.txt', { type: 'text/plain' });
        } catch (e) {
          file = null;
        }
        var canShareFile = false;
        if (file && typeof navigator.share === 'function' && typeof navigator.canShare === 'function') {
          try { canShareFile = navigator.canShare({ files: [file] }); } catch (e) { canShareFile = false; }
        }
        if (canShareFile) {
          navigator.share({ files: [file], title: data.title, text: data.title }).then(
            function () { notify('파일을 공유했습니다.'); },
            function (err) {
              // 사용자가 공유 시트를 닫은 경우는 안내하지 않음
              if (err && err.name === 'AbortError') return;
              downloadTxt();
              notify('파일로 저장했습니다.');
            }
          );
        } else {
          downloadTxt();
          notify('파일로 저장했습니다.');
        }
      }

      var menu = document.createElement('div');
      menu.className = 'view_copy_share_menu';
      menu.hidden = true;

      function addMenuItem(label, handler) {
        var item = document.createElement('button');
        item.type = 'button';
        item.textContent = label;
        item.addEventListener('click', function () {
          closeMenu();
          handler();
        });
        menu.appendChild(item);
        return item;
      }

      addMenuItem('주소 공유', shareUrl);
      addMenuItem('파일 공유', shareFile);

      var wrap = document.createElement('span');
      wrap.className = 'view_copy_share_wrap';

      var shareBtn = document.createElement('button');
      shareBtn.type = 'button';
      shareBtn.textContent = '공유';
      shareBtn.setAttribute('aria-haspopup', 'true');
      shareBtn.setAttribute('aria-expanded', 'false');
      shareBtn.addEventListener('click', function () {
        if (menu.hidden) openMenu(); else closeMenu();
      });

      wrap.appendChild(shareBtn);
      wrap.appendChild(menu);
      box.appendChild(wrap);

      function openMenu() {
        menu.hidden = false;
        shareBtn.setAttribute('aria-expanded', 'true');
        var first = menu.firstChild;
        if (first) first.focus();
      }

      function closeMenu() {
        if (menu.hidden) return;
        menu.hidden = true;
        shareBtn.setAttribute('aria-expanded', 'false');
      }

      // 바깥 클릭으로 닫기
      document.addEventListener('click', function (e) {
        if (!menu.hidden && !wrap.contains(e.target)) closeMenu();
      });

      // Esc로 닫기 (포커스는 '공유' 버튼으로 되돌림)
      document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape' || menu.hidden) return;
        closeMenu();
        shareBtn.focus();
      });

      // Tab 등으로 포커스가 메뉴 밖으로 나가면 닫기
      wrap.addEventListener('focusout', function (e) {
        if (e.relatedTarget && !wrap.contains(e.relatedTarget)) closeMenu();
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
