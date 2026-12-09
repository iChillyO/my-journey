const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const EMOJI_REGEX = /\p{Extended_Pictographic}/u;

function readRel(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

const INDEX_HTML = readRel('index.html');

// ============================================================================
// Lightweight Fake DOM + HTML Parser + Fake History + Fake VisualViewport
// ============================================================================

const VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr'
]);

function decodeEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function kebabToCamel(str) {
  return String(str).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
}

function camelToKebab(str) {
  return String(str).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
}

function parseStyleString(raw) {
  const map = {};
  if (!raw) return map;
  raw.split(';').forEach((decl) => {
    const idx = decl.indexOf(':');
    if (idx === -1) return;
    const prop = decl.slice(0, idx).trim().toLowerCase();
    const val = decl.slice(idx + 1).trim();
    if (prop) map[prop] = val;
  });
  return map;
}

function createStyleObj(initialStyleAttr) {
  const props = parseStyleString(initialStyleAttr || '');
  const styleObj = {
    setProperty(name, value) {
      props[String(name).toLowerCase()] = value == null ? '' : String(value);
    },
    removeProperty(name) {
      delete props[String(name).toLowerCase()];
    },
    getPropertyValue(name) {
      return props[String(name).toLowerCase()] || '';
    }
  };
  return new Proxy(styleObj, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (typeof prop !== 'string') return undefined;
      return props[camelToKebab(prop)] || '';
    },
    set(target, prop, value) {
      if (typeof prop === 'string') {
        if (prop === 'cssText') {
          Object.keys(props).forEach((k) => delete props[k]);
          Object.assign(props, parseStyleString(String(value || '')));
        } else {
          props[camelToKebab(prop)] = value == null ? '' : String(value);
        }
      }
      return true;
    }
  });
}

function splitCommaSelectors(sel) {
  const parts = [];
  let cur = '';
  let bracket = 0;
  let paren = 0;
  let quote = null;
  for (let i = 0; i < sel.length; i++) {
    const ch = sel[i];
    if (quote) {
      cur += ch;
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === '[') bracket++;
    else if (ch === ']') bracket--;
    else if (ch === '(') paren++;
    else if (ch === ')') paren--;
    else if (ch === ',' && bracket === 0 && paren === 0) {
      if (cur.trim()) parts.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function tokenizeCompound(compound) {
  const tokens = [];
  let i = 0;
  while (i < compound.length) {
    const ch = compound[i];
    if (ch === '#') {
      let j = i + 1;
      while (j < compound.length && /[a-zA-Z0-9_-]/.test(compound[j])) j++;
      tokens.push({ type: 'id', value: compound.slice(i + 1, j) });
      i = j;
    } else if (ch === '.') {
      let j = i + 1;
      while (j < compound.length && /[a-zA-Z0-9_-]/.test(compound[j])) j++;
      tokens.push({ type: 'class', value: compound.slice(i + 1, j) });
      i = j;
    } else if (ch === '[') {
      let j = i + 1;
      let q = null;
      while (j < compound.length) {
        const c = compound[j];
        if (q) {
          if (c === q) q = null;
        } else if (c === '"' || c === "'") {
          q = c;
        } else if (c === ']') {
          break;
        }
        j++;
      }
      const inside = compound.slice(i + 1, j).trim();
      const eqIdx = inside.indexOf('=');
      if (eqIdx === -1) {
        tokens.push({ type: 'attr', name: inside.toLowerCase(), hasValue: false });
      } else {
        const attrName = inside.slice(0, eqIdx).trim().toLowerCase();
        let attrVal = inside.slice(eqIdx + 1).trim();
        if ((attrVal.startsWith('"') && attrVal.endsWith('"')) || (attrVal.startsWith("'") && attrVal.endsWith("'"))) {
          attrVal = attrVal.slice(1, -1);
        }
        tokens.push({ type: 'attr', name: attrName, hasValue: true, value: attrVal });
      }
      i = j + 1;
    } else if (ch === ':') {
      if (compound.startsWith(':not(', i)) {
        let depth = 1;
        let j = i + 5;
        while (j < compound.length && depth > 0) {
          if (compound[j] === '(') depth++;
          else if (compound[j] === ')') depth--;
          j++;
        }
        tokens.push({ type: 'not', inner: compound.slice(i + 5, j - 1).trim() });
        i = j;
      } else {
        let j = i + 1;
        while (j < compound.length && /[a-zA-Z0-9_-]/.test(compound[j])) j++;
        tokens.push({ type: 'pseudo', value: compound.slice(i + 1, j) });
        i = j;
      }
    } else if (ch === '*') {
      tokens.push({ type: 'tag', value: '*' });
      i++;
    } else {
      let j = i;
      while (j < compound.length && /[a-zA-Z0-9_-]/.test(compound[j])) j++;
      if (j > i) {
        tokens.push({ type: 'tag', value: compound.slice(i, j).toLowerCase() });
        i = j;
      } else {
        i++;
      }
    }
  }
  return tokens;
}

function matchesCompound(el, compound) {
  if (!el || el.nodeType !== 1) return false;
  const tokens = tokenizeCompound(compound);
  for (const tok of tokens) {
    if (tok.type === 'tag') {
      if (tok.value !== '*' && el.tagName.toLowerCase() !== tok.value) return false;
    } else if (tok.type === 'id') {
      if (el.id !== tok.value) return false;
    } else if (tok.type === 'class') {
      if (!el.classList.contains(tok.value)) return false;
    } else if (tok.type === 'attr') {
      const hasAttr = el.hasAttribute(tok.name);
      if (!tok.hasValue) {
        if (!hasAttr) return false;
      } else {
        if (!hasAttr || String(el.getAttribute(tok.name)) !== tok.value) return false;
      }
    } else if (tok.type === 'not') {
      if (matchesSimpleOrComplex(el, tok.inner)) return false;
    } else if (tok.type === 'pseudo') {
      if (tok.value === 'checked' && !el.checked) return false;
      if (tok.value === 'disabled' && !el.disabled) return false;
    }
  }
  return true;
}

function splitCombinators(branch) {
  const parts = [];
  let cur = '';
  let bracket = 0;
  let paren = 0;
  let quote = null;
  let pendingOp = null;

  const flush = (opAfter) => {
    if (cur.trim()) {
      parts.push({ op: pendingOp, compound: cur.trim() });
      cur = '';
    }
    pendingOp = opAfter;
  };

  for (let i = 0; i < branch.length; i++) {
    const ch = branch[i];
    if (quote) {
      cur += ch;
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === '[') bracket++;
    else if (ch === ']') bracket--;
    else if (ch === '(') paren++;
    else if (ch === ')') paren--;
    else if (bracket === 0 && paren === 0) {
      if (ch === '>') {
        flush('>');
        continue;
      }
      if (/\s/.test(ch)) {
        if (cur.trim()) {
          let k = i + 1;
          while (k < branch.length && /\s/.test(branch[k])) k++;
          if (branch[k] === '>') {
            flush('>');
            i = k;
          } else {
            flush(' ');
            i = k - 1;
          }
        }
        continue;
      }
    }
    cur += ch;
  }
  if (cur.trim()) parts.push({ op: pendingOp, compound: cur.trim() });
  return parts;
}

function matchesSimpleOrComplex(el, selector) {
  const branches = splitCommaSelectors(selector);
  for (const branch of branches) {
    const chain = splitCombinators(branch);
    if (chain.length === 0) continue;
    const checkChain = (node, idx) => {
      if (!node || !matchesCompound(node, chain[idx].compound)) return false;
      if (idx === 0) return true;
      const op = chain[idx].op;
      if (op === '>') {
        return checkChain(node.parentElement, idx - 1);
      }
      let p = node.parentElement;
      while (p) {
        if (checkChain(p, idx - 1)) return true;
        p = p.parentElement;
      }
      return false;
    };
    if (checkChain(el, chain.length - 1)) return true;
  }
  return false;
}

function createFakeDOM(htmlSource) {
  let activeElement = null;
  const docListeners = [];

  class FakeTextNode {
    constructor(text) {
      this.nodeType = 3;
      this.textContent = text;
      this.parentNode = null;
    }
  }

  class FakeElement {
    constructor(tagName) {
      this.nodeType = 1;
      this.tagName = String(tagName).toUpperCase();
      this._attrs = new Map();
      this._classes = new Set();
      this._listeners = [];
      this.childNodes = [];
      this.parentNode = null;
      this._style = createStyleObj('');
      this._value = undefined;
      this._checked = false;
      this._disabled = false;

      this.classList = {
        add: (...names) => {
          names.forEach((n) => {
            if (n) this._classes.add(n);
          });
          this._syncClassAttr();
        },
        remove: (...names) => {
          names.forEach((n) => this._classes.delete(n));
          this._syncClassAttr();
        },
        contains: (name) => this._classes.has(name),
        toggle: (name, force) => {
          const shouldAdd = force !== undefined ? Boolean(force) : !this._classes.has(name);
          if (shouldAdd) this._classes.add(name);
          else this._classes.delete(name);
          this._syncClassAttr();
          return shouldAdd;
        }
      };

      this.dataset = new Proxy({}, {
        get: (_t, prop) => {
          if (typeof prop !== 'string') return undefined;
          const attr = 'data-' + camelToKebab(prop);
          return this._attrs.has(attr) ? this._attrs.get(attr) : undefined;
        },
        set: (_t, prop, val) => {
          if (typeof prop === 'string') {
            const attr = 'data-' + camelToKebab(prop);
            this._attrs.set(attr, String(val));
          }
          return true;
        },
        deleteProperty: (_t, prop) => {
          if (typeof prop === 'string') {
            this._attrs.delete('data-' + camelToKebab(prop));
          }
          return true;
        }
      });
    }

    _syncClassAttr() {
      const val = Array.from(this._classes).join(' ');
      if (val) this._attrs.set('class', val);
      else this._attrs.delete('class');
    }

    get id() {
      return this._attrs.get('id') || '';
    }
    set id(val) {
      if (val) this._attrs.set('id', String(val));
      else this._attrs.delete('id');
    }

    get className() {
      return Array.from(this._classes).join(' ');
    }
    set className(val) {
      this._classes = new Set(String(val || '').split(/\s+/).filter(Boolean));
      this._syncClassAttr();
    }

    get style() {
      return this._style;
    }

    get parentElement() {
      return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null;
    }

    get children() {
      return this.childNodes.filter((n) => n.nodeType === 1);
    }

    get nextElementSibling() {
      if (!this.parentNode) return null;
      const sibs = this.parentNode.children;
      const idx = sibs.indexOf(this);
      return idx >= 0 && idx + 1 < sibs.length ? sibs[idx + 1] : null;
    }

    get previousElementSibling() {
      if (!this.parentNode) return null;
      const sibs = this.parentNode.children;
      const idx = sibs.indexOf(this);
      return idx > 0 ? sibs[idx - 1] : null;
    }

    get type() {
      return this._attrs.get('type') || '';
    }
    set type(val) {
      this._attrs.set('type', String(val));
    }

    get value() {
      if (this._value !== undefined) return this._value;
      return this._attrs.get('value') || '';
    }
    set value(val) {
      this._value = val == null ? '' : String(val);
    }

    get checked() {
      return this._checked;
    }
    set checked(val) {
      this._checked = Boolean(val);
      if (this._checked) this._attrs.set('checked', '');
      else this._attrs.delete('checked');
    }

    get disabled() {
      return this._disabled || this._attrs.has('disabled');
    }
    set disabled(val) {
      this._disabled = Boolean(val);
      if (this._disabled) this._attrs.set('disabled', '');
      else this._attrs.delete('disabled');
    }

    get tabIndex() {
      if (this._attrs.has('tabindex')) {
        const n = parseInt(this._attrs.get('tabindex'), 10);
        return Number.isNaN(n) ? -1 : n;
      }
      if (['A', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA'].includes(this.tagName)) return 0;
      return -1;
    }
    set tabIndex(val) {
      this._attrs.set('tabindex', String(val));
    }

    get hidden() {
      return this._attrs.has('hidden');
    }
    set hidden(val) {
      if (val) this._attrs.set('hidden', '');
      else this._attrs.delete('hidden');
    }

    get offsetWidth() {
      return 100;
    }

    get isContentEditable() {
      return this._attrs.get('contenteditable') === 'true';
    }

    getAttribute(name) {
      const key = String(name).toLowerCase();
      return this._attrs.has(key) ? this._attrs.get(key) : null;
    }

    hasAttribute(name) {
      return this._attrs.has(String(name).toLowerCase());
    }

    setAttribute(name, value) {
      const key = String(name).toLowerCase();
      const valStr = value === undefined ? '' : String(value);
      this._attrs.set(key, valStr);
      if (key === 'class') {
        this._classes = new Set(valStr.split(/\s+/).filter(Boolean));
      } else if (key === 'style') {
        this._style = createStyleObj(valStr);
      } else if (key === 'checked') {
        this._checked = true;
      } else if (key === 'disabled') {
        this._disabled = true;
      } else if (key === 'value' && this._value === undefined) {
        this._value = valStr;
      }
    }

    removeAttribute(name) {
      const key = String(name).toLowerCase();
      this._attrs.delete(key);
      if (key === 'class') this._classes.clear();
      else if (key === 'checked') this._checked = false;
      else if (key === 'disabled') this._disabled = false;
    }

    appendChild(child) {
      if (!child) return child;
      if (child.parentNode && typeof child.parentNode.removeChild === 'function') {
        child.parentNode.removeChild(child);
      }
      child.parentNode = this;
      this.childNodes.push(child);
      return child;
    }

    removeChild(child) {
      const idx = this.childNodes.indexOf(child);
      if (idx !== -1) {
        this.childNodes.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    }

    replaceChild(newChild, oldChild) {
      const idx = this.childNodes.indexOf(oldChild);
      if (idx === -1) return oldChild;
      if (newChild.parentNode && typeof newChild.parentNode.removeChild === 'function') {
        newChild.parentNode.removeChild(newChild);
      }
      newChild.parentNode = this;
      oldChild.parentNode = null;
      this.childNodes[idx] = newChild;
      return oldChild;
    }

    remove() {
      if (this.parentNode && typeof this.parentNode.removeChild === 'function') {
        this.parentNode.removeChild(this);
      }
    }

    contains(node) {
      let cur = node;
      while (cur) {
        if (cur === this) return true;
        cur = cur.parentNode;
      }
      return false;
    }

    get textContent() {
      return this.childNodes.map((n) => n.textContent || '').join('');
    }
    set textContent(val) {
      this.childNodes = [];
      if (val !== null && val !== undefined && val !== '') {
        const tn = new FakeTextNode(String(val));
        tn.parentNode = this;
        this.childNodes.push(tn);
      }
    }

    get innerText() {
      const collect = (node) => {
        if (node.nodeType === 3) return node.textContent;
        if (node.tagName === 'BR') return '\n';
        const inner = node.childNodes.map(collect).join('');
        if (['P', 'DIV', 'LI', 'H1', 'H2', 'H3', 'H4'].includes(node.tagName)) {
          return inner + '\n';
        }
        return inner;
      };
      return collect(this).trim();
    }
    set innerText(val) {
      this.textContent = val;
    }

    get innerHTML() {
      return this.childNodes.map((n) => {
        if (n.nodeType === 3) return n.textContent;
        const tag = n.tagName.toLowerCase();
        const attrs = Array.from(n._attrs.entries())
          .map(([k, v]) => (v === '' ? k : `${k}="${v}"`))
          .join(' ');
        const open = attrs ? `<${tag} ${attrs}>` : `<${tag}>`;
        if (VOID_TAGS.has(tag)) return open;
        return `${open}${n.innerHTML}</${tag}>`;
      }).join('');
    }
    set innerHTML(html) {
      this.childNodes = [];
      parseHTMLInto(String(html || ''), this);
    }

    querySelector(selector) {
      return this.querySelectorAll(selector)[0] || null;
    }

    querySelectorAll(selector) {
      const out = [];
      const walk = (node) => {
        for (const child of node.childNodes) {
          if (child.nodeType === 1) {
            if (matchesSimpleOrComplex(child, selector)) out.push(child);
            walk(child);
          }
        }
      };
      walk(this);
      return out;
    }

    closest(selector) {
      let cur = this;
      while (cur && cur.nodeType === 1) {
        if (matchesSimpleOrComplex(cur, selector)) return cur;
        cur = cur.parentElement;
      }
      return null;
    }

    addEventListener(type, fn, capture = false) {
      this._listeners.push({ type, fn, capture: Boolean(capture) });
    }

    removeEventListener(type, fn, capture = false) {
      const cap = Boolean(capture);
      this._listeners = this._listeners.filter(
        (l) => !(l.type === type && l.fn === fn && l.capture === cap)
      );
    }

    dispatchEvent(evt) {
      return dispatchDOMEvent(this, evt);
    }

    focus(opts) {
      this._lastFocusOpts = opts;
      activeElement = this;
      if (this.tagName === 'INPUT' || this.tagName === 'TEXTAREA' || this.isContentEditable) {
        dispatchDOMEvent(this, { type: 'focusin', bubbles: true });
      }
    }

    blur() {
      if (activeElement === this) {
        activeElement = doc.body;
        dispatchDOMEvent(this, { type: 'focusout', bubbles: true });
      }
    }

    click() {
      if (this.disabled) return;
      if (this.tagName === 'INPUT' && this.type.toLowerCase() === 'checkbox') {
        this.checked = !this.checked;
      }
      dispatchDOMEvent(this, { type: 'click', bubbles: true });
      if (this.tagName === 'INPUT' && this.type.toLowerCase() === 'checkbox') {
        dispatchDOMEvent(this, { type: 'change', bubbles: true });
      }
    }

    scrollIntoView(opts) {
      this._lastScrollIntoViewOpts = opts;
    }
  }

  function parseAttrs(attrString, el) {
    const attrRe = /([a-zA-Z0-9_:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let m;
    while ((m = attrRe.exec(attrString)) !== null) {
      const name = m[1].toLowerCase();
      const val = m[2] !== undefined ? m[2] : (m[3] !== undefined ? m[3] : (m[4] !== undefined ? m[4] : ''));
      el.setAttribute(name, decodeEntities(val));
    }
  }

  function parseHTMLInto(html, rootEl) {
    const stack = [rootEl];
    let i = 0;
    const len = html.length;
    while (i < len) {
      const lt = html.indexOf('<', i);
      if (lt === -1) {
        const text = decodeEntities(html.slice(i));
        if (text) stack[stack.length - 1].appendChild(new FakeTextNode(text));
        break;
      }
      if (lt > i) {
        const text = decodeEntities(html.slice(i, lt));
        if (text) stack[stack.length - 1].appendChild(new FakeTextNode(text));
      }
      if (html.startsWith('<!--', lt)) {
        const endComment = html.indexOf('-->', lt + 4);
        i = endComment === -1 ? len : endComment + 3;
        continue;
      }
      if (html.startsWith('<!', lt)) {
        const endDecl = html.indexOf('>', lt + 2);
        i = endDecl === -1 ? len : endDecl + 1;
        continue;
      }
      if (html[lt + 1] === '/') {
        const gt = html.indexOf('>', lt + 2);
        if (gt === -1) break;
        const closeTag = html.slice(lt + 2, gt).trim().toLowerCase();
        for (let k = stack.length - 1; k > 0; k--) {
          if (stack[k].tagName.toLowerCase() === closeTag) {
            stack.length = k;
            break;
          }
        }
        i = gt + 1;
        continue;
      }
      // Find end of opening tag respecting quotes
      let j = lt + 1;
      let q = null;
      while (j < len) {
        const ch = html[j];
        if (q) {
          if (ch === q) q = null;
        } else if (ch === '"' || ch === "'") {
          q = ch;
        } else if (ch === '>') {
          break;
        }
        j++;
      }
      if (j >= len) break;
      const rawTag = html.slice(lt + 1, j);
      const selfClosing = rawTag.endsWith('/');
      const cleaned = selfClosing ? rawTag.slice(0, -1).trim() : rawTag.trim();
      const spaceIdx = cleaned.search(/\s/);
      const tagName = (spaceIdx === -1 ? cleaned : cleaned.slice(0, spaceIdx)).toLowerCase();
      const attrPart = spaceIdx === -1 ? '' : cleaned.slice(spaceIdx + 1);

      const el = new FakeElement(tagName);
      if (attrPart) parseAttrs(attrPart, el);
      stack[stack.length - 1].appendChild(el);

      if (!selfClosing && !VOID_TAGS.has(tagName)) {
        if (tagName === 'script' || tagName === 'style') {
          const closeRe = new RegExp(`</${tagName}\\s*>`, 'i');
          const rest = html.slice(j + 1);
          const m = closeRe.exec(rest);
          if (m) {
            el.textContent = rest.slice(0, m.index);
            i = j + 1 + m.index + m[0].length;
            continue;
          }
        }
        stack.push(el);
      }
      i = j + 1;
    }
  }

  const rootDoc = new FakeElement('document');
  parseHTMLInto(htmlSource, rootDoc);
  const htmlEl = rootDoc.querySelector('html') || new FakeElement('html');
  const headEl = rootDoc.querySelector('head') || new FakeElement('head');
  const bodyEl = rootDoc.querySelector('body') || new FakeElement('body');

  function makeEventObj(rawEvt, target) {
    const evt = {
      type: rawEvt.type,
      bubbles: rawEvt.bubbles !== false,
      key: rawEvt.key,
      ctrlKey: Boolean(rawEvt.ctrlKey),
      metaKey: Boolean(rawEvt.metaKey),
      altKey: Boolean(rawEvt.altKey),
      shiftKey: Boolean(rawEvt.shiftKey),
      target: target,
      currentTarget: null,
      defaultPrevented: false,
      _propagationStopped: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
      stopPropagation() {
        this._propagationStopped = true;
      },
      stopImmediatePropagation() {
        this._propagationStopped = true;
        this._immediateStopped = true;
      }
    };
    return evt;
  }

  function dispatchDOMEvent(target, rawEvt) {
    const evt = makeEventObj(rawEvt, target);
    const pathNodes = [];
    let cur = target;
    while (cur && cur.nodeType === 1) {
      pathNodes.push(cur);
      cur = cur.parentElement;
    }

    // Capture phase: document -> ... -> parent
    for (const l of docListeners.slice()) {
      if (l.type === evt.type && l.capture) {
        evt.currentTarget = doc;
        l.fn(evt);
        if (evt._immediateStopped) return !evt.defaultPrevented;
      }
    }
    if (evt._propagationStopped) return !evt.defaultPrevented;

    for (let i = pathNodes.length - 1; i >= 1; i--) {
      const node = pathNodes[i];
      for (const l of node._listeners.slice()) {
        if (l.type === evt.type && l.capture) {
          evt.currentTarget = node;
          l.fn(evt);
          if (evt._immediateStopped) return !evt.defaultPrevented;
        }
      }
      if (evt._propagationStopped) return !evt.defaultPrevented;
    }

    // Target phase
    if (target && target._listeners) {
      for (const l of target._listeners.slice()) {
        if (l.type === evt.type) {
          evt.currentTarget = target;
          l.fn(evt);
          if (evt._immediateStopped) return !evt.defaultPrevented;
        }
      }
    } else if (target === doc) {
      for (const l of docListeners.slice()) {
        if (l.type === evt.type && !l.capture) {
          evt.currentTarget = doc;
          l.fn(evt);
          if (evt._immediateStopped) return !evt.defaultPrevented;
        }
      }
      return !evt.defaultPrevented;
    }

    if (!evt.bubbles || evt._propagationStopped) return !evt.defaultPrevented;

    // Bubble phase: parents -> document
    for (let i = 1; i < pathNodes.length; i++) {
      const node = pathNodes[i];
      for (const l of node._listeners.slice()) {
        if (l.type === evt.type && !l.capture) {
          evt.currentTarget = node;
          l.fn(evt);
          if (evt._immediateStopped) return !evt.defaultPrevented;
        }
      }
      if (evt._propagationStopped) return !evt.defaultPrevented;
    }

    for (const l of docListeners.slice()) {
      if (l.type === evt.type && !l.capture) {
        evt.currentTarget = doc;
        l.fn(evt);
        if (evt._immediateStopped) return !evt.defaultPrevented;
      }
    }
    return !evt.defaultPrevented;
  }

  const doc = {
    nodeType: 9,
    documentElement: htmlEl,
    head: headEl,
    body: bodyEl,
    title: 'My Journey',
    hidden: false,
    get activeElement() {
      return activeElement || bodyEl;
    },
    set activeElement(el) {
      activeElement = el;
    },
    createElement(tag) {
      return new FakeElement(tag);
    },
    getElementById(id) {
      const target = String(id);
      const search = (node) => {
        for (const child of node.childNodes) {
          if (child.nodeType === 1) {
            if (child.id === target) return child;
            const found = search(child);
            if (found) return found;
          }
        }
        return null;
      };
      return search(htmlEl);
    },
    querySelector(sel) {
      return htmlEl.querySelector(sel);
    },
    querySelectorAll(sel) {
      return htmlEl.querySelectorAll(sel);
    },
    contains(el) {
      return el === htmlEl || htmlEl.contains(el);
    },
    addEventListener(type, fn, capture = false) {
      docListeners.push({ type, fn, capture: Boolean(capture) });
    },
    removeEventListener(type, fn, capture = false) {
      const cap = Boolean(capture);
      for (let i = docListeners.length - 1; i >= 0; i--) {
        const l = docListeners[i];
        if (l.type === type && l.fn === fn && l.capture === cap) {
          docListeners.splice(i, 1);
        }
      }
    },
    dispatchEvent(evt) {
      return dispatchDOMEvent(doc, evt);
    }
  };

  return { document: doc, FakeElement };
}

function createFakeHistory(win) {
  const stack = [{ state: null, url: '' }];
  let cursor = 0;
  let backCalls = 0;
  let forwardCalls = 0;
  const clone = (val) => (val == null ? null : JSON.parse(JSON.stringify(val)));

  return {
    get stack() {
      return stack;
    },
    get cursor() {
      return cursor;
    },
    get length() {
      return stack.length;
    },
    get state() {
      return stack[cursor] ? stack[cursor].state : null;
    },
    get backCalls() {
      return backCalls;
    },
    get forwardCalls() {
      return forwardCalls;
    },
    pushState(state, _title, url) {
      stack.length = cursor + 1;
      stack.push({
        state: clone(state),
        url: url !== undefined ? String(url) : (stack[cursor] ? stack[cursor].url : '')
      });
      cursor = stack.length - 1;
    },
    replaceState(state, _title, url) {
      const prevUrl = stack[cursor] ? stack[cursor].url : '';
      stack[cursor] = {
        state: clone(state),
        url: url !== undefined ? String(url) : prevUrl
      };
    },
    back() {
      backCalls++;
      if (cursor <= 0) return;
      cursor--;
      win.dispatchEvent({ type: 'popstate', state: clone(stack[cursor].state) });
    },
    forward() {
      forwardCalls++;
      if (cursor >= stack.length - 1) return;
      cursor++;
      win.dispatchEvent({ type: 'popstate', state: clone(stack[cursor].state) });
    }
  };
}

function createFakeVisualViewport(initialHeight = 844) {
  const listeners = { resize: [], scroll: [] };
  return {
    height: initialHeight,
    offsetTop: 0,
    addEventListener(type, fn) {
      if (!listeners[type]) listeners[type] = [];
      listeners[type].push(fn);
    },
    removeEventListener(type, fn) {
      if (!listeners[type]) return;
      listeners[type] = listeners[type].filter((f) => f !== fn);
    },
    dispatch(type) {
      (listeners[type] || []).slice().forEach((fn) => fn({ type }));
    }
  };
}

function createFakeStorage(seed = {}) {
  const collections = {
    mj_braindump: [],
    mj_goals: [],
    mj_tasks: [],
    mj_events: [],
    mj_journal: [],
    mj_habits: [],
    mj_folders: [],
    ...seed
  };
  let idSeq = 1;
  const writes = { add: [], update: [], delete: [] };

  return {
    writes,
    generateId() {
      return 'id_' + idSeq++;
    },
    getData(col) {
      return collections[col] ? collections[col].map((item) => JSON.parse(JSON.stringify(item))) : [];
    },
    setData(col, items) {
      collections[col] = JSON.parse(JSON.stringify(items || []));
    },
    getItem(col, id) {
      const found = (collections[col] || []).find((item) => item.id === id);
      return found ? JSON.parse(JSON.stringify(found)) : null;
    },
    addItem(col, item) {
      const created = {
        ...JSON.parse(JSON.stringify(item)),
        id: item.id || ('id_' + idSeq++),
        createdAt: item.createdAt || '2026-11-26T10:00:00.000Z'
      };
      if (!collections[col]) collections[col] = [];
      collections[col].push(created);
      writes.add.push({ col, id: created.id });
      return JSON.parse(JSON.stringify(created));
    },
    updateItem(col, id, updates) {
      const list = collections[col] || [];
      const idx = list.findIndex((item) => item.id === id);
      if (idx === -1) return null;
      list[idx] = {
        ...list[idx],
        ...JSON.parse(JSON.stringify(updates)),
        updatedAt: '2026-11-26T12:00:00.000Z'
      };
      writes.update.push({ col, id });
      return JSON.parse(JSON.stringify(list[idx]));
    },
    deleteItem(col, id) {
      const list = collections[col] || [];
      collections[col] = list.filter((item) => item.id !== id);
      writes.delete.push({ col, id });
    },
    getAllItems() {
      return {
        braindump: this.getData('mj_braindump'),
        habits: this.getData('mj_habits'),
        goals: this.getData('mj_goals'),
        tasks: this.getData('mj_tasks'),
        journal: this.getData('mj_journal'),
        events: this.getData('mj_events')
      };
    }
  };
}

// Builds an isolated browser-like VM environment loaded from the real index.html
// and real js/*.js modules.
function createAppHarness(options = {}) {
  const { document: doc } = createFakeDOM(INDEX_HTML);
  const winListeners = {};
  const timers = [];
  let timerSeq = 1;
  const intervals = new Set();

  const localStore = new Map();
  const localStorageMock = {
    getItem: (k) => (localStore.has(k) ? localStore.get(k) : null),
    setItem: (k, v) => { localStore.set(String(k), String(v)); },
    removeItem: (k) => { localStore.delete(k); },
    clear: () => { localStore.clear(); }
  };

  const toasts = [];
  const capBackListeners = [];
  let capExitCalls = 0;
  const actionClicks = { taskAdd: 0, goalAdd: 0 };

  const vv = createFakeVisualViewport(options.viewportHeight || 844);

  const win = {
    innerWidth: options.innerWidth !== undefined ? options.innerWidth : 390,
    innerHeight: options.innerHeight !== undefined ? options.innerHeight : 844,
    localStorage: localStorageMock,
    navigator: { language: options.locale || 'en' },
    visualViewport: vv,
    location: { reload() {} },
    escapeHTML(s) {
      return String(s || '').replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      }[c]));
    },
    sanitizeHTML(s) {
      return String(s || '');
    },
    lucide: { createIcons() {} },
    matchMedia(query) {
      let matches = false;
      if (query.includes('768px')) {
        matches = win.innerWidth <= 768;
      } else if (query.includes('hover: none')) {
        matches = Boolean(options.hoverNone);
      }
      return {
        matches,
        addEventListener() {},
        addListener() {}
      };
    },
    getComputedStyle(el) {
      if (!el) return { display: 'none', visibility: 'hidden', zIndex: '0' };
      const inlineDisplay = el.style && el.style.display;
      let display = inlineDisplay;
      if (!display) {
        if (el.classList && el.classList.contains('modal-overlay')) {
          display = el.classList.contains('active') ? 'flex' : 'none';
        } else {
          display = 'block';
        }
      }
      const zIndex = (el.style && el.style.zIndex) || (el.id === 'modal-settings-unsaved' ? '1100' : '0');
      return { display, visibility: 'visible', zIndex };
    },
    addEventListener(type, fn) {
      if (!winListeners[type]) winListeners[type] = [];
      winListeners[type].push(fn);
    },
    removeEventListener(type, fn) {
      if (!winListeners[type]) return;
      winListeners[type] = winListeners[type].filter((f) => f !== fn);
    },
    dispatchEvent(evt) {
      const list = winListeners[evt.type] || [];
      list.slice().forEach((fn) => fn(evt));
    }
  };

  if (options.withCapacitor !== false) {
    win.Capacitor = {
      Plugins: {
        App: {
          addListener(eventName, cb) {
            if (eventName === 'backButton') capBackListeners.push(cb);
          },
          exitApp() {
            capExitCalls++;
          }
        }
      }
    };
  }

  const fakeHistory = createFakeHistory(win);
  win.history = fakeHistory;
  win.MJStorage = createFakeStorage(options.storageSeed || {});

  // Stub Quill constructor unless disabled
  if (options.withQuill !== false) {
    win.Quill = function FakeQuill(selector) {
      const el = typeof selector === 'string' ? doc.querySelector(selector) : selector;
      this.root = el || doc.createElement('div');
      this._handlers = {};
      this.on = (evt, fn) => {
        if (!this._handlers[evt]) this._handlers[evt] = [];
        this._handlers[evt].push(fn);
      };
      this.setText = (txt, source = 'api') => {
        this.root.textContent = txt || '';
        (this._handlers['text-change'] || []).forEach((fn) => fn(null, null, source));
      };
      this.getText = () => this.root.textContent || '';
      this.update = () => {};
      this.clipboard = { convert: (html) => html };
      this.setContents = (delta, source = 'api') => {
        this.root.innerHTML = typeof delta === 'string' ? delta : '';
        (this._handlers['text-change'] || []).forEach((fn) => fn(null, null, source));
      };
      this.history = { clear() {} };
      this.focus = () => {
        if (this.root && typeof this.root.focus === 'function') this.root.focus();
      };
      this.simulateUserInput = (html, plainText) => {
        this.root.innerHTML = html;
        if (plainText !== undefined) this.root.textContent = plainText;
        (this._handlers['text-change'] || []).forEach((fn) => fn(null, null, 'user'));
      };
    };
  }

  // Provide lightweight task/goal add buttons in DOM so create menu can click them
  const tasksSection = doc.getElementById('section-tasks');
  if (tasksSection && !doc.getElementById('add-task-btn')) {
    const addTaskBtn = doc.createElement('button');
    addTaskBtn.id = 'add-task-btn';
    addTaskBtn.addEventListener('click', () => { actionClicks.taskAdd++; });
    tasksSection.appendChild(addTaskBtn);
  }
  const goalsSection = doc.getElementById('section-goals');
  if (goalsSection && !doc.getElementById('add-goal-btn')) {
    const addGoalBtn = doc.createElement('button');
    addGoalBtn.id = 'add-goal-btn';
    addGoalBtn.addEventListener('click', () => { actionClicks.goalAdd++; });
    goalsSection.appendChild(addGoalBtn);
  }

  const fakeSetTimeout = (fn, delay = 0) => {
    const id = timerSeq++;
    timers.push({ id, fn, delay, cleared: false });
    return id;
  };
  const fakeClearTimeout = (id) => {
    const t = timers.find((item) => item.id === id);
    if (t) t.cleared = true;
  };
  const fakeSetInterval = () => {
    const id = timerSeq++;
    intervals.add(id);
    return id;
  };
  const fakeClearInterval = (id) => {
    intervals.delete(id);
  };

  const consoleLogs = [];
  const recordConsole = (level) => (...args) => {
    consoleLogs.push({
      level,
      args: args.map((a) => {
        if (typeof a === 'string') return a;
        try { return JSON.stringify(a); } catch (e) { return String(a); }
      })
    });
  };

  const rafQueue = [];
  if (options.withRAF === true) {
    win.requestAnimationFrame = (fn) => {
      rafQueue.push(fn);
      return rafQueue.length;
    };
  }

  win.window = win;
  win.document = doc;
  win.localStorage = localStorageMock;

  const sandbox = {
    window: win,
    document: doc,
    localStorage: localStorageMock,
    navigator: win.navigator,
    Quill: win.Quill,
    CustomEvent: function CustomEvent(type, init) {
      return { type, detail: init ? init.detail : undefined };
    },
    setTimeout: fakeSetTimeout,
    clearTimeout: fakeClearTimeout,
    setInterval: fakeSetInterval,
    clearInterval: fakeClearInterval,
    ...(options.withRAF === true ? { requestAnimationFrame: win.requestAnimationFrame } : {}),
    console: {
      log: recordConsole('log'),
      warn: recordConsole('warn'),
      error: recordConsole('error'),
      info: recordConsole('info'),
      debug: recordConsole('debug')
    },
    JSON,
    Math,
    Date,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    Promise,
    Map,
    Set,
    parseInt,
    parseFloat,
    isNaN,
    globalThis: win
  };

  vm.createContext(sandbox);

  const loadModule = (relPath) => {
    const code = readRel(relPath);
    vm.runInContext(code, sandbox, { filename: path.join(ROOT, relPath) });
  };

  loadModule('js/i18n.js');
  loadModule('js/folders.js');
  loadModule('js/search.js');
  loadModule('js/ai-notes.js');
  loadModule('js/reminders.js');
  loadModule('js/settings.js');
  loadModule('js/braindump.js');
  if (options.withQuickCapture !== false) {
    loadModule('js/quick-parse.js');
    loadModule('js/quick-capture.js');
  }
  loadModule('js/mobile-nav.js');
  if (Array.isArray(options.extraModules)) {
    options.extraModules.forEach((relPath) => loadModule(relPath));
  }
  loadModule('js/app.js');

  // Wrap App.showToast so tests can observe all toast calls cleanly without hiding real behavior
  const origShowToast = win.App.showToast;
  win.App.showToast = (message, type = 'info', toastOpts) => {
    toasts.push({ message, type, options: toastOpts });
    return origShowToast(message, type, toastOpts);
  };

  if (options.initApp !== false) {
    win.Settings.init();
    win.AINotes.init();
    win.App.init();
  }

  function flushTimers() {
    let guard = 0;
    while (timers.some((t) => !t.cleared) && guard++ < 50) {
      const pending = timers.splice(0, timers.length);
      pending.forEach((t) => {
        if (!t.cleared && typeof t.fn === 'function') {
          t.fn();
        }
      });
    }
  }

  function flushRAF() {
    let guard = 0;
    while (rafQueue.length > 0 && guard++ < 20) {
      const pending = rafQueue.splice(0, rafQueue.length);
      pending.forEach((fn) => {
        if (typeof fn === 'function') fn();
      });
    }
  }

  function dispatchKey(key, extra = {}) {
    return doc.dispatchEvent({ type: 'keydown', key, bubbles: true, ...extra });
  }

  function triggerCapBack() {
    assert.ok(capBackListeners.length > 0, 'Capacitor backButton listener must be registered');
    capBackListeners[capBackListeners.length - 1]();
  }

  function cleanup() {
    timers.length = 0;
    rafQueue.length = 0;
    intervals.clear();
    if (win.QuickCapture && typeof win.QuickCapture._resetForTesting === 'function') {
      win.QuickCapture._resetForTesting();
    }
    if (win.Reminders && typeof win.Reminders._resetForTest === 'function') {
      win.Reminders._resetForTest();
    }
  }

  return {
    window: win,
    document: doc,
    history: fakeHistory,
    visualViewport: vv,
    storage: win.MJStorage,
    toasts,
    consoleLogs,
    actionClicks,
    get capExitCalls() {
      return capExitCalls;
    },
    flushTimers,
    flushRAF,
    dispatchKey,
    triggerCapBack,
    cleanup
  };
}

// ============================================================================
// BATCH A TESTS: Unified Layer Stack, History, S1-S9, P2-01
// ============================================================================

test('Batch A unit: openLayer, closeLayer, replaceLayer, Forward bounce, and createBackStackHandler', () => {
  const h = createAppHarness({ initApp: true });
  try {
    const { App } = h.window;
    const baseCursor = h.history.cursor;
    assert.equal(baseCursor, 0);
    assert.equal(h.history.state.mj, 'section');
    assert.equal(h.history.state.section, 'dashboard');
    const initialIdx = h.history.state.mjIdx;

    // 1. openLayer pushes { mj: 'layer', id, mjIdx } and is idempotent
    let closeCalls = 0;
    let updatedCloseCalls = 0;
    App.openLayer('test-layer', () => { closeCalls++; });
    assert.equal(h.history.cursor, 1);
    assert.equal(h.history.length, 2);
    assert.equal(h.history.state.mj, 'layer');
    assert.equal(h.history.state.id, 'test-layer');
    assert.ok(h.history.state.mjIdx > initialIdx, 'stamp must increment mjIdx');

    // Second openLayer with same id updates callback without pushing a duplicate entry
    App.openLayer('test-layer', () => { updatedCloseCalls++; });
    assert.equal(h.history.cursor, 1, 'idempotent openLayer must not push another history entry');
    assert.equal(h.history.length, 2);
    assert.equal(App.getLayers().map((l) => l.id).join(','), 'test-layer');

    // 2. closeLayer by UI runs updated closeFn + history.back() with suppressPops
    const backBefore = h.history.backCalls;
    const closed = App.closeLayer('test-layer');
    assert.equal(closed, true);
    assert.equal(closeCalls, 0);
    assert.equal(updatedCloseCalls, 1, 'closeLayer must invoke latest close callback');
    assert.equal(App.getLayers().length, 0);
    assert.equal(h.history.backCalls, backBefore + 1, 'UI close must call history.back');
    assert.equal(h.history.cursor, 0, 'cursor must return to pre-open position');
    assert.equal(h.history.state.section, 'dashboard');

    // Closing nonexistent layer returns false
    assert.equal(App.closeLayer('does-not-exist'), false);

    // 3. Forward onto layer entry bounces via suppressPops + history.back and never reopens
    let reopened = 0;
    App.openLayer('bounce-layer', () => { reopened++; });
    assert.equal(h.history.cursor, 1);
    h.history.back(); // Back closes via popstate (fromPop: true)
    assert.equal(reopened, 1, 'fromPop close runs close callback once');
    assert.equal(h.history.cursor, 0);
    assert.equal(App.getLayers().length, 0);

    const backBeforeForward = h.history.backCalls;
    h.history.forward(); // Forward hits mj:'layer' with mjIdx > histIdx -> bounces back
    assert.equal(h.history.backCalls, backBeforeForward + 1, 'Forward onto layer must bounce with history.back');
    assert.equal(h.history.cursor, 0, 'cursor must bounce back to 0');
    assert.equal(App.getLayers().length, 0, 'Forward must never reopen layer');
    assert.equal(reopened, 1, 'bounced Forward must not re-invoke close callback');

    // 4. Forward onto section entry re-shows that section
    App.navigate('tasks');
    assert.equal(App.getActiveSection(), 'tasks');
    h.history.back();
    assert.equal(App.getActiveSection(), 'dashboard');
    h.history.forward();
    assert.equal(App.getActiveSection(), 'tasks', 'Forward onto section entry must re-show section');

    // 5. replaceLayer closes old without history.back and calls replaceState with newId
    let firstClosed = 0;
    let secondClosed = 0;
    App.openLayer('layer-a', () => { firstClosed++; });
    const cursorBeforeReplace = h.history.cursor;
    const lenBeforeReplace = h.history.length;
    const backBeforeReplace = h.history.backCalls;

    App.replaceLayer('layer-a', 'layer-b', () => { secondClosed++; });
    assert.equal(firstClosed, 1, 'replaceLayer must run old close callback');
    assert.equal(h.history.backCalls, backBeforeReplace, 'replaceLayer must NOT call history.back');
    assert.equal(h.history.cursor, cursorBeforeReplace, 'replaceLayer must keep cursor unchanged');
    assert.equal(h.history.length, lenBeforeReplace, 'replaceLayer must use replaceState without growing length');
    assert.equal(h.history.state.mj, 'layer');
    assert.equal(h.history.state.id, 'layer-b');
    assert.equal(App.getLayers().map((l) => l.id).join(','), 'layer-b');

    App.closeLayer('layer-b');
    assert.equal(secondClosed, 1);
    assert.equal(App.getLayers().length, 0);

    // 6. createBackStackHandler unit checks against layers & fallbacks
    let layerClosedByHandler = null;
    const fakeLayers = [{ id: 'modal-plugins', close: () => {} }];
    const handlerLayers = App.createBackStackHandler({
      layers: fakeLayers,
      closeLayer: (id, opts) => {
        layerClosedByHandler = { id, opts };
        fakeLayers.pop();
      }
    });
    const resLayer = handlerLayers();
    assert.equal(resLayer.handled, true);
    assert.equal(resLayer.action, 'close_layer');
    assert.equal(resLayer.layerId, 'modal-plugins');
    assert.equal(layerClosedByHandler.id, 'modal-plugins');
    assert.equal(layerClosedByHandler.opts.fromPop, true);

    let fallbackClosed = false;
    const handlerFallbackLayer = App.createBackStackHandler({
      layers: [{ id: 'drawer', close: () => { fallbackClosed = true; } }]
    });
    assert.equal(handlerFallbackLayer().action, 'close_layer');
    assert.equal(fallbackClosed, true);

    let exited = false;
    const hNative = App.createBackStackHandler({
      layers: [],
      getActiveSection: () => 'dashboard',
      exitApp: () => { exited = true; }
    });
    const rNative = hNative();
    assert.equal(rNative.handled, true);
    assert.equal(rNative.action, 'exit');
    assert.equal(rNative.native, true);
    assert.equal(exited, true);

    const hWeb = App.createBackStackHandler({
      layers: [],
      activeSection: 'dashboard'
    });
    const rWeb = hWeb();
    assert.equal(rWeb.handled, false);
    assert.equal(rWeb.native, false);
  } finally {
    h.cleanup();
  }
});

test('Batch A S1: Open modal -> Close UI (X/Cancel) consumes history entry; Back returns prior section cleanly', () => {
  const h = createAppHarness();
  try {
    const { App, Reminders } = h.window;
    const doc = h.document;

    // Dashboard -> Tasks
    App.navigate('tasks');
    assert.equal(App.getActiveSection(), 'tasks');
    assert.equal(h.history.cursor, 1);

    // Open bell (Reminders modal) 3 times and close with X each time
    const remindersModal = doc.getElementById('modal-today-reminders');
    const closeBtn = remindersModal.querySelector('[data-close-modal="modal-today-reminders"]');
    assert.ok(closeBtn, 'Reminders modal must have close button');

    for (let i = 0; i < 3; i++) {
      Reminders.openRemindersModal();
      assert.equal(remindersModal.classList.contains('active'), true);
      assert.equal(h.history.cursor, 2, 'Opening reminders modal must push 1 history entry');
      assert.equal(App.getLayers().length, 1);

      closeBtn.click();
      assert.equal(remindersModal.classList.contains('active'), false);
      assert.equal(App.getLayers().length, 0);
      assert.equal(h.history.cursor, 1, 'Closing reminders modal by X must restore pre-open history cursor');
      assert.equal(h.history.state.section, 'tasks');
    }

    // Next Back goes cleanly to Dashboard without reopening modal
    h.history.back();
    assert.equal(App.getActiveSection(), 'dashboard');
    assert.equal(h.history.cursor, 0);
    assert.equal(remindersModal.classList.contains('active'), false);

    // Also verify Cancel button / outside overlay tap on modal-plugins restores pre-open cursor
    App.navigate('braindump');
    assert.equal(h.history.cursor, 1);
    App.openModal('modal-plugins');
    assert.equal(h.history.cursor, 2);
    const pluginsModal = doc.getElementById('modal-plugins');
    pluginsModal.dispatchEvent({ type: 'click', bubbles: true }); // overlay click
    assert.equal(pluginsModal.classList.contains('active'), false);
    assert.equal(h.history.cursor, 1);

    h.history.back();
    assert.equal(App.getActiveSection(), 'dashboard');
    assert.equal(pluginsModal.classList.contains('active'), false);

    // Reminders .btn-goto-section consumes modal-today-reminders via consumeOnly + replaceHistory
    const todayStr = Reminders.getTodayStr();
    h.storage.addItem('mj_tasks', { id: 'due1', title: 'Due today', dueDate: todayStr, status: 'todo' });
    Reminders.openRemindersModal();
    assert.equal(h.history.cursor, 1);
    const gotoTasks = remindersModal.querySelector('.btn-goto-section[data-section="tasks"]');
    assert.ok(gotoTasks, 'Reminders modal must render .btn-goto-section for due task');
    gotoTasks.click();
    assert.equal(remindersModal.classList.contains('active'), false);
    assert.equal(App.getLayers().length, 0);
    assert.equal(App.getActiveSection(), 'tasks');
    assert.equal(h.history.cursor, 1);
    assert.equal(h.history.state.section, 'tasks');
    h.history.back();
    assert.equal(App.getActiveSection(), 'dashboard');
  } finally {
    h.cleanup();
  }
});

test('Batch A S2: Open modal -> Back closes modal -> Forward NEVER reopens modal', () => {
  const h = createAppHarness();
  try {
    const { App, BrainDump } = h.window;
    const doc = h.document;

    App.navigate('braindump');
    assert.equal(h.history.cursor, 1);

    BrainDump.openNewThoughtModal('note');
    const noteModal = doc.getElementById('modal-view-braindump');
    assert.equal(noteModal.classList.contains('active'), true);
    assert.equal(h.history.cursor, 2);

    // Back closes modal
    h.history.back();
    assert.equal(noteModal.classList.contains('active'), false);
    assert.equal(App.getLayers().length, 0);
    assert.equal(h.history.cursor, 1);
    assert.equal(App.getActiveSection(), 'braindump');

    // Forward must bounce and NEVER reopen modal
    h.history.forward();
    assert.equal(noteModal.classList.contains('active'), false, 'Forward must NEVER reopen modal');
    assert.equal(App.getLayers().length, 0);
    assert.equal(h.history.cursor, 1);
    assert.equal(App.getActiveSection(), 'braindump');
  } finally {
    h.cleanup();
  }
});

test('Batch A S3: Open modal -> Close -> navigate another tab -> Back returns prior tab -> Forward returns new tab', () => {
  const h = createAppHarness();
  try {
    const { App } = h.window;
    const doc = h.document;

    App.navigate('braindump');
    assert.equal(App.getActiveSection(), 'braindump');
    assert.equal(h.history.cursor, 1);

    App.openModal('modal-plugins');
    const pluginsModal = doc.getElementById('modal-plugins');
    assert.equal(pluginsModal.classList.contains('active'), true);
    assert.equal(h.history.cursor, 2);

    pluginsModal.querySelector('[data-close-modal="modal-plugins"]').click();
    assert.equal(pluginsModal.classList.contains('active'), false);
    assert.equal(h.history.cursor, 1);

    App.navigate('goals');
    assert.equal(App.getActiveSection(), 'goals');
    assert.equal(h.history.cursor, 2);

    h.history.back();
    assert.equal(App.getActiveSection(), 'braindump', 'Back must return prior tab');
    assert.equal(pluginsModal.classList.contains('active'), false);

    h.history.forward();
    assert.equal(App.getActiveSection(), 'goals', 'Forward must return new tab');
    assert.equal(pluginsModal.classList.contains('active'), false);
  } finally {
    h.cleanup();
  }
});

test('Batch A S4: Deep layer stack (drawer -> replaceLayer to settings + unsaved child, and modal + confirm child) pops one by one', () => {
  const h = createAppHarness();
  try {
    const { App } = h.window;
    const doc = h.document;

    // 1. Drawer -> Settings via replaceLayer -> Unsaved confirmation child
    doc.getElementById('mobile-tab-more').click();
    const sidebar = doc.getElementById('sidebar');
    assert.equal(sidebar.classList.contains('mobile-open'), true);
    assert.equal(h.history.cursor, 1);
    assert.equal(App.getLayers().map((l) => l.id).join(','), 'drawer');

    doc.getElementById('settings-btn').click();
    const settingsModal = doc.getElementById('modal-settings');
    assert.equal(sidebar.classList.contains('mobile-open'), false, 'Drawer must close when replaced by settings');
    assert.equal(settingsModal.classList.contains('active'), true);
    assert.equal(App.getLayers().map((l) => l.id).join(','), 'modal-settings');
    assert.equal(h.history.cursor, 1, 'replaceLayer from drawer to settings must keep 1 layer entry');

    // Open unsaved confirmation child modal on top
    App.openModal('modal-settings-unsaved');
    const unsavedModal = doc.getElementById('modal-settings-unsaved');
    assert.equal(unsavedModal.classList.contains('active'), true);
    assert.equal(App.getLayers().map((l) => l.id).join(','), 'modal-settings,modal-settings-unsaved');
    assert.equal(h.history.cursor, 2);

    // 1st Back pops unsaved confirmation only
    h.history.back();
    assert.equal(unsavedModal.classList.contains('active'), false);
    assert.equal(settingsModal.classList.contains('active'), true);
    assert.equal(App.getLayers().map((l) => l.id).join(','), 'modal-settings');
    assert.equal(h.history.cursor, 1);

    // 2nd Back pops settings
    h.history.back();
    assert.equal(settingsModal.classList.contains('active'), false);
    assert.equal(App.getLayers().length, 0);
    assert.equal(h.history.cursor, 0);

    // Synchronous double-close from Settings unsaved discard button
    doc.getElementById('settings-btn').click();
    App.openModal('modal-settings-unsaved');
    assert.equal(h.history.cursor, 2);
    doc.getElementById('settings-unsaved-discard-btn').click();
    assert.equal(unsavedModal.classList.contains('active'), false);
    assert.equal(settingsModal.classList.contains('active'), false);
    assert.equal(App.getLayers().length, 0);
    assert.equal(h.history.cursor, 0);

    // 2. Modal + confirm child stack
    App.openModal('modal-view-braindump');
    App.confirmDelete(() => {});
    const noteModal = doc.getElementById('modal-view-braindump');
    const confirmModal = doc.getElementById('modal-confirm');
    assert.equal(App.getLayers().map((l) => l.id).join(','), 'modal-view-braindump,modal-confirm');
    assert.equal(h.history.cursor, 2);

    h.history.back();
    assert.equal(confirmModal.classList.contains('active'), false);
    assert.equal(noteModal.classList.contains('active'), true);
    assert.equal(h.history.cursor, 1);

    h.history.back();
    assert.equal(noteModal.classList.contains('active'), false);
    assert.equal(App.getLayers().length, 0);
    assert.equal(h.history.cursor, 0);
  } finally {
    h.cleanup();
  }
});

test('Batch A S5 + P1-05: Create menu (#mobile-create-menu) uses .active, body.create-menu-open, inert, scrim, FAB aria-label, and consumes actions cleanly', () => {
  const h = createAppHarness();
  try {
    const { App, I18n } = h.window;
    const doc = h.document;
    const fab = doc.getElementById('mobile-fab');
    const menu = doc.getElementById('mobile-create-menu');
    const scrim = doc.getElementById('mobile-create-scrim');
    const mainContent = doc.getElementById('main-content');
    const noteModal = doc.getElementById('modal-view-braindump');

    assert.ok(scrim, '#mobile-create-scrim must exist');
    assert.equal(menu.style.display, '', 'Create menu must not start with inline display: none');
    assert.equal(menu.getAttribute('aria-hidden'), 'true');

    // 0. Open -> P1-05 state + scrim click closes cleanly
    fab.click();
    assert.equal(menu.classList.contains('active'), true);
    assert.equal(menu.style.display, '', 'Opening create menu must not toggle inline style.display');
    assert.equal(menu.getAttribute('aria-hidden'), 'false');
    assert.equal(doc.body.classList.contains('create-menu-open'), true);
    assert.equal(mainContent.inert, true);
    assert.equal(mainContent.hasAttribute('inert'), true);
    assert.equal(fab.getAttribute('aria-expanded'), 'true');
    assert.equal(fab.getAttribute('aria-label'), I18n.t('mobile.close_menu'));
    assert.equal(h.history.cursor, 1);

    scrim.click();
    assert.equal(menu.classList.contains('active'), false, 'Scrim tap must close create menu');
    assert.equal(menu.style.display, '', 'Closing create menu must not set inline style.display');
    assert.equal(menu.getAttribute('aria-hidden'), 'true');
    assert.equal(doc.body.classList.contains('create-menu-open'), false);
    assert.equal(mainContent.inert, false);
    assert.equal(mainContent.hasAttribute('inert'), false);
    assert.equal(fab.getAttribute('aria-expanded'), 'false');
    assert.equal(fab.getAttribute('aria-label'), I18n.t('mobile.add_new'));
    assert.equal(App.getLayers().length, 0);
    assert.equal(h.history.cursor, 0);

    // Verify Arabic FAB aria-label toggle
    I18n.setLocale('ar', false);
    fab.click();
    assert.equal(fab.getAttribute('aria-label'), I18n.t('mobile.close_menu'));
    assert.match(fab.getAttribute('aria-label'), /[\u0600-\u06FF]/);
    scrim.click();
    assert.equal(fab.getAttribute('aria-label'), I18n.t('mobile.add_new'));
    I18n.setLocale('en', false);

    // 1. Add Note via Create Menu
    fab.click();
    assert.equal(menu.classList.contains('active'), true);
    assert.equal(h.history.cursor, 1);

    menu.querySelector('[data-action="note"]').click();
    assert.equal(menu.classList.contains('active'), false, 'Create menu must close');
    assert.equal(menu.style.display, '');
    assert.equal(doc.body.classList.contains('create-menu-open'), false);
    assert.equal(mainContent.inert, false);
    assert.equal(fab.getAttribute('aria-label'), I18n.t('mobile.add_new'));
    assert.equal(noteModal.classList.contains('active'), true);
    assert.equal(noteModal.dataset.type, 'note');
    assert.equal(App.getLayers().map((l) => l.id).join(','), 'modal-view-braindump');
    assert.equal(h.history.cursor, 1, 'replaceLayer must not add extra history entry');

    // Single Back closes note modal directly to dashboard, never showing create menu
    h.history.back();
    assert.equal(noteModal.classList.contains('active'), false);
    assert.equal(menu.classList.contains('active'), false);
    assert.equal(h.history.cursor, 0);
    assert.equal(App.getActiveSection(), 'dashboard');

    // 2. Add Checklist via Create Menu
    fab.click();
    assert.equal(h.history.cursor, 1);
    menu.querySelector('[data-action="list"]').click();
    assert.equal(noteModal.classList.contains('active'), true);
    assert.equal(noteModal.dataset.type, 'checklist');
    assert.equal(h.history.cursor, 1);

    h.history.back();
    assert.equal(noteModal.classList.contains('active'), false);
    assert.equal(menu.classList.contains('active'), false);
    assert.equal(h.history.cursor, 0);

    // 3. Add Task via Create Menu (replaceLayer -> #quick-capture-sheet without App.navigate)
    fab.click();
    assert.equal(menu.classList.contains('active'), true);
    assert.equal(h.history.cursor, 1);
    menu.querySelector('[data-action="task"]').click();

    const qcSheet = doc.getElementById('quick-capture-sheet');
    assert.ok(qcSheet, '#quick-capture-sheet must be mounted when QuickCapture is present');
    assert.equal(qcSheet.classList.contains('active'), true);
    assert.equal(qcSheet.getAttribute('data-qc-kind'), 'task');
    assert.equal(menu.classList.contains('active'), false);
    assert.equal(doc.body.classList.contains('create-menu-open'), false);
    assert.equal(doc.body.classList.contains('quick-capture-open'), true);
    assert.equal(mainContent.inert, true, '#quick-capture-sheet must keep background #main-content inert while active');
    assert.equal(App.getLayers().map((l) => l.id).join(','), 'quick-capture');
    assert.equal(App.getActiveSection(), 'dashboard', 'Create Menu task must NOT call App.navigate when QuickCapture is present');
    assert.equal(h.actionClicks.taskAdd, 0, 'Task quick capture must not trigger legacy #add-task-btn');
    assert.equal(h.history.cursor, 1, 'Task quick capture must replace create-menu history entry');
    assert.equal(h.history.state.mj, 'layer');
    assert.equal(h.history.state.id, 'quick-capture');

    // Single Back closes quick-capture sheet directly to dashboard with no stuck inert
    h.history.back();
    assert.equal(qcSheet.classList.contains('active'), false);
    assert.equal(doc.body.classList.contains('quick-capture-open'), false);
    assert.equal(mainContent.inert, false, 'Closing quick-capture via Back must clear inert');
    assert.equal(mainContent.hasAttribute('inert'), false);
    assert.equal(App.getLayers().length, 0);
    assert.equal(App.getActiveSection(), 'dashboard');
    assert.equal(menu.classList.contains('active'), false);
    assert.equal(h.history.cursor, 0);

    // 4. Add Goal via Create Menu (replaceLayer -> #quick-capture-sheet without App.navigate)
    fab.click();
    menu.querySelector('[data-action="goal"]').click();
    assert.equal(qcSheet.classList.contains('active'), true);
    assert.equal(qcSheet.getAttribute('data-qc-kind'), 'goal');
    assert.equal(mainContent.inert, true);
    assert.equal(App.getLayers().map((l) => l.id).join(','), 'quick-capture');
    assert.equal(App.getActiveSection(), 'dashboard', 'Create Menu goal must NOT call App.navigate when QuickCapture is present');
    assert.equal(h.actionClicks.goalAdd, 0);
    assert.equal(h.history.cursor, 1);

    h.history.back();
    assert.equal(qcSheet.classList.contains('active'), false);
    assert.equal(mainContent.inert, false);
    assert.equal(App.getLayers().length, 0);
    assert.equal(App.getActiveSection(), 'dashboard');
    assert.equal(h.history.cursor, 0);
  } finally {
    h.cleanup();
  }
});

test('Batch A S5 fallback: Create menu task/goal falls back cleanly when QuickCapture is absent', () => {
  const h = createAppHarness({ withQuickCapture: false });
  try {
    const { App } = h.window;
    const doc = h.document;
    const fab = doc.getElementById('mobile-fab');
    const menu = doc.getElementById('mobile-create-menu');
    const mainContent = doc.getElementById('main-content');

    fab.click();
    menu.querySelector('[data-action="task"]').click();
    assert.equal(mainContent.inert, false);
    assert.equal(App.getLayers().length, 0);
    assert.equal(App.getActiveSection(), 'tasks');
    assert.equal(h.actionClicks.taskAdd, 1);
    assert.equal(h.history.cursor, 1);
    h.history.back();
    assert.equal(App.getActiveSection(), 'dashboard');

    fab.click();
    menu.querySelector('[data-action="goal"]').click();
    assert.equal(App.getActiveSection(), 'goals');
    assert.equal(h.actionClicks.goalAdd, 1);
    assert.equal(h.history.cursor, 1);
    h.history.back();
    assert.equal(App.getActiveSection(), 'dashboard');
  } finally {
    h.cleanup();
  }
});

test('Batch A S6: More drawer Back keeps section; tapping section uses replaceState with no dead drawer entry', () => {
  const h = createAppHarness();
  try {
    const { App } = h.window;
    const doc = h.document;
    const sidebar = doc.getElementById('sidebar');
    const moreTab = doc.getElementById('mobile-tab-more');

    App.navigate('tasks');
    assert.equal(h.history.cursor, 1);

    // Open drawer -> Back closes drawer keeping section 'tasks'
    moreTab.click();
    assert.equal(sidebar.classList.contains('mobile-open'), true);
    assert.equal(h.history.cursor, 2);

    h.history.back();
    assert.equal(sidebar.classList.contains('mobile-open'), false);
    assert.equal(App.getActiveSection(), 'tasks');
    assert.equal(h.history.cursor, 1);

    // Re-open drawer -> tap section item -> replaces drawer entry with section entry
    const lenBeforeMore = h.history.length; // 3 (dash, tasks, forward slot from drawer back) -> open resets forward
    moreTab.click();
    const lenWithDrawer = h.history.length;
    assert.equal(lenWithDrawer, 3);
    assert.equal(h.history.cursor, 2);

    const journalNav = doc.querySelector('#sidebar-nav .nav-item[data-section="journal"]');
    assert.ok(journalNav, 'Sidebar nav must contain journal item');
    journalNav.click();

    assert.equal(sidebar.classList.contains('mobile-open'), false);
    assert.equal(App.getLayers().length, 0);
    assert.equal(App.getActiveSection(), 'journal');
    assert.equal(h.history.cursor, 2);
    assert.equal(h.history.length, lenWithDrawer, 'Tapping drawer item must use replaceState without extra history entry');
    assert.equal(h.history.state.mj, 'section');
    assert.equal(h.history.state.section, 'journal');

    // Back goes straight to tasks (no dead drawer entry!)
    h.history.back();
    assert.equal(App.getActiveSection(), 'tasks');
    assert.equal(sidebar.classList.contains('mobile-open'), false);
    assert.equal(h.history.cursor, 1);

    // Backdrop click & Escape also close drawer via closeLayer('drawer')
    moreTab.click();
    assert.equal(sidebar.classList.contains('mobile-open'), true);
    assert.equal(h.history.cursor, 2);
    doc.getElementById('sidebar-backdrop').click();
    assert.equal(sidebar.classList.contains('mobile-open'), false);
    assert.equal(h.history.cursor, 1);

    moreTab.click();
    assert.equal(sidebar.classList.contains('mobile-open'), true);
    h.dispatchKey('Escape');
    assert.equal(sidebar.classList.contains('mobile-open'), false);
    assert.equal(h.history.cursor, 1);
  } finally {
    h.cleanup();
  }
});

test('Batch A S7: Search #mobile-search-btn binds once cleanly and tapping result consumes search via consumeOnly + replaceHistory', () => {
  const h = createAppHarness({
    storageSeed: {
      mj_tasks: [{ id: 't1', title: 'Buy groceries', status: 'todo', priority: 'medium' }],
      mj_braindump: [{ id: 'n1', title: 'Project Atlas', text: '<p>Atlas plan</p>', color: '#FFF9C4', createdAt: '2026-11-26T10:00:00Z' }]
    }
  });
  try {
    const { App, Search } = h.window;
    const doc = h.document;
    const mobileSearchBtn = doc.getElementById('mobile-search-btn');
    const searchOverlay = doc.getElementById('search-overlay');
    const searchInput = doc.getElementById('search-input');

    // Tap #mobile-search-btn once -> opens search with EXACTLY 1 history entry
    mobileSearchBtn.click();
    assert.equal(searchOverlay.classList.contains('active'), true);
    assert.equal(App.getLayers().map((l) => l.id).join(','), 'search');
    assert.equal(h.history.cursor, 1, 'Tapping #mobile-search-btn must push exactly 1 history entry');
    assert.equal(h.history.length, 2);

    // Calling Search.open() or clicking again is idempotent
    Search.open();
    assert.equal(h.history.cursor, 1, 'Search.open must be idempotent');
    assert.equal(h.history.length, 2);

    // Perform search for task and tap result -> consumeOnly + navigate('tasks', { replaceHistory: true })
    searchInput.value = 'groceries';
    searchInput.dispatchEvent({ type: 'input', bubbles: true });
    h.flushTimers(); // runs 200ms search debounce

    const resultCards = doc.querySelectorAll('#search-results .search-result-item');
    assert.equal(resultCards.length, 1, 'Search should render 1 matching task result');
    resultCards[0].click();

    assert.equal(searchOverlay.classList.contains('active'), false);
    assert.equal(App.getLayers().length, 0);
    assert.equal(App.getActiveSection(), 'tasks');
    assert.equal(h.history.cursor, 1, 'Result tap must replace search entry rather than adding another');
    assert.equal(h.history.state.mj, 'section');
    assert.equal(h.history.state.section, 'tasks');

    // Back returns directly to dashboard without reopening search
    h.history.back();
    assert.equal(App.getActiveSection(), 'dashboard');
    assert.equal(searchOverlay.classList.contains('active'), false);

    // Also test tapping a braindump note result -> switches to braindump and opens thought modal
    mobileSearchBtn.click();
    searchInput.value = 'Atlas';
    searchInput.dispatchEvent({ type: 'input', bubbles: true });
    h.flushTimers();
    const noteResults = doc.querySelectorAll('#search-results .search-result-item');
    assert.ok(noteResults.length >= 1, 'Search should find matching note');
    noteResults[0].click();
    h.flushTimers(); // triggers 120ms openThoughtModal timeout

    assert.equal(App.getActiveSection(), 'braindump');
    assert.equal(doc.getElementById('modal-view-braindump').classList.contains('active'), true);
  } finally {
    h.cleanup();
  }
});

test('Batch A S8: Ask AI (AINotes.openDialog) Escape and Back close dialog and restore focus to #ask-notes-fab', () => {
  const h = createAppHarness();
  try {
    const { App, AINotes } = h.window;
    const doc = h.document;
    const fab = doc.getElementById('ask-notes-fab');
    const modal = doc.getElementById('ask-notes-modal');

    App.navigate('braindump');
    assert.equal(h.history.cursor, 1);

    // 1. Open -> Escape closes dialog & restores focus to #ask-notes-fab
    AINotes.openDialog();
    assert.equal(modal.classList.contains('active'), true);
    assert.equal(modal.getAttribute('aria-hidden'), 'false');
    assert.equal(App.getLayers().map((l) => l.id).join(','), 'ask-notes');
    assert.equal(h.history.cursor, 2);
    assert.equal(doc.activeElement.id, 'ask-notes-input');

    h.dispatchKey('Escape');
    assert.equal(modal.classList.contains('active'), false);
    assert.equal(modal.getAttribute('aria-hidden'), 'true');
    assert.equal(App.getLayers().length, 0);
    assert.equal(h.history.cursor, 1);
    assert.equal(App.getActiveSection(), 'braindump');
    assert.equal(doc.activeElement, fab, 'Escape must restore focus to #ask-notes-fab');

    // 2. Open -> Back closes dialog without changing section & restores focus to #ask-notes-fab
    AINotes.openDialog();
    assert.equal(modal.classList.contains('active'), true);
    assert.equal(h.history.cursor, 2);

    h.history.back();
    assert.equal(modal.classList.contains('active'), false);
    assert.equal(App.getLayers().length, 0);
    assert.equal(h.history.cursor, 1);
    assert.equal(App.getActiveSection(), 'braindump', 'Back with AI chat open must not change section');
    assert.equal(doc.activeElement, fab, 'Back must restore focus to #ask-notes-fab');

    // 3. Clicking #ask-notes-fab opens, clicking #close-ask-notes closes and restores focus
    fab.click();
    assert.equal(modal.classList.contains('active'), true);
    assert.equal(h.history.cursor, 2);
    doc.getElementById('close-ask-notes').click();
    assert.equal(modal.classList.contains('active'), false);
    assert.equal(h.history.cursor, 1);
    assert.equal(doc.activeElement, fab);
  } finally {
    h.cleanup();
  }
});

test('Batch A S9: Capacitor App backButton uses window.history.back when layers/history exist and exitApp ONLY at root dashboard', () => {
  const h = createAppHarness({ withCapacitor: true });
  try {
    const { App } = h.window;
    const doc = h.document;

    // 1. At root dashboard with no layers -> calls exitApp()
    assert.equal(App.getActiveSection(), 'dashboard');
    assert.equal(App.getLayers().length, 0);
    const backsAtRoot = h.history.backCalls;
    h.triggerCapBack();
    assert.equal(h.capExitCalls, 1, 'At root dashboard with no layers, backButton must call CapApp.exitApp()');
    assert.equal(h.history.backCalls, backsAtRoot);

    // 2. Open layer -> backButton calls window.history.back(), NOT exitApp
    App.openModal('modal-plugins');
    assert.equal(doc.getElementById('modal-plugins').classList.contains('active'), true);
    h.triggerCapBack();
    assert.equal(h.capExitCalls, 1, 'backButton must NOT call exitApp while layer is open');
    assert.equal(h.history.backCalls, backsAtRoot + 1);
    assert.equal(doc.getElementById('modal-plugins').classList.contains('active'), false);

    // 3. Navigate to tasks -> backButton calls window.history.back() -> returns to dashboard
    App.navigate('tasks');
    assert.equal(App.getActiveSection(), 'tasks');
    h.triggerCapBack();
    assert.equal(h.capExitCalls, 1, 'backButton must NOT call exitApp when not on dashboard');
    assert.equal(App.getActiveSection(), 'dashboard');

    // 4. Back at root dashboard -> calls exitApp()
    h.triggerCapBack();
    assert.equal(h.capExitCalls, 2);
  } finally {
    h.cleanup();
  }
});

test('Batch A P2-01: bottom tab bar switches push once leaving dashboard and replaceState across non-dashboard tabs', () => {
  const h = createAppHarness();
  try {
    const { App } = h.window;
    const doc = h.document;
    const notesTab = doc.querySelector('#mobile-tab-bar .tab-item[data-section="braindump"]');
    const tasksTab = doc.querySelector('#mobile-tab-bar .tab-item[data-section="tasks"]');
    const dashTab = doc.querySelector('#mobile-tab-bar .tab-item[data-section="dashboard"]');

    assert.equal(h.history.cursor, 0);
    assert.equal(h.history.length, 1);

    // Notes -> Tasks -> Notes -> Tasks
    notesTab.click();
    assert.equal(App.getActiveSection(), 'braindump');
    assert.equal(h.history.cursor, 1);
    assert.equal(h.history.length, 2);

    tasksTab.click();
    assert.equal(App.getActiveSection(), 'tasks');
    assert.equal(h.history.cursor, 1);
    assert.equal(h.history.length, 2, 'Non-dashboard tab tap must use replaceState');

    notesTab.click();
    tasksTab.click();
    assert.equal(App.getActiveSection(), 'tasks');
    assert.equal(h.history.cursor, 1);
    assert.equal(h.history.length, 2);

    // One Back returns directly to Dashboard
    h.history.back();
    assert.equal(App.getActiveSection(), 'dashboard');
    assert.equal(h.history.cursor, 0);

    // Leftover #1: returning to Dashboard tab from a non-dashboard tab uses replaceState
    // so Back from Dashboard exits instead of returning to tasks/notes
    tasksTab.click();
    assert.equal(App.getActiveSection(), 'tasks');
    assert.equal(h.history.cursor, 1);
    assert.equal(h.history.length, 2);

    dashTab.click();
    assert.equal(App.getActiveSection(), 'dashboard');
    assert.equal(h.history.cursor, 1, 'Returning to dashboard from non-dashboard tab must use replaceState');
    assert.equal(h.history.length, 2);
    assert.equal(h.history.state.mj, 'section');
    assert.equal(h.history.state.section, 'dashboard');

    h.history.back();
    assert.equal(App.getActiveSection(), 'dashboard', 'Back from Dashboard must exit rather than returning to tasks');
    assert.equal(h.history.cursor, 0);
  } finally {
    h.cleanup();
  }
});

// ============================================================================
// BATCH B BEHAVIORAL TESTS: visualViewport, Autosave, Color Picker, Checklist, i18n
// ============================================================================

test('Batch B: MobileNav.init() syncs --vvh, --kb-inset, and .kb-open via visualViewport resize and scroll', () => {
  const h = createAppHarness({ innerHeight: 844, viewportHeight: 844 });
  try {
    const doc = h.document;
    const root = doc.documentElement;
    const vv = h.visualViewport;
    const tabBar = doc.getElementById('mobile-tab-bar');
    const mobFab = doc.getElementById('mobile-fab');
    const askFab = doc.getElementById('ask-notes-fab');

    // Initial normal height (844)
    assert.equal(root.style.getPropertyValue('--vvh'), '844px');
    assert.equal(root.style.getPropertyValue('--kb-inset'), '0px');
    assert.equal(root.classList.contains('kb-open'), false);

    // Focus input & shrink visualViewport to 544 (keyboard height 300)
    const titleInput = doc.getElementById('view-braindump-title');
    titleInput.focus();
    vv.height = 544;
    vv.offsetTop = 0;
    vv.dispatch('resize');

    assert.equal(root.style.getPropertyValue('--vvh'), '544px');
    assert.equal(root.style.getPropertyValue('--kb-inset'), '300px');
    assert.equal(root.classList.contains('kb-open'), true);
    assert.equal(tabBar.classList.contains('keyboard-open'), true);
    assert.equal(mobFab.classList.contains('hidden'), true);
    assert.equal(askFab.classList.contains('hidden'), false, 'ask-notes-fab must not toggle .hidden when keyboard opens');

    // Scroll event with offsetTop updates --vvh and --kb-inset accurately
    vv.height = 700;
    vv.offsetTop = 20; // kb = 844 - 700 - 20 = 124 > 120
    vv.dispatch('scroll');
    assert.equal(root.style.getPropertyValue('--vvh'), '700px');
    assert.equal(root.style.getPropertyValue('--kb-inset'), '124px');
    assert.equal(root.classList.contains('kb-open'), true);

    // Keyboard closed resets cleanly
    titleInput.blur();
    vv.height = 844;
    vv.offsetTop = 0;
    vv.dispatch('resize');

    assert.equal(root.style.getPropertyValue('--vvh'), '844px');
    assert.equal(root.style.getPropertyValue('--kb-inset'), '0px');
    assert.equal(root.classList.contains('kb-open'), false);
    // focusout is debounced, so the tab bar comes back after the short delay
    h.flushTimers();
    assert.equal(tabBar.classList.contains('keyboard-open'), false);
    assert.equal(mobFab.classList.contains('hidden'), false);
    assert.equal(askFab.classList.contains('hidden'), false);
  } finally {
    h.cleanup();
  }
});

test('Batch B: BrainDump.commitModalIfDirty() autosaves dirty items, discards empty new items, and runs on X/overlay/Escape/Back', () => {
  const h = createAppHarness({
    storageSeed: {
      mj_braindump: [
        {
          id: 'note-1',
          title: 'Original title',
          text: '<p>Original body</p>',
          type: 'note',
          color: '#FFF9C4',
          folder: '',
          createdAt: '2026-11-26T09:00:00Z'
        },
        {
          id: 'chk-1',
          title: 'Errands',
          type: 'checklist',
          items: [{ id: 'i1', text: 'Milk', completed: false }],
          text: '[ ] Milk',
          color: '#B3E5FC',
          folder: '',
          createdAt: '2026-11-26T09:00:00Z'
        }
      ]
    }
  });
  try {
    const { BrainDump, I18n } = h.window;
    const doc = h.document;
    const modal = doc.getElementById('modal-view-braindump');
    const titleInput = doc.getElementById('view-braindump-title');
    const closeBtn = modal.querySelector('[data-close-modal="modal-view-braindump"]');

    // 1. Opening existing note does NOT mark dirty (even though Quill setContents fires silent text-change)
    BrainDump.openThoughtModal('note-1');
    assert.equal(modal.dataset.dirty, '');
    assert.equal(h.storage.writes.update.length, 0);

    // Closing clean note writes nothing and shows no toast
    closeBtn.click();
    assert.equal(h.storage.writes.update.length, 0);
    assert.equal(h.toasts.length, 0);

    // 2. Dirty existing note -> commitModalIfDirty() saves silently with localized Saved toast
    BrainDump.openThoughtModal('note-1');
    titleInput.value = 'Updated title';
    titleInput.dispatchEvent({ type: 'input', bubbles: true });
    assert.equal(modal.dataset.dirty, 'true');

    const res = BrainDump.commitModalIfDirty();
    assert.equal(res.saved, true);
    assert.equal(modal.dataset.dirty, '');
    assert.equal(h.storage.getItem('mj_braindump', 'note-1').title, 'Updated title');
    assert.equal(h.toasts[h.toasts.length - 1].message, 'Saved');
    assert.equal(h.toasts[h.toasts.length - 1].type, 'success');

    // 3. Overlay click saves Quill user edits via commitModalIfDirty
    h.window.modalQuillInstance.simulateUserInput('<p>Revised body</p>', 'Revised body');
    assert.equal(modal.dataset.dirty, 'true');
    const toastCountBeforeOverlay = h.toasts.length;
    modal.dispatchEvent({ type: 'click', bubbles: true }); // overlay background click
    assert.equal(modal.classList.contains('active'), false);
    assert.ok(h.storage.getItem('mj_braindump', 'note-1').text.includes('Revised body'));
    assert.equal(h.toasts.length, toastCountBeforeOverlay + 1);
    assert.equal(h.toasts[h.toasts.length - 1].message, 'Saved');

    // 4. Dirty new note saved on Escape with Arabic localized Saved toast
    I18n.setLocale('ar', false);
    BrainDump.openNewThoughtModal('note');
    titleInput.value = 'New thought';
    titleInput.dispatchEvent({ type: 'input', bubbles: true });
    const countBeforeNewSave = h.storage.getData('mj_braindump').length;
    h.dispatchKey('Escape');
    assert.equal(modal.classList.contains('active'), false);
    assert.equal(h.storage.getData('mj_braindump').length, countBeforeNewSave + 1);
    assert.equal(h.toasts[h.toasts.length - 1].message, '\u062a\u0645 \u0627\u0644\u062d\u0641\u0638');

    // 5. Dirty new checklist saved on popstate Back
    I18n.setLocale('en', false);
    BrainDump.openNewThoughtModal('checklist');
    const newChkInput = modal.querySelector('.checklist-item-input');
    newChkInput.value = 'Pack bag';
    newChkInput.dispatchEvent({ type: 'input', bubbles: true });
    const countBeforeChk = h.storage.getData('mj_braindump').length;
    h.history.back();
    assert.equal(modal.classList.contains('active'), false);
    assert.equal(h.storage.getData('mj_braindump').length, countBeforeChk + 1);
    const createdChk = h.storage.getData('mj_braindump').find((x) => x.text.includes('Pack bag'));
    assert.ok(createdChk && createdChk.type === 'checklist');

    // 6. Dirty existing checklist saved on X button click
    BrainDump.openThoughtModal('chk-1');
    titleInput.value = 'Errands updated';
    titleInput.dispatchEvent({ type: 'input', bubbles: true });
    closeBtn.click();
    assert.equal(h.storage.getItem('mj_braindump', 'chk-1').title, 'Errands updated');
    assert.equal(h.toasts[h.toasts.length - 1].message, 'Saved');

    // 7. Completely empty new note and empty new checklist discard with zero storage writes and zero toasts
    const addsBeforeEmpty = h.storage.writes.add.length;
    const toastsBeforeEmpty = h.toasts.length;

    BrainDump.openNewThoughtModal('note');
    titleInput.value = '   ';
    titleInput.dispatchEvent({ type: 'input', bubbles: true });
    const emptyNoteRes = BrainDump.commitModalIfDirty();
    assert.equal(emptyNoteRes.saved, false);
    closeBtn.click();

    BrainDump.openNewThoughtModal('checklist');
    const emptyChkInput = modal.querySelector('.checklist-item-input');
    emptyChkInput.value = '   ';
    emptyChkInput.dispatchEvent({ type: 'input', bubbles: true });
    const emptyChkRes = BrainDump.commitModalIfDirty();
    assert.equal(emptyChkRes.saved, false);
    h.history.back();

    assert.equal(h.storage.writes.add.length, addsBeforeEmpty, 'Empty new note/checklist must create zero storage records');
    assert.equal(h.toasts.length, toastsBeforeEmpty, 'Empty new note/checklist discard must show zero toasts');

    // 8. Explicit #modal-save-braindump saves note with chosen color and closes modal
    BrainDump.openNewThoughtModal('note');
    titleInput.value = 'Explicit save note';
    titleInput.dispatchEvent({ type: 'input', bubbles: true });
    doc.querySelector('#note-color-picker .color-dot[data-color="#C8E6C9"]').click();
    doc.getElementById('modal-save-braindump').click();
    assert.equal(modal.classList.contains('active'), false);
    const savedExplicit = h.storage.getData('mj_braindump').find((x) => x.title === 'Explicit save note');
    assert.ok(savedExplicit, 'Explicit save must persist note');
    assert.equal(savedExplicit.color, '#C8E6C9');
  } finally {
    h.cleanup();
  }
});

test('Batch B: Convert label (EN & AR), 6-color picker & dark/mobile stripe removal, Reorder toggle, and Add item focus', () => {
  const h = createAppHarness({
    innerWidth: 390,
    storageSeed: {
      mj_braindump: [
        {
          id: 'note-a',
          title: 'Note A',
          text: '<p>Line 1</p>',
          type: 'note',
          color: '#FFF9C4',
          createdAt: '2026-11-26T09:00:00Z'
        },
        {
          id: 'chk-a',
          title: 'Checklist A',
          type: 'checklist',
          items: [
            { id: 'c1', text: 'First', completed: false },
            { id: 'c2', text: 'Second', completed: false }
          ],
          text: '[ ] First\n[ ] Second',
          color: '#B3E5FC',
          createdAt: '2026-11-26T09:00:00Z'
        }
      ]
    }
  });
  try {
    const { BrainDump, I18n, App } = h.window;
    const doc = h.document;
    const modal = doc.getElementById('modal-view-braindump');
    const modalContent = modal.querySelector('.braindump-view-modal-content');
    const convertLabel = doc.getElementById('modal-convert-type-label');
    const convertBtn = doc.getElementById('modal-convert-type-btn');
    const colorDot = doc.getElementById('view-braindump-color-dot');
    const picker = doc.getElementById('note-color-picker');

    // 1. Convert label & data-i18n in EN and AR (after App.openModal calls translateDOM)
    BrainDump.openThoughtModal('note-a');
    assert.equal(convertLabel.getAttribute('data-i18n'), 'braindump.convert_to_checklist');
    assert.equal(convertLabel.textContent, 'Convert to checklist');
    App.closeModal('modal-view-braindump');

    BrainDump.openThoughtModal('chk-a');
    assert.equal(convertLabel.getAttribute('data-i18n'), 'braindump.convert_to_note');
    assert.equal(convertLabel.textContent, 'Convert to note');
    App.closeModal('modal-view-braindump');

    I18n.setLocale('ar', false);
    BrainDump.openThoughtModal('chk-a');
    assert.equal(convertLabel.getAttribute('data-i18n'), 'braindump.convert_to_note');
    assert.equal(convertLabel.textContent, '\u062a\u062d\u0648\u064a\u0644 \u0625\u0644\u0649 \u0645\u0644\u0627\u062d\u0638\u0629');

    // Convert checklist -> note live
    convertBtn.click();
    assert.equal(convertLabel.getAttribute('data-i18n'), 'braindump.convert_to_checklist');
    assert.equal(convertLabel.textContent, '\u062a\u062d\u0648\u064a\u0644 \u0625\u0644\u0649 \u0642\u0627\u0626\u0645\u0629 \u0645\u0647\u0627\u0645');
    App.closeModal('modal-view-braindump');

    // 2. 6-color picker role="radiogroup", 6 role="radio" buttons, aria-checked, EN & AR labels, dot update, mobile/dark no stripe
    assert.equal(picker.getAttribute('role'), 'radiogroup');
    const dots = picker.querySelectorAll('.color-dot');
    assert.equal(dots.length, 6);
    const expectedColors = ['#FFF9C4', '#B3E5FC', '#C8E6C9', '#F8BBD0', '#E1BEE7', '#FFE0B2'];
    assert.equal(dots.map((d) => d.dataset.color).join(','), expectedColors.join(','));
    dots.forEach((d) => assert.equal(d.getAttribute('role'), 'radio'));

    // AR aria-labels after translateDOM
    I18n.translateDOM(modal);
    assert.equal(dots[0].getAttribute('aria-label'), '\u0623\u0635\u0641\u0631');
    assert.equal(dots[1].getAttribute('aria-label'), '\u0623\u0632\u0631\u0642');
    assert.equal(dots[5].getAttribute('aria-label'), '\u0628\u0631\u062a\u0642\u0627\u0644\u064a');

    // EN aria-labels
    I18n.setLocale('en', false);
    I18n.translateDOM(modal);
    assert.equal(dots[0].getAttribute('aria-label'), 'Yellow');
    assert.equal(dots[1].getAttribute('aria-label'), 'Blue');
    assert.equal(dots[2].getAttribute('aria-label'), 'Green');
    assert.equal(dots[3].getAttribute('aria-label'), 'Pink');
    assert.equal(dots[4].getAttribute('aria-label'), 'Purple');
    assert.equal(dots[5].getAttribute('aria-label'), 'Orange');

    // Select Pink on mobile
    BrainDump.openNewThoughtModal('checklist');
    const moreActionsBtn = doc.getElementById('note-more-actions-btn');
    const actionsSheet = doc.getElementById('note-actions-sheet');
    assert.equal(moreActionsBtn.getAttribute('aria-expanded'), 'false');
    moreActionsBtn.click();
    assert.equal(moreActionsBtn.getAttribute('aria-expanded'), 'true');
    assert.equal(actionsSheet.classList.contains('open'), true);
    h.dispatchKey('Escape');
    assert.equal(actionsSheet.classList.contains('open'), false, 'Escape closes actions sheet first');
    assert.equal(modal.classList.contains('active'), true, 'Escape on actions sheet keeps note modal open');

    moreActionsBtn.click();
    assert.equal(actionsSheet.classList.contains('open'), true);
    dots[3].click();
    assert.equal(modal.dataset.color, '#F8BBD0');
    assert.equal(colorDot.style.backgroundColor, '#F8BBD0');
    assert.equal(dots[3].getAttribute('aria-checked'), 'true');
    assert.equal(dots[0].getAttribute('aria-checked'), 'false');
    assert.equal(modal.dataset.dirty, 'true');
    assert.equal(modalContent.style.borderLeft, 'none', 'Mobile sheet must not apply borderLeft stripe');
    assert.equal(modalContent.style.backgroundColor, 'var(--bg-secondary)', 'Mobile sheet must use var(--bg-secondary)');

    // Dark theme on desktop also removes borderLeft stripe
    h.window.innerWidth = 1024;
    doc.body.dataset.theme = 'dark';
    dots[4].click();
    assert.equal(modalContent.style.borderLeft, 'none', 'Dark mode must not apply borderLeft stripe');
    assert.equal(modalContent.style.backgroundColor, 'var(--bg-secondary)', 'Dark mode must use var(--bg-secondary)');

    // 3. Reorder toggle (#modal-toggle-reorder-btn) toggles .reorder-mode
    const reorderBtn = doc.getElementById('modal-toggle-reorder-btn');
    assert.ok(reorderBtn, 'Checklist pane must render #modal-toggle-reorder-btn');
    assert.equal(modal.classList.contains('reorder-mode'), false);
    assert.equal(reorderBtn.getAttribute('aria-pressed'), 'false');

    reorderBtn.click();
    assert.equal(modal.classList.contains('reorder-mode'), true);
    assert.equal(reorderBtn.getAttribute('aria-pressed'), 'true');

    reorderBtn.click();
    assert.equal(modal.classList.contains('reorder-mode'), false);
    assert.equal(reorderBtn.getAttribute('aria-pressed'), 'false');

    // 4. Add item (#modal-add-checklist-item) sits after items list, appends at end, and focuses new item input
    const chkContainer = doc.getElementById('view-braindump-checklist-container');
    const itemsList = chkContainer.querySelector('.braindump-checklist-items-list');
    const addItemBtn = doc.getElementById('modal-add-checklist-item');
    assert.ok(itemsList && addItemBtn);
    assert.equal(addItemBtn.previousElementSibling, itemsList, '#modal-add-checklist-item must appear at end after items list');

    const beforeInputs = chkContainer.querySelectorAll('.checklist-item-input');
    beforeInputs[0].value = 'Alpha';
    beforeInputs[0].dispatchEvent({ type: 'input', bubbles: true });

    addItemBtn.click();
    h.flushTimers();
    const afterInputs = chkContainer.querySelectorAll('.checklist-item-input');
    assert.equal(afterInputs.length, beforeInputs.length + 1);
    assert.equal(afterInputs[0].value, 'Alpha');
    assert.equal(afterInputs[afterInputs.length - 1].value, '');
    assert.equal(doc.activeElement, afterInputs[afterInputs.length - 1], 'Add item must focus newly appended input');

    // Pressing Enter in item input appends & focuses
    afterInputs[afterInputs.length - 1].dispatchEvent({ type: 'keydown', key: 'Enter', bubbles: true });
    h.flushTimers();
    const enterInputs = chkContainer.querySelectorAll('.checklist-item-input');
    assert.equal(enterInputs.length, afterInputs.length + 1);
    assert.equal(doc.activeElement, enterInputs[enterInputs.length - 1]);

    // 5. BrainDump.openForm returns early on mobile
    h.window.innerWidth = 390;
    BrainDump.openForm();
    assert.equal(doc.getElementById('thought-title'), null, 'openForm must be disabled on mobile <= 768px');
  } finally {
    h.cleanup();
  }
});

// ============================================================================
// BATCH C + PR #48-#50 LEFTOVER BEHAVIORAL TESTS
// ============================================================================

test('Batch C P0-10: MobileNav.handleFabClick() opens Journal, Calendar, and Progress forms with focus({ preventScroll: true }) and scrollIntoView', () => {
  const h = createAppHarness({
    innerWidth: 390,
    extraModules: ['js/journal.js', 'js/calendar.js', 'js/progress.js']
  });
  try {
    const { App, MobileNav } = h.window;
    const doc = h.document;
    const fab = doc.getElementById('mobile-fab');

    // 1. Journal -> #new-entry-btn -> #journal-title
    App.navigate('journal');
    assert.equal(doc.body.classList.contains('form-open'), false);
    assert.equal(fab.classList.contains('hidden'), false);

    MobileNav.handleFabClick();
    const journalTitle = doc.getElementById('journal-title');
    assert.ok(journalTitle, 'FAB on journal must click #new-entry-btn and render #journal-title');
    assert.equal(doc.activeElement, journalTitle);
    assert.equal(journalTitle._lastFocusOpts && journalTitle._lastFocusOpts.preventScroll, true);
    assert.equal(journalTitle._lastScrollIntoViewOpts && journalTitle._lastScrollIntoViewOpts.block, 'start');
    assert.equal(journalTitle._lastScrollIntoViewOpts && journalTitle._lastScrollIntoViewOpts.behavior, 'smooth');
    assert.equal(doc.body.classList.contains('form-open'), true);
    assert.equal(fab.classList.contains('hidden'), true);

    // Reduced motion passes behavior: 'auto'
    doc.getElementById('cancel-entry').click();
    assert.equal(doc.body.classList.contains('form-open'), false);
    assert.equal(fab.classList.contains('hidden'), false);

    doc.documentElement.dataset.reducedMotion = 'true';
    MobileNav.handleFabClick();
    const reducedJournalTitle = doc.getElementById('journal-title');
    assert.equal(reducedJournalTitle._lastScrollIntoViewOpts && reducedJournalTitle._lastScrollIntoViewOpts.block, 'start');
    assert.equal(reducedJournalTitle._lastScrollIntoViewOpts && reducedJournalTitle._lastScrollIntoViewOpts.behavior, 'auto');
    doc.getElementById('cancel-entry').click();
    delete doc.documentElement.dataset.reducedMotion;

    // 2. Calendar -> #add-event-btn -> #event-form-panel & #ev-title
    App.navigate('calendar');
    const eventPanel = doc.getElementById('event-form-panel');
    assert.equal(eventPanel.style.display, 'none');
    assert.equal(doc.body.classList.contains('form-open'), false);

    MobileNav.handleFabClick();
    const evTitle = doc.getElementById('ev-title');
    assert.equal(eventPanel.style.display, 'block', 'FAB on calendar must open #event-form-panel');
    assert.equal(doc.activeElement, evTitle);
    assert.equal(evTitle._lastFocusOpts && evTitle._lastFocusOpts.preventScroll, true);
    assert.equal(eventPanel._lastScrollIntoViewOpts && eventPanel._lastScrollIntoViewOpts.block, 'start');
    assert.equal(eventPanel._lastScrollIntoViewOpts && eventPanel._lastScrollIntoViewOpts.behavior, 'smooth');
    assert.equal(doc.body.classList.contains('form-open'), true);
    assert.equal(fab.classList.contains('hidden'), true);

    doc.getElementById('cancel-event').click();
    assert.equal(eventPanel.style.display, 'none');
    assert.equal(doc.body.classList.contains('form-open'), false);
    assert.equal(fab.classList.contains('hidden'), false);

    // 3. Progress -> #add-habit-btn -> #habit-form-panel & #habit-name
    App.navigate('progress');
    const habitPanel = doc.getElementById('habit-form-panel');
    assert.equal(habitPanel.style.display, 'none');
    assert.equal(doc.body.classList.contains('form-open'), false);

    MobileNav.handleFabClick();
    const habitName = doc.getElementById('habit-name');
    assert.equal(habitPanel.style.display, 'block', 'FAB on progress must open #habit-form-panel');
    assert.equal(doc.activeElement, habitName);
    assert.equal(habitName._lastFocusOpts && habitName._lastFocusOpts.preventScroll, true);
    assert.equal(habitPanel._lastScrollIntoViewOpts && habitPanel._lastScrollIntoViewOpts.block, 'start');
    assert.equal(habitPanel._lastScrollIntoViewOpts && habitPanel._lastScrollIntoViewOpts.behavior, 'smooth');
    assert.equal(doc.body.classList.contains('form-open'), true);
    assert.equal(fab.classList.contains('hidden'), true);

    doc.getElementById('cancel-habit').click();
    assert.equal(habitPanel.style.display, 'none');
    assert.equal(doc.body.classList.contains('form-open'), false);
    assert.equal(fab.classList.contains('hidden'), false);
  } finally {
    h.cleanup();
  }
});

test('Batch C P1-09: syncFormOpen() tracks inline forms on body.form-open and #mobile-ask-notes-btn opens Ask My Notes via openLayer and restores focus', () => {
  const h = createAppHarness({ innerWidth: 390 });
  try {
    const { App, MobileNav } = h.window;
    const doc = h.document;
    const fab = doc.getElementById('mobile-fab');
    const tasksSection = doc.getElementById('section-tasks');
    const mobileAskBtn = doc.getElementById('mobile-ask-notes-btn');
    const askModal = doc.getElementById('ask-notes-modal');

    // 1. syncFormOpen() sets body.form-open and hides FAB when an inline form opens, then restores on close
    App.navigate('tasks');
    assert.equal(MobileNav.syncFormOpen('tasks'), false);
    assert.equal(doc.body.classList.contains('form-open'), false);
    assert.equal(fab.classList.contains('hidden'), false);

    const taskTitle = doc.createElement('input');
    taskTitle.id = 'task-title';
    taskTitle.type = 'text';
    tasksSection.appendChild(taskTitle);
    taskTitle.focus();

    assert.equal(MobileNav.syncFormOpen('tasks'), true);
    assert.equal(doc.body.classList.contains('form-open'), true);
    assert.equal(fab.classList.contains('hidden'), true);

    taskTitle.remove();
    assert.equal(MobileNav.syncFormOpen('tasks'), false);
    assert.equal(doc.body.classList.contains('form-open'), false);
    assert.equal(fab.classList.contains('hidden'), false);

    // 2. #mobile-ask-notes-btn opens Ask My Notes via openLayer('ask-notes') and restores focus on Escape/close/Back
    App.navigate('braindump');
    assert.ok(mobileAskBtn, '#mobile-ask-notes-btn must exist in DOM');
    const cursorBeforeAsk = h.history.cursor;

    mobileAskBtn.click();
    assert.equal(askModal.classList.contains('active'), true);
    assert.equal(askModal.getAttribute('aria-hidden'), 'false');
    assert.equal(App.getLayers().map((l) => l.id).join(','), 'ask-notes');
    assert.equal(doc.activeElement.id, 'ask-notes-input');
    assert.equal(h.history.cursor, cursorBeforeAsk + 1);

    h.dispatchKey('Escape');
    assert.equal(askModal.classList.contains('active'), false);
    assert.equal(askModal.getAttribute('aria-hidden'), 'true');
    assert.equal(App.getLayers().length, 0);
    assert.equal(h.history.cursor, cursorBeforeAsk);
    assert.equal(doc.activeElement, mobileAskBtn, 'Escape must restore focus to #mobile-ask-notes-btn');

    mobileAskBtn.click();
    assert.equal(askModal.classList.contains('active'), true);
    doc.getElementById('close-ask-notes').click();
    assert.equal(askModal.classList.contains('active'), false);
    assert.equal(doc.activeElement, mobileAskBtn, 'Close button must restore focus to #mobile-ask-notes-btn');

    mobileAskBtn.click();
    assert.equal(askModal.classList.contains('active'), true);
    h.history.back();
    assert.equal(askModal.classList.contains('active'), false);
    assert.equal(doc.activeElement, mobileAskBtn, 'History Back must restore focus to #mobile-ask-notes-btn');
  } finally {
    h.cleanup();
  }
});

test('Batch C P1-08: App.showToast enforces status live region, caps at 2 visible toasts, sets body.toast-visible and --toast-stack-h, and never logs message text', () => {
  const h = createAppHarness({ innerWidth: 390 });
  try {
    const { App } = h.window;
    const doc = h.document;
    const container = doc.getElementById('toast-container');

    container.removeAttribute('role');
    container.removeAttribute('aria-live');
    Object.defineProperty(container, 'offsetHeight', {
      get: () => container.querySelectorAll('.toast').length * 56,
      configurable: true
    });

    App.showToast('Private alpha content', 'info');
    assert.equal(container.getAttribute('role'), 'status');
    assert.equal(container.getAttribute('aria-live'), 'polite');
    assert.equal(container.querySelectorAll('.toast').length, 1);
    assert.equal(doc.body.classList.contains('toast-visible'), true);
    assert.equal(doc.documentElement.style.getPropertyValue('--toast-stack-h'), '68px');

    App.showToast('Private beta content', 'success');
    App.showToast('Private gamma content', 'warning');

    const visibleToasts = container.querySelectorAll('.toast');
    assert.equal(visibleToasts.length, 2, 'Toast container must cap visible toasts at 2');
    assert.deepEqual(
      visibleToasts.map((el) => el.textContent),
      ['Private beta content', 'Private gamma content'],
      'Oldest toast must be evicted when exceeding cap of 2'
    );
    assert.equal(doc.body.classList.contains('toast-visible'), true);
    assert.equal(doc.documentElement.style.getPropertyValue('--toast-stack-h'), '124px');

    const logged = JSON.stringify(h.consoleLogs);
    assert.equal(/Private|alpha|beta|gamma/.test(logged), false, 'App.showToast must never log toast message text');
    const appSrc = readRel('js/app.js');
    const showToastMatch = appSrc.match(/function showToast\([\s\S]*?\n  \}/);
    assert.ok(showToastMatch, 'showToast function must exist in js/app.js');
    assert.equal(/console\./.test(showToastMatch[0]), false, 'showToast must contain zero console calls');

    h.flushTimers();
    assert.equal(container.querySelectorAll('.toast').length, 0);
    assert.equal(doc.body.classList.contains('toast-visible'), false);
    assert.equal(doc.documentElement.style.getPropertyValue('--toast-stack-h'), '0px');

    // RTL adds .toast-rtl and clears cleanly
    doc.documentElement.setAttribute('dir', 'rtl');
    App.showToast('RTL check', 'info');
    assert.equal(container.classList.contains('toast-inline-start'), true);
    assert.equal(container.classList.contains('toast-rtl'), true);
    assert.equal(container.querySelector('.toast').classList.contains('toast-rtl'), true);
    h.flushTimers();
    assert.equal(doc.body.classList.contains('toast-visible'), false);
    assert.equal(doc.documentElement.style.getPropertyValue('--toast-stack-h'), '0px');
  } finally {
    h.cleanup();
  }
});

test('PR #48-#50 Leftover #2: note.save and note.color_label exist in all 4 i18n catalogs and bind to #modal-save-braindump and #note-color-picker', () => {
  const enJson = JSON.parse(readRel('locales/en.json'));
  const arJson = JSON.parse(readRel('locales/ar.json'));
  const h = createAppHarness({ innerWidth: 390 });
  try {
    const { I18n } = h.window;
    const doc = h.document;

    for (const [key, enVal] of [['note.save', 'Save'], ['note.color_label', 'Note color']]) {
      assert.equal(enJson[key], enVal, `locales/en.json ${key}`);
      assert.equal(I18n.locales.en[key], enVal, `js/i18n.js EN ${key}`);
      assert.ok(arJson[key] && /[\u0600-\u06FF]/.test(arJson[key]), `locales/ar.json ${key} must have Arabic text`);
      assert.equal(I18n.locales.ar[key], arJson[key], `js/i18n.js AR ${key} must match locales/ar.json`);
    }

    const modal = doc.getElementById('modal-view-braindump');
    const saveBtn = doc.getElementById('modal-save-braindump');
    const colorPicker = doc.getElementById('note-color-picker');
    assert.equal(saveBtn.getAttribute('data-i18n'), 'note.save');
    assert.equal(colorPicker.getAttribute('data-i18n-aria'), 'note.color_label');

    I18n.setLocale('ar', false);
    I18n.translateDOM(modal);
    assert.equal(saveBtn.textContent, arJson['note.save']);
    assert.equal(colorPicker.getAttribute('aria-label'), arJson['note.color_label']);

    I18n.setLocale('en', false);
    I18n.translateDOM(modal);
    assert.equal(saveBtn.textContent, 'Save');
    assert.equal(colorPicker.getAttribute('aria-label'), 'Note color');
  } finally {
    h.cleanup();
  }
});

test('PR #48-#50 Leftovers #3, #5, #6: BrainDump.render() schedules masonry post-Lucide, resize closes card menu via App.closeLayer, and Tab closes without preventDefault or focus yank', () => {
  const h = createAppHarness({
    withRAF: true,
    innerWidth: 390,
    storageSeed: {
      mj_braindump: [
        { id: 'n1', title: 'One', text: 'first', color: '#FFF9C4', pinned: false, archived: false, createdAt: '2026-11-26T10:04:00Z', folder: '' },
        { id: 'n2', title: 'Two', text: 'second', color: '#B3E5FC', pinned: false, archived: false, createdAt: '2026-11-26T10:03:00Z', folder: '' },
        { id: 'n3', title: 'Three', text: 'third', color: '#C8E6C9', pinned: false, archived: false, createdAt: '2026-11-26T10:02:00Z', folder: '' },
        { id: 'n4', title: 'Four', text: 'fourth', color: '#F8BBD0', pinned: false, archived: false, createdAt: '2026-11-26T10:01:00Z', folder: '' }
      ]
    }
  });
  try {
    const { App, BrainDump } = h.window;
    const doc = h.document;
    const section = doc.getElementById('section-braindump');

    App.navigate('braindump');
    h.flushRAF();

    // Leftover #3: render() calls scheduleMasonry() after lucide.createIcons()
    const trace = [];
    const postLucideHeights = [180, 60, 120, 60];
    const origRaf = h.window.requestAnimationFrame;
    h.window.requestAnimationFrame = (fn) => {
      trace.push('raf');
      return origRaf(fn);
    };
    h.window.lucide.createIcons = () => {
      trace.push('createIcons');
      const cards = section.querySelectorAll('.braindump-card');
      cards.sort((a, b) => Number(a.getAttribute('data-masonry-index')) - Number(b.getAttribute('data-masonry-index')));
      cards.forEach((card, idx) => {
        Object.defineProperty(card, 'offsetHeight', {
          get: () => postLucideHeights[idx],
          configurable: true
        });
      });
    };

    BrainDump.render();
    assert.deepEqual(trace, ['createIcons', 'raf'], 'BrainDump.render() must call scheduleMasonry() after lucide.createIcons()');

    const readCols = () => section.querySelectorAll('.braindump-masonry-col').map((col) =>
      col.querySelectorAll('.braindump-card').map((c) => Number(c.getAttribute('data-masonry-index')))
    );
    assert.deepEqual(readCols(), [[0, 2], [1, 3]], 'Before post-Lucide RAF, zero-height cards alternate across columns');

    h.flushRAF();
    assert.deepEqual(readCols(), [[0, 3], [1, 2]], 'Post-Lucide RAF rebalances masonry using updated card heights');

    // Leftover #5: window resize closes open .card-actions-menu via App.closeLayer
    const moreBtn = section.querySelector('.card-more-btn');
    const cardMenu = moreBtn.parentElement.querySelector('.card-actions-menu');
    moreBtn.click();
    assert.equal(cardMenu.hidden, false);
    assert.equal(App.hasLayer('note-card-menu'), true);

    const closeLayerCalls = [];
    const origCloseLayer = App.closeLayer;
    App.closeLayer = (id, opts) => {
      closeLayerCalls.push(id);
      return origCloseLayer(id, opts);
    };

    h.window.dispatchEvent({ type: 'resize' });
    assert.deepEqual(closeLayerCalls, ['note-card-menu'], 'Window resize must close open card menu via App.closeLayer');
    assert.equal(cardMenu.hidden, true);
    assert.equal(App.hasLayer('note-card-menu'), false);
    assert.equal(moreBtn.getAttribute('aria-expanded'), 'false');

    h.window.dispatchEvent({ type: 'resize' });
    assert.deepEqual(closeLayerCalls, ['note-card-menu'], 'Resize with no open menu must not call App.closeLayer');

    // Batch D Leftover #4: Tab calls e.preventDefault(), closes card menu without pulling focus to .card-more-btn or leaving it on hidden menuitem, and advances focus to next focusable element
    section.querySelectorAll('.card-action-icon').forEach((el) => { el.style.display = 'none'; });
    const nextSiblingBtn = doc.createElement('button');
    nextSiblingBtn.type = 'button';
    nextSiblingBtn.className = 'test-next-focusable';
    moreBtn.parentElement.appendChild(nextSiblingBtn);

    let moreFocusCalls = 0;
    const origMoreFocus = moreBtn.focus.bind(moreBtn);
    moreBtn.focus = (opts) => {
      moreFocusCalls++;
      return origMoreFocus(opts);
    };

    moreBtn.click();
    h.flushTimers();
    const firstMenuItem = cardMenu.querySelector('[role="menuitem"]');
    assert.equal(doc.activeElement, firstMenuItem);

    const tabNotPrevented = firstMenuItem.dispatchEvent({ type: 'keydown', key: 'Tab', bubbles: true });
    assert.equal(tabNotPrevented, false, 'Tab on card menu must call e.preventDefault()');
    assert.equal(cardMenu.hidden, true);
    assert.equal(App.hasLayer('note-card-menu'), false);
    assert.equal(moreFocusCalls, 0, 'Tab must not pull focus back to .card-more-btn');
    assert.notEqual(doc.activeElement, firstMenuItem, 'Tab must not leave focus on hidden menuitem');
    assert.equal(doc.activeElement, nextSiblingBtn, 'Tab must advance focus to next focusable element after .card-more-btn');
    nextSiblingBtn.remove();

    // Contrast: Escape still calls preventDefault() and restores focus to .card-more-btn
    moreBtn.click();
    h.flushTimers();
    assert.equal(doc.activeElement, firstMenuItem);
    const escNotPrevented = firstMenuItem.dispatchEvent({ type: 'keydown', key: 'Escape', bubbles: true });
    assert.equal(escNotPrevented, false, 'Escape on card menu must still call e.preventDefault()');
    assert.equal(cardMenu.hidden, true);
    assert.equal(moreFocusCalls, 1, 'Escape must still restore focus to .card-more-btn');
  } finally {
    h.cleanup();
  }
});

// ============================================================================
// BATCH B STRUCTURE, CSS CASCADE, MOBILE GEOMETRY, MANIFEST, I18N, SW, EMOJIS
// ============================================================================

test('Batch B structure: index.html viewport, note sheet hierarchy, checklist container, and AndroidManifest', () => {
  const { document: doc } = createFakeDOM(INDEX_HTML);

  // Viewport meta
  const viewportMeta = doc.querySelector('meta[name="viewport"]');
  assert.ok(viewportMeta, 'index.html must include viewport meta');
  const vpContent = viewportMeta.getAttribute('content');
  assert.ok(vpContent.includes('viewport-fit=cover'), 'viewport meta must include viewport-fit=cover');
  assert.ok(vpContent.includes('interactive-widget=resizes-content'), 'viewport meta must include interactive-widget=resizes-content');

  // Note modal structure
  const modal = doc.getElementById('modal-view-braindump');
  const content = modal.querySelector('.braindump-view-modal-content');
  const header = content.querySelector('.modal-header');
  const body = content.querySelector('.modal-body');
  const footer = content.querySelector('.note-sheet-footer');
  const actionsSheet = doc.getElementById('note-actions-sheet');

  assert.ok(header && body && footer && actionsSheet);
  assert.equal(doc.querySelector('.note-modal-actions-row'), null, '.note-modal-actions-row must be replaced by .note-sheet-footer');

  // Color dot and date inside header
  const dot = header.querySelector('#view-braindump-color-dot');
  const dateEl = header.querySelector('#view-braindump-date');
  const titleEl = header.querySelector('#view-braindump-title');
  assert.ok(dot, 'Color dot must be in .modal-header');
  assert.equal(dot.getAttribute('aria-hidden'), 'true');
  assert.ok(dateEl, 'Date element must be in .modal-header');
  assert.equal(titleEl.getAttribute('data-i18n-aria'), 'braindump.note_title_aria');

  // Checklist container has NO inline min-height / max-height
  const chkContainer = doc.getElementById('view-braindump-checklist-container');
  const chkStyle = chkContainer.getAttribute('style') || '';
  assert.doesNotMatch(chkStyle, /min-height\s*:/i, 'Checklist container must not have inline min-height');
  assert.doesNotMatch(chkStyle, /max-height\s*:/i, 'Checklist container must not have inline max-height');

  // Footer is outside .modal-body and last child of .braindump-view-modal-content; related notes stay in body
  assert.equal(body.contains(footer), false, '.note-sheet-footer must be outside .modal-body');
  assert.equal(footer.parentElement, content, '.note-sheet-footer must be a direct child of .braindump-view-modal-content');
  assert.equal(content.children[content.children.length - 1], footer, '.note-sheet-footer must be last child');
  assert.ok(body.contains(doc.getElementById('view-braindump-related')), 'Related notes must stay inside .modal-body');

  // Actions sheet inside modal-content with color picker & actions
  assert.ok(content.contains(actionsSheet), '#note-actions-sheet must live inside .braindump-view-modal-content');
  assert.ok(actionsSheet.contains(doc.getElementById('note-color-picker')));
  assert.ok(actionsSheet.contains(doc.getElementById('modal-convert-type-btn')));
  assert.ok(actionsSheet.contains(doc.getElementById('modal-export-md-braindump')));
  assert.ok(actionsSheet.contains(doc.getElementById('modal-share-braindump')));
  assert.ok(footer.contains(doc.getElementById('note-more-actions-btn')));
  assert.ok(footer.contains(doc.getElementById('modal-save-braindump')));

  // AndroidManifest.xml windowSoftInputMode="adjustResize"
  const manifest = readRel('android/app/src/main/AndroidManifest.xml');
  assert.match(manifest, /android:windowSoftInputMode\s*=\s*"adjustResize"/, 'AndroidManifest.xml must set adjustResize');
});

test('Batch B CSS & Geometry: mobile.css rules, RTL logical props, 390px checklist input width >= 240px, and single reduced-motion rule', () => {
  const mobileCss = readRel('css/mobile.css');
  const componentsCss = readRel('css/components.css');
  const layoutCss = readRel('css/layout.css');

  // Strictly inside @media (max-width: 768px)
  const noComments = mobileCss.replace(/\/\*[\s\S]*?\*\//g, '').trim();
  assert.match(noComments, /^@media\s*\(\s*max-width:\s*768px\s*\)\s*\{/);
  let depth = 0;
  let closedAt = -1;
  for (let i = 0; i < noComments.length; i++) {
    if (noComments[i] === '{') depth++;
    else if (noComments[i] === '}') {
      depth--;
      if (depth === 0) {
        closedAt = i;
        break;
      }
    }
  }
  assert.equal(depth, 0);
  assert.equal(noComments.slice(closedAt + 1).trim(), '');

  // Sheet height --vvh / 100dvh, zero border-left / padding-bottom
  assert.match(mobileCss, /height:\s*var\(--vvh,\s*100dvh\)\s*!important/);
  assert.match(mobileCss, /max-height:\s*var\(--vvh,\s*100dvh\)\s*!important/);
  assert.match(mobileCss, /padding-bottom:\s*0\s*!important/);
  assert.match(mobileCss, /border-left:\s*none\s*!important/);
  assert.match(mobileCss, /border-inline-start:\s*none\s*!important/);

  // Footer & keyboard inset
  assert.match(mobileCss, /\.note-sheet-footer\s*\{[^}]*flex:\s*0\s+0\s+auto/m);
  assert.match(mobileCss, /\.note-sheet-footer\s*\{[^}]*min-height:\s*56px/m);
  assert.match(mobileCss, /\.note-sheet-footer\s*\{[^}]*safe-area-inset-bottom/m);
  assert.match(mobileCss, /\.note-sheet-footer\s*\{[^}]*background:\s*var\(--bg-secondary\)/m);
  assert.match(mobileCss, /\.kb-open\s+\.note-sheet-footer\s*\{[^}]*padding-bottom:\s*6px/m);

  // Buttons & close targets
  assert.match(mobileCss, /#modal-save-braindump\s*\{[^}]*height:\s*44px[^}]*min-width:\s*96px[^}]*font-size:\s*15px/ms);
  assert.match(mobileCss, /#modal-view-braindump\s+\.modal-close\s*\{[^}]*width:\s*44px[^}]*height:\s*44px/ms);
  assert.match(mobileCss, /#note-more-actions-btn\s*\{[^}]*width:\s*44px[^}]*height:\s*44px/ms);

  // Checklist flex fill, 44px checkboxes, hidden move buttons until .reorder-mode, 48px add button
  assert.match(mobileCss, /#modal-view-braindump\s+#view-braindump-checklist-container\s*\{[^}]*flex:\s*1\s+1\s+auto\s*!important[^}]*min-height:\s*0\s*!important[^}]*max-height:\s*none\s*!important/ms);
  assert.match(mobileCss, /#modal-view-braindump\s+\.checklist-item-check\s*\{[^}]*width:\s*44px\s*!important[^}]*height:\s*44px\s*!important/ms);
  assert.match(mobileCss, /#modal-view-braindump\s+\.move-item-up-btn[\s\S]*?display:\s*none\s*!important/m);
  assert.match(mobileCss, /#modal-view-braindump\.reorder-mode\s+\.move-item-up-btn[\s\S]*?display:\s*inline-flex\s*!important/m);
  assert.match(mobileCss, /#modal-view-braindump\s+\.checklist-add-item\s*\{[^}]*width:\s*100%[^}]*min-height:\s*48px/ms);

  // Computed horizontal checklist input width math at 390px viewport
  const bodyPadMatch = mobileCss.match(/#modal-view-braindump\s+\.modal-body\s*\{[^}]*padding:\s*0\s+([0-9.]+)rem/m);
  const chkPadMatch = mobileCss.match(/#modal-view-braindump\s+#view-braindump-checklist-container\s*\{[^}]*padding:\s*[0-9.]+rem\s+([0-9.]+)rem/m);
  const rowGapMatch = mobileCss.match(/#modal-view-braindump\s+\.braindump-checklist-item\s*\{[^}]*gap:\s*([0-9.]+)rem/m);
  assert.ok(bodyPadMatch && chkPadMatch && rowGapMatch);
  const bodyHorizontalPx = parseFloat(bodyPadMatch[1]) * 16 * 2; // 0.75rem * 2 = 24px
  const chkHorizontalPx = parseFloat(chkPadMatch[1]) * 16 * 2; // 0.25rem * 2 = 8px
  const rowGapPx = parseFloat(rowGapMatch[1]) * 16; // 0.25rem = 4px
  const checkboxPx = 44;
  const deleteBtnPx = 44; // .btn-icon min-width 44px; move buttons hidden by default
  const inputWidthAt390 = 390 - bodyHorizontalPx - chkHorizontalPx - checkboxPx - deleteBtnPx - (rowGapPx * 2);
  assert.ok(inputWidthAt390 >= 240, `Computed checklist input width at 390px (${inputWidthAt390}px) must be >= 240px`);

  // RTL logical properties & create menu rules
  assert.match(componentsCss, /\.note-sheet-footer-actions\s*\{[^}]*margin-inline-start:\s*auto/m);
  assert.match(mobileCss, /\.mobile-create-menu\s*\{[^}]*inset-inline-end/m);
  assert.match(mobileCss, /#note-actions-sheet\s*\{[^}]*inset-inline-end/m);
  assert.match(mobileCss, /#add-checklist-btn[\s\S]*?display:\s*none\s*!important/m);
  assert.match(mobileCss, /#toggle-form-btn/);
  assert.match(mobileCss, /#add-task-btn/);
  assert.match(mobileCss, /#add-goal-btn/);
  assert.match(mobileCss, /\.braindump-quick-add-card/);

  // Global tap highlight & no duplicate prefers-reduced-motion rule
  assert.match(layoutCss, /-webkit-tap-highlight-color:\s*transparent/);
  assert.equal(
    (mobileCss.match(/@media\s*\(\s*prefers-reduced-motion:\s*reduce\s*\)/g) || []).length,
    0,
    'css/mobile.css must not add a duplicate prefers-reduced-motion rule'
  );
  const cssFiles = fs.readdirSync(path.join(ROOT, 'css')).filter((f) => f.endsWith('.css'));
  let reducedMotionCount = 0;
  for (const f of cssFiles) {
    const src = readRel(path.join('css', f));
    const matches = src.match(/@media\s*\(\s*prefers-reduced-motion:\s*reduce\s*\)/g);
    if (matches) reducedMotionCount += matches.length;
  }
  assert.equal(reducedMotionCount, 3, 'Pre-existing prefers-reduced-motion rules in css/components.css must not be duplicated');
});

test('Batch A+B+C+D i18n parity, sw.js CACHE_NAME v89, pre-caching, and zero emojis', () => {
  const enJson = JSON.parse(readRel('locales/en.json'));
  const arJson = JSON.parse(readRel('locales/ar.json'));
  const i18nSrc = readRel('js/i18n.js');

  // Execute js/i18n.js in lightweight VM to verify live EN & AR dictionaries directly
  const sandbox = { window: {}, document: undefined, localStorage: undefined, navigator: undefined };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(i18nSrc, sandbox);
  const I18n = sandbox.I18n;

  const requiredKeys = [
    'mobile.new_note',
    'mobile.new_list',
    'mobile.new_task',
    'mobile.new_goal',
    'mobile.new_habit',
    'mobile.create_menu_aria',
    'mobile.close_menu',
    'search.placeholder_mobile',
    'progress.log_today',
    'progress.logged_today',
    'cards.open_note',
    'cards.open_task',
    'cards.open_goal',
    'braindump.add_item',
    'braindump.convert_to_note',
    'braindump.convert_to_checklist',
    'braindump.more_actions',
    'braindump.note_title_aria',
    'braindump.saved',
    'braindump.reorder',
    'braindump.color_yellow',
    'braindump.color_blue',
    'braindump.color_green',
    'braindump.color_pink',
    'braindump.color_purple',
    'braindump.color_orange',
    'note.save',
    'note.color_label'
  ];

  for (const key of requiredKeys) {
    assert.ok(enJson[key] && enJson[key].trim().length > 0, `locales/en.json missing ${key}`);
    assert.ok(arJson[key] && arJson[key].trim().length > 0, `locales/ar.json missing ${key}`);
    assert.equal(I18n.locales.en[key], enJson[key], `js/i18n.js EN mismatch for ${key}`);
    assert.equal(I18n.locales.ar[key], arJson[key], `js/i18n.js AR mismatch for ${key}`);
    assert.ok(/[\u0600-\u06FF]/.test(arJson[key]), `AR translation for ${key} must contain Arabic script`);
  }

  // sw.js CACHE_NAME is bumped to my-journey-v101 and all scripts in index.html are precached
  const swSrc = readRel('sw.js');
  const cacheMatch = swSrc.match(/const\s+CACHE_NAME\s*=\s*['"]([^'"]+)['"]/);
  assert.ok(cacheMatch, 'sw.js must define CACHE_NAME');
  assert.equal(cacheMatch[1], 'my-journey-v101', 'sw.js CACHE_NAME must be my-journey-v101');

  const scriptTags = [...INDEX_HTML.matchAll(/<script\s+src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  assert.ok(scriptTags.length > 0);
  for (const src of scriptTags) {
    assert.ok(swSrc.includes(`'./${src}'`), `sw.js ASSETS must precache ${src}`);
  }

  // package.json keeps @capacitor/app
  const pkg = JSON.parse(readRel('package.json'));
  assert.ok(pkg.dependencies && pkg.dependencies['@capacitor/app']);

  // Zero emojis across all app & test files
  const filesToCheck = [
    'js/app.js',
    'js/braindump.js',
    'js/dashboard.js',
    'js/goals.js',
    'js/journal.js',
    'js/mobile-nav.js',
    'js/progress.js',
    'js/reminders.js',
    'js/search.js',
    'js/settings.js',
    'js/settings/notifications.js',
    'js/storage.js',
    'js/tasks.js',
    'js/ai-notes.js',
    'js/i18n.js',
    'locales/en.json',
    'locales/ar.json',
    'css/mobile.css',
    'css/layout.css',
    'css/components.css',
    'index.html',
    'android/app/src/main/AndroidManifest.xml',
    'tests/mobile-polish.test.js',
    'tests/mobile-layout.test.js',
    'tests/reminders.test.js',
    'tests/settings-split.test.js'
  ];

  for (const rel of filesToCheck) {
    const content = readRel(rel);
    assert.equal(EMOJI_REGEX.test(content), false, `${rel} must not contain any emoji characters`);
  }
});

test('Batch D P0-09: Search.syncPlaceholder() switches between mobile short placeholder and desktop full placeholder in EN and AR', () => {
  const h = createAppHarness({ innerWidth: 390 });
  try {
    const { Search, I18n } = h.window;
    const searchInput = h.document.getElementById('search-input');

    // Mobile <= 768px in EN
    assert.equal(searchInput.getAttribute('data-i18n-placeholder'), 'search.placeholder_mobile');
    assert.equal(searchInput.placeholder, 'Search');

    // Mobile <= 768px in AR
    I18n.setLocale('ar', false);
    Search.syncPlaceholder();
    assert.equal(searchInput.placeholder, 'بحث');

    // Desktop > 768px in AR via resize
    h.window.innerWidth = 1024;
    h.window.dispatchEvent({ type: 'resize' });
    assert.equal(searchInput.getAttribute('data-i18n-placeholder'), 'search.placeholder');
    assert.equal(searchInput.placeholder, I18n.locales.ar['search.placeholder']);

    // Desktop > 768px in EN
    I18n.setLocale('en', false);
    Search.syncPlaceholder();
    assert.equal(searchInput.placeholder, I18n.locales.en['search.placeholder']);

    // Returning to <= 768px and opening Search restores short placeholder
    h.window.innerWidth = 390;
    h.window.dispatchEvent({ type: 'resize' });
    Search.open();
    assert.equal(searchInput.getAttribute('data-i18n-placeholder'), 'search.placeholder_mobile');
    assert.equal(searchInput.placeholder, 'Search');
  } finally {
    h.cleanup();
  }
});

test('Batch D P1-11: More drawer opens dialog with role/aria-modal, inert behind sidebar, initial focus, Tab/Shift+Tab trap, and restores focus on Escape and Back', () => {
  const h = createAppHarness({ innerWidth: 390 });
  try {
    const { App } = h.window;
    const doc = h.document;
    const sidebar = doc.getElementById('sidebar');
    const mainContent = doc.getElementById('main-content');
    const sidebarToggle = doc.getElementById('sidebar-toggle');
    const moreTab = doc.getElementById('mobile-tab-more');
    const inertIds = [
      'main-content',
      'mobile-header',
      'mobile-tab-bar',
      'mobile-fab',
      'ask-notes-fab',
      'mobile-create-menu',
      'toast-container'
    ];

    // Reveal app chrome and apply mobile sidebar-toggle hiding as in production
    sidebar.style.display = 'flex';
    mainContent.style.display = 'block';
    if (sidebarToggle) sidebarToggle.style.display = 'none';

    const firstFocusable = doc.querySelector('#sidebar-nav .nav-item[data-section="dashboard"]');
    const lastFocusable = doc.getElementById('settings-btn');
    assert.ok(firstFocusable && lastFocusable);

    // 1. Open via #mobile-tab-more
    moreTab.focus();
    moreTab.click();
    assert.equal(sidebar.classList.contains('mobile-open'), true);
    assert.equal(sidebar.getAttribute('role'), 'dialog');
    assert.equal(sidebar.getAttribute('aria-modal'), 'true');
    assert.equal(sidebar.getAttribute('aria-hidden'), 'false');
    assert.equal(App.getLayers().map((l) => l.id).join(','), 'drawer');
    for (const id of inertIds) {
      const el = doc.getElementById(id);
      assert.equal(el.inert, true, `#${id} must have inert = true while drawer is open`);
      assert.equal(el.hasAttribute('inert'), true, `#${id} must have inert attribute while drawer is open`);
    }
    assert.equal(sidebar.contains(doc.activeElement), true, 'Initial focus must land inside #sidebar');
    assert.equal(doc.activeElement, firstFocusable, 'Initial focus must land on first focusable nav item inside #sidebar');

    // 2. Tab / Shift+Tab focus trap inside #sidebar
    lastFocusable.focus();
    const tabFromLast = h.dispatchKey('Tab');
    assert.equal(tabFromLast, false, 'Tab on last item inside #sidebar must preventDefault');
    assert.equal(doc.activeElement, firstFocusable, 'Tab on last item must wrap to first focusable inside #sidebar');

    const shiftTabFromFirst = h.dispatchKey('Tab', { shiftKey: true });
    assert.equal(shiftTabFromFirst, false, 'Shift+Tab on first item inside #sidebar must preventDefault');
    assert.equal(doc.activeElement, lastFocusable, 'Shift+Tab on first item must wrap to last focusable inside #sidebar');

    // 3. Escape closes drawer, clears inert/role/aria-modal, and restores focus to #mobile-tab-more
    h.dispatchKey('Escape');
    assert.equal(sidebar.classList.contains('mobile-open'), false);
    assert.equal(sidebar.hasAttribute('role'), false);
    assert.equal(sidebar.hasAttribute('aria-modal'), false);
    assert.equal(sidebar.hasAttribute('aria-hidden'), false);
    for (const id of inertIds) {
      const el = doc.getElementById(id);
      assert.equal(el.inert, false, `#${id} inert property must be cleared on drawer close`);
      assert.equal(el.hasAttribute('inert'), false, `#${id} inert attribute must be removed on drawer close`);
    }
    assert.equal(doc.activeElement, moreTab, 'Escape must restore focus to #mobile-tab-more');

    // 4. Back closes drawer cleanly and restores focus to #mobile-tab-more
    moreTab.focus();
    moreTab.click();
    assert.equal(sidebar.classList.contains('mobile-open'), true);
    h.history.back();
    assert.equal(sidebar.classList.contains('mobile-open'), false);
    assert.equal(sidebar.hasAttribute('role'), false);
    assert.equal(sidebar.hasAttribute('aria-modal'), false);
    for (const id of inertIds) {
      assert.equal(doc.getElementById(id).inert, false);
    }
    assert.equal(doc.activeElement, moreTab, 'Back must restore focus to #mobile-tab-more');
  } finally {
    h.cleanup();
  }
});

test('Batch D P1-15: AINotes uses .active class motion, focuses #ask-notes-title on touch (hover: none) and #ask-notes-input on pointer, and mobile toasts sit above Ask AI', () => {
  const componentsCss = readRel('css/components.css');
  const mobileCss = readRel('css/mobile.css');

  assert.match(componentsCss, /\.ask-notes-modal\s*\{[^}]*opacity:\s*0;[^}]*visibility:\s*hidden;[^}]*pointer-events:\s*none;/m);
  assert.match(componentsCss, /\.ask-notes-modal\.active\s*\{[^}]*opacity:\s*1;[^}]*visibility:\s*visible;[^}]*pointer-events:\s*auto;[^}]*transform:\s*translateY\(0\);/m);

  const mobileAskZMatch = componentsCss.match(/@media\s*\(max-width:\s*768px\)\s*\{[\s\S]*?\.ask-notes-modal\s*\{[^}]*z-index:\s*(\d+)/m);
  const mobileToastZMatch = mobileCss.match(/\.toast-container,\s*\.toast-container\.toast-inline-start\s*\{[^}]*z-index:\s*(\d+)\s*!important/m);
  assert.ok(mobileAskZMatch && mobileToastZMatch);
  assert.ok(
    Number(mobileToastZMatch[1]) > Number(mobileAskZMatch[1]),
    `Mobile toast z-index (${mobileToastZMatch[1]}) must exceed ask-notes-modal z-index (${mobileAskZMatch[1]})`
  );

  // Touch device (hover: none) -> focuses #ask-notes-title
  const hTouch = createAppHarness({ innerWidth: 390, hoverNone: true });
  try {
    const { AINotes } = hTouch.window;
    const doc = hTouch.document;
    const modal = doc.getElementById('ask-notes-modal');

    AINotes.openDialog();
    assert.equal(modal.classList.contains('active'), true);
    assert.equal(modal.getAttribute('aria-hidden'), 'false');
    assert.equal(modal.style.display, '', 'openDialog must toggle .active class instead of inline style.display');
    assert.equal(doc.activeElement.id, 'ask-notes-title', 'Touch devices must focus #ask-notes-title so virtual keyboard stays closed');
    assert.equal(doc.getElementById('ask-notes-title').getAttribute('tabindex'), '-1');

    doc.getElementById('close-ask-notes').click();
    assert.equal(modal.classList.contains('active'), false);
    assert.equal(modal.getAttribute('aria-hidden'), 'true');
  } finally {
    hTouch.cleanup();
  }

  // Pointer device (hover: hover) -> focuses #ask-notes-input
  const hPointer = createAppHarness({ innerWidth: 1024, hoverNone: false });
  try {
    const { AINotes } = hPointer.window;
    const doc = hPointer.document;
    AINotes.openDialog();
    assert.equal(doc.activeElement.id, 'ask-notes-input', 'Non-touch devices must focus #ask-notes-input');
  } finally {
    hPointer.cleanup();
  }
});

test('Batch D P1-04: Enter and Space activate BrainDump, Dashboard, Task, and Goal cards while ignoring nested control keypresses', () => {
  const h = createAppHarness({
    innerWidth: 390,
    extraModules: ['js/dashboard.js', 'js/tasks.js', 'js/goals.js'],
    storageSeed: {
      mj_braindump: [
        { id: 'bd1', title: 'Alpha Idea', text: '<p>Body text</p>', type: 'note', color: '#FFF9C4', pinned: false, archived: false, createdAt: '2026-11-26T10:00:00Z', folder: '' }
      ],
      mj_tasks: [
        { id: 'tk1', title: 'Task with details', description: 'Detailed steps', priority: 'medium', status: 'todo', createdAt: '2026-11-26T10:00:00Z' },
        { id: 'tk2', title: 'Task without details', description: '', priority: 'low', status: 'todo', createdAt: '2026-11-26T09:00:00Z' }
      ],
      mj_goals: [
        { id: 'gl1', title: 'Read 12 Books', description: 'One per month', pitfalls: 'Busy evenings', category: 'Growth', status: 'active', milestones: [{ id: 'ms1', text: 'Book 1', completed: false }] }
      ]
    }
  });
  try {
    const { App } = h.window;
    const doc = h.document;
    const noteModal = doc.getElementById('modal-view-braindump');

    // 1. BrainDump card Enter / Space and nested button ignore
    App.navigate('braindump');
    const bdCard = doc.querySelector('#section-braindump .braindump-card[data-id="bd1"]');
    assert.ok(bdCard);
    assert.equal(bdCard.getAttribute('role'), 'button');
    assert.equal(bdCard.getAttribute('tabindex'), '0');
    assert.ok(bdCard.getAttribute('aria-label').includes('Alpha Idea'));

    const bdMoreBtn = bdCard.querySelector('.card-more-btn');
    bdMoreBtn.dispatchEvent({ type: 'keydown', key: 'Enter', bubbles: true });
    assert.equal(noteModal.classList.contains('active'), false, 'Nested button Enter must not open note modal');

    const bdEnterRes = bdCard.dispatchEvent({ type: 'keydown', key: 'Enter', bubbles: true });
    assert.equal(bdEnterRes, false, 'Enter on .braindump-card must call e.preventDefault()');
    assert.equal(noteModal.classList.contains('active'), true);
    assert.equal(noteModal.dataset.id, 'bd1');
    h.dispatchKey('Escape');
    assert.equal(noteModal.classList.contains('active'), false);

    const bdSpaceRes = bdCard.dispatchEvent({ type: 'keydown', key: ' ', bubbles: true });
    assert.equal(bdSpaceRes, false, 'Space on .braindump-card must call e.preventDefault()');
    assert.equal(noteModal.classList.contains('active'), true);
    h.dispatchKey('Escape');
    assert.equal(noteModal.classList.contains('active'), false);

    // 2. Dashboard .braindump-card Enter / Space
    App.navigate('dashboard');
    const dashCard = doc.querySelector('#section-dashboard .braindump-card[data-id="bd1"]');
    assert.ok(dashCard);
    assert.equal(dashCard.getAttribute('role'), 'button');
    assert.equal(dashCard.getAttribute('tabindex'), '0');

    const dashEnterRes = dashCard.dispatchEvent({ type: 'keydown', key: 'Enter', bubbles: true });
    assert.equal(dashEnterRes, false);
    assert.equal(noteModal.classList.contains('active'), true);
    h.dispatchKey('Escape');
    assert.equal(noteModal.classList.contains('active'), false);

    const dashSpaceRes = dashCard.dispatchEvent({ type: 'keydown', key: ' ', bubbles: true });
    assert.equal(dashSpaceRes, false);
    assert.equal(noteModal.classList.contains('active'), true);
    h.dispatchKey('Escape');
    assert.equal(noteModal.classList.contains('active'), false);

    // 3. Task item Enter / Space toggles details, ignores nested buttons/inputs, and opens edit form when no details exist
    App.navigate('tasks');
    const taskWithDesc = doc.querySelector('#section-tasks .task-item[data-id="tk1"]');
    const taskDetails = taskWithDesc.querySelector('.task-details');
    assert.equal(taskWithDesc.getAttribute('role'), 'button');
    assert.equal(taskWithDesc.getAttribute('tabindex'), '0');
    assert.equal(taskWithDesc.getAttribute('aria-expanded'), 'false');
    assert.equal(taskDetails.style.display, 'none');

    taskWithDesc.querySelector('.edit-btn').dispatchEvent({ type: 'keydown', key: 'Enter', bubbles: true });
    assert.equal(taskDetails.style.display, 'none', 'Nested .edit-btn Enter must not toggle task details');
    taskWithDesc.querySelector('.task-checkbox').dispatchEvent({ type: 'keydown', key: ' ', bubbles: true });
    assert.equal(taskDetails.style.display, 'none', 'Nested .task-checkbox Space must not toggle task details');

    const taskEnterRes = taskWithDesc.dispatchEvent({ type: 'keydown', key: 'Enter', bubbles: true });
    assert.equal(taskEnterRes, false);
    assert.equal(taskDetails.style.display, 'block');
    assert.equal(taskWithDesc.getAttribute('aria-expanded'), 'true');

    const taskSpaceRes = taskWithDesc.dispatchEvent({ type: 'keydown', key: ' ', bubbles: true });
    assert.equal(taskSpaceRes, false);
    assert.equal(taskDetails.style.display, 'none');
    assert.equal(taskWithDesc.getAttribute('aria-expanded'), 'false');

    const taskNoDesc = doc.querySelector('#section-tasks .task-item[data-id="tk2"]');
    const noDescEnterRes = taskNoDesc.dispatchEvent({ type: 'keydown', key: 'Enter', bubbles: true });
    assert.equal(noDescEnterRes, false);
    assert.ok(doc.querySelector('#section-tasks #task-title'), 'Task without description opens edit form on Enter');

    // 4. Goal card Enter / Space opens edit form and ignores nested button/checkbox
    App.navigate('goals');
    const goalCard = doc.querySelector('#section-goals .goal-card[data-id="gl1"]');
    assert.ok(goalCard);
    assert.equal(goalCard.getAttribute('role'), 'button');
    assert.equal(goalCard.getAttribute('tabindex'), '0');
    assert.ok(goalCard.getAttribute('aria-label').includes('Read 12 Books'));

    goalCard.querySelector('.delete-btn').dispatchEvent({ type: 'keydown', key: 'Enter', bubbles: true });
    assert.equal(doc.querySelector('#section-goals #goal-title'), null, 'Nested .delete-btn Enter must not open goal edit form');
    goalCard.querySelector('.ms-checkbox').dispatchEvent({ type: 'keydown', key: ' ', bubbles: true });
    assert.equal(doc.querySelector('#section-goals #goal-title'), null, 'Nested .ms-checkbox Space must not open goal edit form');

    const goalEnterRes = goalCard.dispatchEvent({ type: 'keydown', key: 'Enter', bubbles: true });
    assert.equal(goalEnterRes, false);
    assert.ok(doc.querySelector('#section-goals #goal-title'), 'Enter on .goal-card must open goal edit form');
  } finally {
    h.cleanup();
  }
});

test('Batch D P2-04: Progress habit row .habit-toggle-today-btn toggles today in mj_habits while keeping .habit-cell grid', () => {
  const d = new Date();
  const todayStr = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const h = createAppHarness({
    innerWidth: 390,
    extraModules: ['js/progress.js'],
    storageSeed: {
      mj_habits: [
        { id: 'hab1', name: 'Morning Walk', color: '#3B82F6', entries: {} }
      ]
    }
  });
  try {
    const { App, I18n, Progress } = h.window;
    const doc = h.document;

    App.navigate('progress');
    let toggleBtn = doc.querySelector('#section-progress .habit-toggle-today-btn[data-habit-id="hab1"]');
    assert.ok(toggleBtn, 'Progress must render .habit-toggle-today-btn');
    assert.ok(doc.querySelectorAll('#section-progress .habit-cell').length >= 168, 'Progress must keep .habit-cell grid');
    assert.equal(toggleBtn.getAttribute('aria-pressed'), 'false');
    assert.equal(toggleBtn.textContent, 'Log Today');

    // Click once -> logs today in mj_habits
    toggleBtn.click();
    let stored = h.storage.getItem('mj_habits', 'hab1');
    assert.equal(stored.entries[todayStr], true);
    toggleBtn = doc.querySelector('#section-progress .habit-toggle-today-btn[data-habit-id="hab1"]');
    assert.equal(toggleBtn.getAttribute('aria-pressed'), 'true');
    assert.equal(toggleBtn.textContent, 'Logged Today');
    const todayCell = doc.querySelector(`#section-progress .habit-cell[data-date="${todayStr}"]`);
    assert.ok(todayCell && todayCell.classList.contains('completed'));

    // Click again -> unlogs today cleanly while keeping grid
    toggleBtn.click();
    stored = h.storage.getItem('mj_habits', 'hab1');
    assert.equal(Boolean(stored.entries[todayStr]), false);
    toggleBtn = doc.querySelector('#section-progress .habit-toggle-today-btn[data-habit-id="hab1"]');
    assert.equal(toggleBtn.getAttribute('aria-pressed'), 'false');
    assert.equal(toggleBtn.textContent, 'Log Today');
    assert.ok(doc.querySelectorAll('#section-progress .habit-cell').length >= 168);

    // Arabic localized button label
    I18n.setLocale('ar', false);
    Progress.render();
    toggleBtn = doc.querySelector('#section-progress .habit-toggle-today-btn[data-habit-id="hab1"]');
    assert.equal(toggleBtn.textContent, I18n.locales.ar['progress.log_today']);
  } finally {
    h.cleanup();
  }
});

test('Batch D PR #49-#51 Leftovers #1-#3: Create menu Habit item order/flow, item.hidden for notes mode, and zero ask-notes-fab.hidden toggles', () => {
  const h = createAppHarness({
    innerWidth: 390,
    extraModules: ['js/progress.js']
  });
  try {
    const { App } = h.window;
    const doc = h.document;
    const fab = doc.getElementById('mobile-fab');
    const menu = doc.getElementById('mobile-create-menu');
    const items = menu.querySelectorAll('.create-menu-item');

    // Leftover #1: exact item order Note, List, Task, Goal, Habit
    assert.deepEqual(
      items.map((it) => it.dataset.action),
      ['note', 'list', 'task', 'goal', 'habit']
    );

    // Open in 'all' mode -> all 5 items visible via item.hidden = false
    fab.click();
    assert.equal(menu.classList.contains('active'), true);
    items.forEach((it) => {
      assert.equal(it.hidden, false);
      assert.equal(it.style.display, '');
    });

    // Click Habit -> consumes create menu, navigates to progress, opens #habit-form-panel, focuses #habit-name
    menu.querySelector('[data-action="habit"]').click();
    assert.equal(menu.classList.contains('active'), false);
    assert.equal(App.getLayers().length, 0);
    assert.equal(App.getActiveSection(), 'progress');
    assert.equal(doc.getElementById('habit-form-panel').style.display, 'block');
    assert.equal(doc.activeElement.id, 'habit-name');
    assert.equal(doc.body.classList.contains('form-open'), true);
    assert.equal(h.history.cursor, 1);
    assert.equal(h.history.state.section, 'progress');

    h.history.back();
    assert.equal(App.getActiveSection(), 'dashboard');
    assert.equal(menu.classList.contains('active'), false);

    // Leftover #2: openCreateMenu('notes') uses item.hidden (not item.style.display)
    App.navigate('braindump');
    fab.click();
    assert.equal(menu.classList.contains('active'), true);
    for (const it of items) {
      const action = it.dataset.action;
      const expectedHidden = action === 'task' || action === 'goal' || action === 'habit';
      assert.equal(it.hidden, expectedHidden, `item[data-action="${action}"].hidden must be ${expectedHidden}`);
      assert.equal(it.style.display, '', 'openCreateMenu must not set inline item.style.display');
    }
    h.dispatchKey('Escape');

    const mobileCss = readRel('css/mobile.css');
    assert.match(mobileCss, /\.create-menu-item\[hidden\]\s*\{\s*display:\s*none\s*!important;\s*\}/);

    // Leftover #3: zero ask-notes-fab.hidden toggles in js/mobile-nav.js
    const mobileNavSrc = readRel('js/mobile-nav.js');
    assert.equal(mobileNavSrc.includes('ask-notes-fab'), false, 'js/mobile-nav.js must not toggle ask-notes-fab.hidden');
  } finally {
    h.cleanup();
  }
});
