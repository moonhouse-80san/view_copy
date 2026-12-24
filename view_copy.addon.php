<?php
if (!defined('__XE__') && !defined('RX_VERSION')) exit();

/**
 * @file view_copy.addon.php
 * @brief 게시글 상단에 '게시글 복사', 'TXT 저장', '공유' 버튼을 추가합니다. (게시판 모듈 전용)
 */

if ($called_position !== 'after_module_proc' || Context::getResponseMethod() !== 'HTML') {
  return;
}

// 게시판 모듈에서만 동작 (mid URL 대응: current_module_info 우선)
$module_info = Context::get('current_module_info') ?: Context::get('module_info');
$module = is_object($module_info) ? ($module_info->module ?? '') : '';
if ($module === '') {
  $module = (string)Context::get('module');
}
if ($module !== 'board') {
  return;
}

// 사용 대상 설정
$use_target = $addon_info->use_target ?? 'all';
if ($use_target === 'member' && !Context::get('is_logged')) {
  return;
}
if ($use_target === 'admin') {
  $logged_info = Context::get('logged_info');
  if (!is_object($logged_info) || ($logged_info->is_admin ?? '') !== 'Y') {
    return;
  }
}

// 글보기 화면이며 열람 권한이 있는 경우에만 동작 (비밀글 정보 노출 방지)
$oDocument = Context::get('oDocument');
if (!is_object($oDocument) || !$oDocument->isExists() || !$oDocument->isAccessible()) {
  return;
}

// JS에서 textContent로만 사용하므로 HTML 엔티티를 풀어서 전달
$decode = function ($value) {
  return html_entity_decode((string)$value, ENT_QUOTES | ENT_HTML5, 'UTF-8');
};

$data = [
  'srl' => (int)$oDocument->document_srl,
  'title' => $decode($oDocument->getTitleText()),
  'author' => $decode($oDocument->getNickName()),
  'date' => $oDocument->getRegdate('Y-m-d H:i'),
  'url' => $decode($oDocument->getPermanentUrl()),
  'info' => ($addon_info->include_info ?? 'Y') !== 'N',
  'charCount' => ($addon_info->show_char_count ?? 'Y') !== 'N',
  'share' => ($addon_info->show_share ?? 'Y') !== 'N',
  'align' => ($addon_info->btn_align ?? '') === 'left' ? 'left' : 'right',
];

Context::loadFile('./addons/view_copy/view_copy.css');
Context::loadFile(['./addons/view_copy/view_copy.js', 'body', '', null]);
Context::addHtmlFooter('<script>window.viewCopyData = ' . json_encode($data, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_INVALID_UTF8_SUBSTITUTE) . ';</script>');
