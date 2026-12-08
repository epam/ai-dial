// A small YAML writer for Docker Compose files.
//
// It writes maps, lists, strings, numbers, booleans and nulls, and keeps the layout people
// expect in a Compose file: short lists of plain values stay on one line, multi-line strings
// become `|` blocks, and strings are quoted only when YAML needs it.
//
// Comments: a map key that starts with "#" is written as a comment line before the next key.
// Its value is the comment text, which may hold several lines. An empty text writes a blank line.
(function (root) {
  'use strict';

  const INDENT = '  ';
  // Lists of plain values go on one line up to this length, as Compose files usually write
  // commands and health checks. Lists under BLOCK_KEYS always take one line per item.
  const FLOW_LIMIT = 220;
  const BLOCK_KEYS = ['volumes'];

  // Words that YAML 1.1 parsers read as booleans or null, and number-like strings.
  const RESERVED = /^(?:~|null|Null|NULL|true|True|TRUE|false|False|FALSE|yes|Yes|YES|no|No|NO|on|On|ON|off|Off|OFF|y|Y|n|N)$/;
  const NUMBER_LIKE = /^[-+]?(?:\d[\d_]*(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$|^0x[0-9a-fA-F]+$|^0o[0-7]+$|^[-+]?\.(?:inf|Inf|INF)$|^\.(?:nan|NaN|NAN)$|^\d+:\d+(?::\d+)*$/;

  function isPlain(text, inFlow) {
    if (text === '' || text.trim() !== text) return false;
    if (RESERVED.test(text) || NUMBER_LIKE.test(text)) return false;
    if (/[\n\r\t\u0000-\u001f\u007f]/.test(text)) return false;
    // "-" starts a list item only before a space, so flags such as "--save" stay plain.
    if (/^[-?:,\[\]{}#&*!|>'"%@`]/.test(text) && !/^-[^\s]/.test(text)) return false;
    if (/^---/.test(text)) return false;
    if (/:\s|:$|\s#/.test(text)) return false;
    // In a one-line list, quote anything with spaces, colons or brackets, so items stay easy to
    // tell apart.
    if (inFlow && /[\s:,\[\]{}]/.test(text)) return false;
    return true;
  }

  function quote(text) {
    // Double quotes read best; fall back to single quotes when the text holds `"` or `\`.
    if (!/["\\\n\r\t\u0000-\u001f\u007f]/.test(text)) return '"' + text + '"';
    if (!/['\n\r\t\u0000-\u001f\u007f]/.test(text)) return "'" + text + "'";
    return JSON.stringify(text);
  }

  function scalar(value, inFlow) {
    if (value === null || value === undefined) return '';
    if (typeof value === 'boolean' || typeof value === 'number') return String(value);
    const text = String(value);
    return isPlain(text, inFlow) ? text : quote(text);
  }

  function key(name) {
    return /^[A-Za-z0-9_][A-Za-z0-9_.\-\/]*$/.test(name) && !RESERVED.test(name) && !NUMBER_LIKE.test(name)
      ? name
      : quote(name);
  }

  function isScalar(value) {
    return value === null || value === undefined || typeof value !== 'object';
  }

  function isComment(name) {
    return name.charAt(0) === '#';
  }

  function block(text, prefix) {
    const indicator = text.endsWith('\n') ? '|' : '|-';
    const body = text.replace(/\n$/, '').split('\n')
      .map((line) => (line === '' ? '' : prefix + INDENT + line)).join('\n');
    return indicator + '\n' + body;
  }

  function writeComment(text, prefix, out) {
    if (text === '') {
      out.push('');
      return;
    }
    String(text).split('\n').forEach((line) => out.push(prefix + (line ? '# ' + line : '#')));
  }

  function writeValue(value, prefix, out, head) {
    // `head` is what goes before the value on its first line: "key:" or "-".
    if (typeof value === 'string' && value.includes('\n')) {
      out.push(head + ' ' + block(value, prefix));
      return;
    }
    if (isScalar(value)) {
      const text = scalar(value, false);
      out.push(text === '' ? head : head + ' ' + text);
      return;
    }
    if (Array.isArray(value)) {
      if (value.length === 0) {
        out.push(head + ' []');
        return;
      }
      const blockKey = BLOCK_KEYS.some((name) => head === name + ':');
      if (!blockKey && value.every((item) => isScalar(item) && !(typeof item === 'string' && item.includes('\n')))) {
        const flow = '[' + value.map((item) => scalar(item, true)).join(', ') + ']';
        if ((prefix + head).length + flow.length + 1 <= FLOW_LIMIT) {
          out.push(head + ' ' + flow);
          return;
        }
      }
      out.push(head);
      writeList(value, prefix + INDENT, out);
      return;
    }
    const names = Object.keys(value).filter((name) => !isComment(name));
    if (names.length === 0) {
      out.push(head + ' {}');
      return;
    }
    out.push(head);
    writeMap(value, prefix + INDENT, out);
  }

  function writeList(list, prefix, out) {
    list.forEach((item) => {
      if (!isScalar(item) && !Array.isArray(item) && Object.keys(item).length > 0) {
        // A map inside a list: the first key goes on the "- " line.
        const lines = [];
        writeMap(item, prefix + INDENT, lines);
        out.push(prefix + '- ' + lines[0].slice(prefix.length + INDENT.length));
        lines.slice(1).forEach((line) => out.push(line));
        return;
      }
      const lines = [];
      writeValue(item, prefix, lines, '-');
      out.push(prefix + lines[0]);
      lines.slice(1).forEach((line) => out.push(line));
    });
  }

  function writeMap(map, prefix, out) {
    Object.keys(map).forEach((name) => {
      const value = map[name];
      if (isComment(name)) {
        writeComment(value, prefix, out);
        return;
      }
      if (value === undefined) return;
      const lines = [];
      writeValue(value, prefix, lines, key(name) + ':');
      out.push(prefix + lines[0]);
      lines.slice(1).forEach((line) => out.push(line));
    });
  }

  function stringify(document) {
    const out = [];
    writeMap(document, '', out);
    return out.join('\n').replace(/[ \t]+$/gm, '') + '\n';
  }

  const api = { stringify: stringify, scalar: scalar };
  root.DialWizard = root.DialWizard || {};
  root.DialWizard.yaml = api;
})(typeof window !== 'undefined' ? window : globalThis);
