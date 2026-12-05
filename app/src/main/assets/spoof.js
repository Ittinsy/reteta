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
})();
