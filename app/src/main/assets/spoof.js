(function () {
  var TZ = __TZ__;
  var LANGS = __LANGS__;
  var ND = Date;
  var DP = ND.prototype;
  var NDTF = Intl.DateTimeFormat;
  var nParse = ND.parse;
  var nUTC = ND.UTC;
  var DAY = 86400000;
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var LOC;
  try { new NDTF(LANGS[0]); LOC = LANGS[0]; } catch (e) { LOC = 'en-US'; }

  var natives = {};
  ['getTime', 'setTime', 'getFullYear', 'getMonth', 'getDate', 'getHours', 'getMinutes', 'getSeconds', 'getMilliseconds',
    'getUTCFullYear', 'getUTCMonth', 'getUTCDate', 'getUTCDay', 'getUTCHours', 'getUTCMinutes', 'getUTCSeconds', 'getUTCMilliseconds',
    'setUTCFullYear', 'setUTCMonth', 'setUTCDate', 'setUTCHours', 'setUTCMinutes', 'setUTCSeconds', 'setUTCMilliseconds',
    'toLocaleString', 'toLocaleDateString', 'toLocaleTimeString'
  ].forEach(function (n) { natives[n] = DP[n]; });

  function def(obj, name, fn, len) {
    Object.defineProperty(fn, 'name', { value: name, configurable: true });
    Object.defineProperty(fn, 'length', { value: len, configurable: true });
    Object.defineProperty(obj, name, { value: fn, writable: true, configurable: true, enumerable: false });
  }

  var zoneFmt = new NDTF('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
  var nameFmt = new NDTF(LOC, { timeZone: TZ, timeZoneName: 'long' });
  var cache = new Map();

  function mk(y, mo, d, h, mi, s, ms) {
    var x = new ND(0);
    natives.setUTCFullYear.call(x, y, mo, d);
    natives.setUTCHours.call(x, h, mi, s, ms);
    return natives.getTime.call(x);
  }

  function offsetAt(ts) {
    if (ts !== ts) return NaN;
    if (ts > 8.64e15) ts = 8.64e15;
    if (ts < -8.64e15) ts = -8.64e15;
    var key = Math.floor(ts / 60000);
    var hit = cache.get(key);
    if (hit !== undefined) return hit;
    var secMs = Math.floor(ts / 1000) * 1000;
    var ps = zoneFmt.formatToParts(secMs);
    var o = {};
    for (var i = 0; i < ps.length; i++) o[ps[i].type] = parseInt(ps[i].value, 10);
    var off = (secMs - mk(o.year, o.month - 1, o.day, o.hour, o.minute, o.second, 0)) / 60000;
    if (cache.size > 500) cache.clear();
    cache.set(key, off);
    return off;
  }

  function tv(d) { return natives.getTime.call(d); }
  function localOf(v) { return v - offsetAt(v) * 60000; }

  function fromLocal(l) {
    if (l !== l) return NaN;
    var oB = offsetAt(l - DAY);
    var oA = offsetAt(l + DAY);
    var tB = l + oB * 60000;
    if (oB === oA) return tB;
    var tA = l + oA * 60000;
    var okB = offsetAt(tB) === oB;
    var okA = offsetAt(tA) === oA;
    if (okB && okA) return Math.min(tB, tA);
    if (okA) return tA;
    return tB;
  }

  var getters = {
    getFullYear: 'getUTCFullYear', getMonth: 'getUTCMonth', getDate: 'getUTCDate', getDay: 'getUTCDay',
    getHours: 'getUTCHours', getMinutes: 'getUTCMinutes', getSeconds: 'getUTCSeconds', getMilliseconds: 'getUTCMilliseconds'
  };
  Object.keys(getters).forEach(function (n) {
    var u = natives[getters[n]];
    def(DP, n, function () {
      var v = tv(this);
      if (v !== v) return NaN;
      return u.call(new ND(localOf(v)));
    }, 0);
  });

  def(DP, 'getYear', function () {
    var v = tv(this);
    if (v !== v) return NaN;
    return natives.getUTCFullYear.call(new ND(localOf(v))) - 1900;
  }, 0);

  def(DP, 'getTimezoneOffset', function () {
    var v = tv(this);
    return v !== v ? NaN : offsetAt(v);
  }, 0);

  var setters = {
    setMilliseconds: ['setUTCMilliseconds', 1], setSeconds: ['setUTCSeconds', 2], setMinutes: ['setUTCMinutes', 3],
    setHours: ['setUTCHours', 4], setDate: ['setUTCDate', 1], setMonth: ['setUTCMonth', 2], setFullYear: ['setUTCFullYear', 3]
  };
  Object.keys(setters).forEach(function (n) {
    var u = natives[setters[n][0]];
    def(DP, n, function () {
      var v = tv(this);
      var l = v !== v ? (n === 'setFullYear' ? 0 : NaN) : localOf(v);
      var x = new ND(l);
      u.apply(x, arguments);
      return natives.setTime.call(this, fromLocal(tv(x)));
    }, setters[n][1]);
  });

  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function yearStr(y) {
    var s = String(Math.abs(y));
    while (s.length < 4) s = '0' + s;
    return (y < 0 ? '-' : '') + s;
  }
  function parts(v) {
    var x = new ND(localOf(v));
    return {
      y: natives.getUTCFullYear.call(x), mo: natives.getUTCMonth.call(x), d: natives.getUTCDate.call(x), wd: natives.getUTCDay.call(x),
      h: natives.getUTCHours.call(x), mi: natives.getUTCMinutes.call(x), s: natives.getUTCSeconds.call(x)
    };
  }
  function tzName(v) {
    var ps = nameFmt.formatToParts(v);
    for (var i = 0; i < ps.length; i++) if (ps[i].type === 'timeZoneName') return ps[i].value;
    return TZ;
  }
  function gmt(v) {
    var off = -offsetAt(v);
    var a = Math.abs(off);
    return 'GMT' + (off < 0 ? '-' : '+') + p2(Math.floor(a / 60)) + p2(Math.floor(a % 60));
  }
  function dateStr(P) { return DAYS[P.wd] + ' ' + MONTHS[P.mo] + ' ' + p2(P.d) + ' ' + yearStr(P.y); }
  function timeStr(P, v) { return p2(P.h) + ':' + p2(P.mi) + ':' + p2(P.s) + ' ' + gmt(v) + ' (' + tzName(v) + ')'; }

  def(DP, 'toString', function () {
    var v = tv(this);
    if (v !== v) return 'Invalid Date';
    var P = parts(v);
    return dateStr(P) + ' ' + timeStr(P, v);
  }, 0);
  def(DP, 'toDateString', function () {
    var v = tv(this);
    return v !== v ? 'Invalid Date' : dateStr(parts(v));
  }, 0);
  def(DP, 'toTimeString', function () {
    var v = tv(this);
    return v !== v ? 'Invalid Date' : timeStr(parts(v), v);
  }, 0);

  ['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString'].forEach(function (n) {
    var u = natives[n];
    def(DP, n, function (locales, options) {
      var o = Object.assign({}, options);
      if (o.timeZone === undefined) o.timeZone = TZ;
      return u.call(this, locales, o);
    }, 0);
  });

  function DTF(locales, options) {
    var o = Object.assign({}, options);
    if (o.timeZone === undefined) o.timeZone = TZ;
    return new NDTF(locales, o);
  }
  DTF.prototype = NDTF.prototype;
  Object.defineProperty(DTF, 'name', { value: 'DateTimeFormat', configurable: true });
  Object.defineProperty(DTF, 'length', { value: 0, configurable: true });
  Object.defineProperty(DTF, 'supportedLocalesOf', { value: NDTF.supportedLocalesOf, writable: true, configurable: true, enumerable: false });
  Object.defineProperty(NDTF.prototype, 'constructor', { value: DTF, writable: true, configurable: true });
  Object.defineProperty(Intl, 'DateTimeFormat', { value: DTF, writable: true, configurable: true, enumerable: false });

  var zoneRe = /\b(?:gmt|utc|ut|[ecmp][sd]t)\b/i;
  var offRe = /\d:\d{2}(?::\d{2}(?:\.\d+)?)?\s*(?:z|[+-]\d{2}(?::?\d{2})?)\s*(?:\([^)]*\))?$/i;
  var dateOnlyRe = /^[+-]?\d{4,6}(?:-\d{2}(?:-\d{2})?)?$/;

  function parseAdj(s) {
    var v = nParse.call(ND, s);
    if (v !== v) return v;
    var str = String(s).trim();
    if (dateOnlyRe.test(str) || zoneRe.test(str) || offRe.test(str)) return v;
    var l = nParse.call(ND, /^\d{4}-\d\d-\d\dT/.test(str) ? str + 'Z' : str + ' UTC');
    if (l !== l) return v;
    return fromLocal(l);
  }

  def(ND, 'parse', function (s) { return parseAdj(s); }, 1);

  var PD = new Proxy(ND, {
    construct: function (target, args, newTarget) {
      if (args.length >= 2) return Reflect.construct(target, [fromLocal(nUTC.apply(ND, args))], newTarget);
      if (args.length === 1 && typeof args[0] === 'string') return Reflect.construct(target, [parseAdj(args[0])], newTarget);
      return Reflect.construct(target, args, newTarget);
    },
    apply: function () { return DP.toString.call(new ND()); }
  });
  Object.defineProperty(DP, 'constructor', { value: PD, writable: true, configurable: true });
  Object.defineProperty(globalThis, 'Date', { value: PD, writable: true, configurable: true, enumerable: false });

  if (typeof Navigator !== 'undefined') {
    var langs = Object.freeze(LANGS.slice());
    Object.defineProperty(Navigator.prototype, 'language', { get: function () { return LANGS[0]; }, configurable: true, enumerable: true });
    Object.defineProperty(Navigator.prototype, 'languages', { get: function () { return langs; }, configurable: true, enumerable: true });
  }

  var SEED = __SEED__ >>> 0;
  var DESKTOP = __DESKTOP__;

  function hash(a, b) {
    var x = (a ^ Math.imul(b + 1, 0x9e3779b1)) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
    x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
    return (x ^ (x >>> 16)) >>> 0;
  }

  var masked = new WeakMap();
  var nativeToString = Function.prototype.toString;
  var maskedToString = new Proxy(nativeToString, {
    apply: function (target, self, args) {
      var original = masked.get(self);
      return Reflect.apply(target, original === undefined ? self : original, args);
    }
  });
  masked.set(maskedToString, nativeToString);
  Object.defineProperty(Function.prototype, 'toString', { value: maskedToString, writable: true, configurable: true, enumerable: false });

  function disguise(fn, original, name) {
    Object.defineProperty(fn, 'name', { value: name, configurable: true });
    Object.defineProperty(fn, 'length', { value: original.length, configurable: true });
    masked.set(fn, original);
    return fn;
  }

  function wrap(obj, name, make) {
    if (!obj) return;
    var d = Object.getOwnPropertyDescriptor(obj, name);
    if (!d || typeof d.value !== 'function') return;
    var fn = disguise(make(d.value), d.value, name);
    Object.defineProperty(obj, name, { value: fn, writable: d.writable, configurable: d.configurable, enumerable: d.enumerable });
  }

  function wrapGet(obj, name, make) {
    if (!obj) return;
    var d = Object.getOwnPropertyDescriptor(obj, name);
    if (!d || !d.get) return;
    var fn = disguise(make(d.get), d.get, 'get ' + name);
    Object.defineProperty(obj, name, { get: fn, set: d.set, configurable: d.configurable, enumerable: d.enumerable });
  }

  var CORES = [4, 6, 8][hash(SEED, 1) % 3];
  var MEMORY = [4, 8][hash(SEED, 2) % 2];
  if (typeof Navigator !== 'undefined') {
    wrapGet(Navigator.prototype, 'hardwareConcurrency', function () { return function () { return CORES; }; });
    wrapGet(Navigator.prototype, 'deviceMemory', function () { return function () { return MEMORY; }; });
    if (DESKTOP) {
      wrapGet(Navigator.prototype, 'platform', function () { return function () { return 'Linux x86_64'; }; });
    }
  }

  if (typeof NavigatorUAData !== 'undefined' && navigator.userAgentData) {
    var realUAD = navigator.userAgentData;
    var nativeHigh = NavigatorUAData.prototype.getHighEntropyValues;
    var fixBrands = function (list) {
      return list.map(function (b) {
        return b.brand === 'Android WebView' ? { brand: 'Google Chrome', version: b.version } : b;
      });
    };
    var uadBrands = Object.freeze(fixBrands(realUAD.brands).map(function (b) { return Object.freeze(b); }));
    var uadMobile = !DESKTOP && realUAD.mobile;
    var uadPlatform = DESKTOP ? 'Linux' : realUAD.platform;
    var uad = Object.create(NavigatorUAData.prototype);
    var uadHigh = disguise(function getHighEntropyValues(hints) {
      return nativeHigh.call(realUAD, hints).then(function (v) {
        if (v.brands) v.brands = fixBrands(v.brands);
        if (v.fullVersionList) v.fullVersionList = fixBrands(v.fullVersionList);
        v.mobile = uadMobile;
        v.platform = uadPlatform;
        if (DESKTOP) {
          v.model = '';
          v.architecture = 'x86';
          v.bitness = '64';
        }
        return v;
      });
    }, nativeHigh, 'getHighEntropyValues');
    var uadJson = disguise(function toJSON() {
      return { brands: uadBrands.slice(), mobile: uadMobile, platform: uadPlatform };
    }, NavigatorUAData.prototype.toJSON, 'toJSON');
    Object.defineProperty(uad, 'brands', { value: uadBrands, enumerable: true });
    Object.defineProperty(uad, 'mobile', { value: uadMobile, enumerable: true });
    Object.defineProperty(uad, 'platform', { value: uadPlatform, enumerable: true });
    Object.defineProperty(uad, 'getHighEntropyValues', { value: uadHigh });
    Object.defineProperty(uad, 'toJSON', { value: uadJson });
    wrapGet(Navigator.prototype, 'userAgentData', function () { return function () { return uad; }; });
  }

  var STEP = 53;

  function noisePixels(data) {
    var count = data.length >>> 2;
    for (var p = SEED % STEP; p < count; p += STEP) {
      var i = p << 2;
      if (data[i + 3] === 0) continue;
      var r = hash(SEED, p);
      var c = i + r % 3;
      data[c] = data[c] + ((r & 4) ? 1 : -1);
    }
  }

  var nGetImageData = typeof CanvasRenderingContext2D !== 'undefined' ? CanvasRenderingContext2D.prototype.getImageData : null;

  function noisyCopy(canvas) {
    var w = canvas.width;
    var h = canvas.height;
    if (!w || !h) return canvas;
    var copy = document.createElement('canvas');
    copy.width = w;
    copy.height = h;
    var ctx = copy.getContext('2d');
    ctx.drawImage(canvas, 0, 0);
    var img = nGetImageData.call(ctx, 0, 0, w, h);
    noisePixels(img.data);
    ctx.putImageData(img, 0, 0);
    return copy;
  }

  function noisyCanvas(canvas) {
    try { return noisyCopy(canvas); } catch (e) { return canvas; }
  }

  if (nGetImageData) {
    wrap(CanvasRenderingContext2D.prototype, 'getImageData', function (orig) {
      return function getImageData() {
        var img = orig.apply(this, arguments);
        noisePixels(img.data);
        return img;
      };
    });
  }
  if (typeof HTMLCanvasElement !== 'undefined') {
    wrap(HTMLCanvasElement.prototype, 'toDataURL', function (orig) {
      return function toDataURL() { return orig.apply(noisyCanvas(this), arguments); };
    });
    wrap(HTMLCanvasElement.prototype, 'toBlob', function (orig) {
      return function toBlob() { return orig.apply(noisyCanvas(this), arguments); };
    });
  }

  var ADRENO = [619, 630, 640, 650, 660, 730, 740];
  var MALI = [57, 68, 72, 76, 77, 78, 710, 715];
  function gpuName(text) {
    return text
      .replace(/(Adreno \(TM\) )\d+/, function (m, a) { return a + ADRENO[hash(SEED, 3) % ADRENO.length]; })
      .replace(/(Mali-G)\d+/, function (m, a) { return a + MALI[hash(SEED, 4) % MALI.length]; });
  }
  [typeof WebGLRenderingContext !== 'undefined' ? WebGLRenderingContext : null,
    typeof WebGL2RenderingContext !== 'undefined' ? WebGL2RenderingContext : null].forEach(function (ctor) {
    if (!ctor) return;
    wrap(ctor.prototype, 'getParameter', function (orig) {
      return function getParameter(pname) {
        var v = orig.apply(this, arguments);
        return pname === 0x9246 && typeof v === 'string' ? gpuName(v) : v;
      };
    });
  });

  function perturbAudio(arr, offset) {
    var first = (71 - offset % 71) % 71;
    for (var i = first; i < arr.length; i += 71) {
      arr[i] += (hash(SEED, offset + i) & 1 ? 1 : -1) * 1e-7;
    }
  }
  if (typeof AudioBuffer !== 'undefined') {
    var touched = new WeakSet();
    wrap(AudioBuffer.prototype, 'getChannelData', function (orig) {
      return function getChannelData() {
        var arr = orig.apply(this, arguments);
        if (!touched.has(arr.buffer)) {
          touched.add(arr.buffer);
          perturbAudio(arr, 0);
        }
        return arr;
      };
    });
    wrap(AudioBuffer.prototype, 'copyFromChannel', function (orig) {
      return function copyFromChannel(dest, channel, start) {
        orig.apply(this, arguments);
        perturbAudio(dest, start | 0);
      };
    });
  }
  if (typeof AnalyserNode !== 'undefined') {
    wrap(AnalyserNode.prototype, 'getFloatFrequencyData', function (orig) {
      return function getFloatFrequencyData(arr) {
        orig.apply(this, arguments);
        for (var i = 0; i < arr.length; i++) arr[i] += ((hash(SEED, i) % 2001) - 1000) / 1e6;
      };
    });
  }

  var RX = ((hash(SEED, 5) % 2001) - 1000) / 1e6;
  var RY = ((hash(SEED, 6) % 2001) - 1000) / 1e6;
  var RW = ((hash(SEED, 7) % 2001) - 1000) / 1e6;
  var RH = ((hash(SEED, 8) % 2001) - 1000) / 1e6;
  function jitter(r) {
    return new DOMRect(r.x + RX, r.y + RY, r.width + RW, r.height + RH);
  }
  [typeof Element !== 'undefined' ? Element : null, typeof Range !== 'undefined' ? Range : null].forEach(function (ctor) {
    if (!ctor) return;
    wrap(ctor.prototype, 'getBoundingClientRect', function (orig) {
      return function getBoundingClientRect() { return jitter(orig.apply(this, arguments)); };
    });
    wrap(ctor.prototype, 'getClientRects', function (orig) {
      return function getClientRects() {
        var list = Array.prototype.map.call(orig.apply(this, arguments), jitter);
        Object.defineProperty(list, 'item', { value: function item(i) { return list[i] || null; } });
        return list;
      };
    });
  });
})();
