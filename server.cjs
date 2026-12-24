"use strict";
var __getOwnPropNames = Object.getOwnPropertyNames;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};

// node_modules/otpauth/dist/otpauth.node.cjs
var require_otpauth_node = __commonJS({
  "node_modules/otpauth/dist/otpauth.node.cjs"(exports2) {
    "use strict";
    //! otpauth 9.6.0 | (c) Héctor Molinero Fernández | MIT | https://github.com/hectorm/otpauth
    var crypto = require("node:crypto");
    function _interopNamespaceDefault(e) {
      var n = /* @__PURE__ */ Object.create(null);
      if (e) {
        Object.keys(e).forEach(function(k) {
          if (k !== "default") {
            var d = Object.getOwnPropertyDescriptor(e, k);
            Object.defineProperty(n, k, d.get ? d : {
              enumerable: true,
              get: function() {
                return e[k];
              }
            });
          }
        });
      }
      n.default = e;
      return Object.freeze(n);
    }
    var crypto__namespace = /* @__PURE__ */ _interopNamespaceDefault(crypto);
    var uintDecode = (num) => {
      const buf = new ArrayBuffer(8);
      const arr = new Uint8Array(buf);
      let acc = num;
      for (let i = 7; i >= 0; i--) {
        if (acc === 0) break;
        arr[i] = acc & 255;
        acc -= arr[i];
        acc /= 256;
      }
      return arr;
    };
    var globalScope = (() => {
      if (typeof globalThis === "object") return globalThis;
      else {
        Object.defineProperty(Object.prototype, "__GLOBALTHIS__", {
          get() {
            return this;
          },
          configurable: true
        });
        try {
          if (typeof __GLOBALTHIS__ !== "undefined") return __GLOBALTHIS__;
        } finally {
          delete Object.prototype.__GLOBALTHIS__;
        }
      }
      if (typeof self !== "undefined") return self;
      else if (typeof window !== "undefined") return window;
      else if (typeof global !== "undefined") return global;
      return void 0;
    })();
    var canonicalizeAlgorithm = (algorithm) => {
      switch (true) {
        case /^(?:SHA-?1|SSL3-SHA1)$/i.test(algorithm):
          return "SHA1";
        case /^SHA(?:2?-)?224$/i.test(algorithm):
          return "SHA224";
        case /^SHA(?:2?-)?256$/i.test(algorithm):
          return "SHA256";
        case /^SHA(?:2?-)?384$/i.test(algorithm):
          return "SHA384";
        case /^SHA(?:2?-)?512$/i.test(algorithm):
          return "SHA512";
        case /^SHA3-224$/i.test(algorithm):
          return "SHA3-224";
        case /^SHA3-256$/i.test(algorithm):
          return "SHA3-256";
        case /^SHA3-384$/i.test(algorithm):
          return "SHA3-384";
        case /^SHA3-512$/i.test(algorithm):
          return "SHA3-512";
        default:
          throw new TypeError(`Unknown hash algorithm: ${algorithm}`);
      }
    };
    var hmacDigest = (algorithm, key, message) => {
      if (crypto__namespace?.createHmac) {
        const hmac = crypto__namespace.createHmac(algorithm, globalScope.Buffer.from(key));
        hmac.update(globalScope.Buffer.from(message));
        return hmac.digest();
      } else {
        throw new Error("Missing HMAC function");
      }
    };
    var ALPHABET$1 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    var base32Decode = (str) => {
      str = str.replace(/ /g, "").toUpperCase();
      let end = str.length;
      while (str[end - 1] === "=") --end;
      if (end < str.length) str = str.substring(0, end);
      const buf = new ArrayBuffer(str.length * 5 / 8 | 0);
      const arr = new Uint8Array(buf);
      let bits = 0;
      let value = 0;
      let index = 0;
      for (let i = 0; i < str.length; i++) {
        const idx = ALPHABET$1.indexOf(str[i]);
        if (idx === -1) throw new TypeError(`Invalid character found: ${str[i]}`);
        value = value << 5 | idx;
        bits += 5;
        if (bits >= 8) {
          bits -= 8;
          arr[index++] = value >>> bits;
        }
      }
      return arr;
    };
    var base32Encode = (arr) => {
      let bits = 0;
      let value = 0;
      let str = "";
      for (let i = 0; i < arr.length; i++) {
        value = value << 8 | arr[i];
        bits += 8;
        while (bits >= 5) {
          str += ALPHABET$1[value >>> bits - 5 & 31];
          bits -= 5;
        }
      }
      if (bits > 0) {
        str += ALPHABET$1[value << 5 - bits & 31];
      }
      return str;
    };
    var ALPHABET = "0123456789ABCDEF";
    var hexDecode = (str) => {
      str = str.replace(/ /g, "").toUpperCase();
      const buf = new ArrayBuffer(str.length / 2);
      const arr = new Uint8Array(buf);
      for (let i = 0; i < str.length; i += 2) {
        const hi = ALPHABET.indexOf(str[i]);
        const lo = ALPHABET.indexOf(str[i + 1]);
        if (hi === -1 || lo === -1) throw new TypeError(`Invalid character found: ${str.substring(i, i + 2)}`);
        arr[i / 2] = hi << 4 | lo;
      }
      return arr;
    };
    var hexEncode = (arr) => {
      let str = "";
      for (let i = 0; i < arr.length; i++) {
        const hex = arr[i].toString(16);
        if (hex.length === 1) str += "0";
        str += hex;
      }
      return str.toUpperCase();
    };
    var latin1Decode = (str) => {
      const buf = new ArrayBuffer(str.length);
      const arr = new Uint8Array(buf);
      for (let i = 0; i < str.length; i++) {
        arr[i] = str.charCodeAt(i) & 255;
      }
      return arr;
    };
    var latin1Encode = (arr) => {
      let str = "";
      for (let i = 0; i < arr.length; i++) {
        str += String.fromCharCode(arr[i]);
      }
      return str;
    };
    var ENCODER = globalScope.TextEncoder ? new globalScope.TextEncoder() : null;
    var DECODER = globalScope.TextDecoder ? new globalScope.TextDecoder() : null;
    var utf8Decode = (str) => {
      if (!ENCODER) {
        throw new Error("Encoding API not available");
      }
      return ENCODER.encode(str);
    };
    var utf8Encode = (arr) => {
      if (!DECODER) {
        throw new Error("Encoding API not available");
      }
      return DECODER.decode(arr);
    };
    var randomBytes2 = (size) => {
      if (crypto__namespace?.randomBytes) {
        return crypto__namespace.randomBytes(size);
      } else if (globalScope.crypto?.getRandomValues) {
        return globalScope.crypto.getRandomValues(new Uint8Array(size));
      } else {
        throw new Error("Cryptography API not available");
      }
    };
    var Secret2 = class _Secret {
      /**
      * Converts a Latin-1 string to a Secret object.
      * @param {string} str Latin-1 string.
      * @returns {Secret} Secret object.
      */
      static fromLatin1(str) {
        return new _Secret({
          buffer: latin1Decode(str).buffer
        });
      }
      /**
      * Converts an UTF-8 string to a Secret object.
      * @param {string} str UTF-8 string.
      * @returns {Secret} Secret object.
      */
      static fromUTF8(str) {
        return new _Secret({
          buffer: utf8Decode(str).buffer
        });
      }
      /**
      * Converts a base32 string to a Secret object.
      * @param {string} str Base32 string.
      * @returns {Secret} Secret object.
      */
      static fromBase32(str) {
        return new _Secret({
          buffer: base32Decode(str).buffer
        });
      }
      /**
      * Converts a hexadecimal string to a Secret object.
      * @param {string} str Hexadecimal string.
      * @returns {Secret} Secret object.
      */
      static fromHex(str) {
        return new _Secret({
          buffer: hexDecode(str).buffer
        });
      }
      /**
      * Secret key buffer.
      * @deprecated For backward compatibility, the "bytes" property should be used instead.
      * @type {ArrayBufferLike}
      */
      get buffer() {
        return this.bytes.buffer;
      }
      /**
      * Latin-1 string representation of secret key.
      * @type {string}
      */
      get latin1() {
        Object.defineProperty(this, "latin1", {
          enumerable: true,
          writable: false,
          configurable: false,
          value: latin1Encode(this.bytes)
        });
        return this.latin1;
      }
      /**
      * UTF-8 string representation of secret key.
      * @type {string}
      */
      get utf8() {
        Object.defineProperty(this, "utf8", {
          enumerable: true,
          writable: false,
          configurable: false,
          value: utf8Encode(this.bytes)
        });
        return this.utf8;
      }
      /**
      * Base32 string representation of secret key.
      * @type {string}
      */
      get base32() {
        Object.defineProperty(this, "base32", {
          enumerable: true,
          writable: false,
          configurable: false,
          value: base32Encode(this.bytes)
        });
        return this.base32;
      }
      /**
      * Hexadecimal string representation of secret key.
      * @type {string}
      */
      get hex() {
        Object.defineProperty(this, "hex", {
          enumerable: true,
          writable: false,
          configurable: false,
          value: hexEncode(this.bytes)
        });
        return this.hex;
      }
      /**
      * Creates a secret key object.
      * @param {Object} [config] Configuration options.
      * @param {ArrayBufferLike} [config.buffer] Secret key buffer.
      * @param {number} [config.size=20] Number of random bytes to generate, ignored if 'buffer' is provided.
      */
      constructor({ buffer, size = 20 } = {}) {
        this.bytes = typeof buffer === "undefined" ? randomBytes2(size) : new Uint8Array(buffer);
        Object.defineProperty(this, "bytes", {
          enumerable: true,
          writable: false,
          configurable: false,
          value: this.bytes
        });
      }
    };
    var timingSafeEqual2 = (a, b) => {
      if (crypto__namespace?.timingSafeEqual) {
        return crypto__namespace.timingSafeEqual(globalScope.Buffer.from(a), globalScope.Buffer.from(b));
      } else {
        if (a.length !== b.length) {
          throw new TypeError("Input strings must have the same length");
        }
        let i = -1;
        let out = 0;
        while (++i < a.length) {
          out |= a.charCodeAt(i) ^ b.charCodeAt(i);
        }
        return out === 0;
      }
    };
    var HOTP = class _HOTP {
      /**
      * Default configuration.
      * @type {{
      *   issuer: string,
      *   label: string,
      *   issuerInLabel: boolean,
      *   algorithm: string,
      *   digits: number,
      *   counter: number
      *   window: number
      * }}
      */
      static get defaults() {
        return {
          issuer: "",
          label: "OTPAuth",
          issuerInLabel: true,
          algorithm: "SHA1",
          digits: 6,
          counter: 0,
          window: 1
        };
      }
      /**
      * Generates an HOTP token.
      * @param {Object} config Configuration options.
      * @param {Secret|string} config.secret Secret key.
      * @param {string} [config.algorithm='SHA1'] HMAC hashing algorithm.
      * @param {number} [config.digits=6] Token length.
      * @param {number} [config.counter=0] Counter value.
      * @param {(algorithm: string, key: Uint8Array, message: Uint8Array) => Uint8Array} [config.hmac] Custom HMAC function.
      * @returns {string} Token.
      */
      static generate({ secret, algorithm = _HOTP.defaults.algorithm, digits = _HOTP.defaults.digits, counter = _HOTP.defaults.counter, hmac = hmacDigest }) {
        const key = typeof secret === "string" ? Secret2.fromBase32(secret) : secret;
        const message = uintDecode(counter);
        const digest = hmac(algorithm, key.bytes, message);
        if (!digest?.byteLength || digest.byteLength < 19) {
          throw new TypeError("Return value must be at least 19 bytes");
        }
        const offset = digest[digest.byteLength - 1] & 15;
        const otp2 = ((digest[offset] & 127) << 24 | (digest[offset + 1] & 255) << 16 | (digest[offset + 2] & 255) << 8 | digest[offset + 3] & 255) % 10 ** digits;
        return otp2.toString().padStart(digits, "0");
      }
      /**
      * Generates an HOTP token.
      * @param {Object} [config] Configuration options.
      * @param {number} [config.counter=this.counter++] Counter value.
      * @returns {string} Token.
      */
      generate({ counter = this.counter++ } = {}) {
        return _HOTP.generate({
          secret: this.secret,
          algorithm: this.algorithm,
          digits: this.digits,
          counter,
          hmac: this.hmac
        });
      }
      /**
      * Validates an HOTP token.
      * @param {Object} config Configuration options.
      * @param {string} config.token Token value.
      * @param {Secret|string} config.secret Secret key.
      * @param {string} [config.algorithm='SHA1'] HMAC hashing algorithm.
      * @param {number} [config.digits=6] Token length.
      * @param {number} [config.counter=0] Counter value.
      * @param {number} [config.window=1] Window of counter values to test.
      * @param {number|null} [config.afterCounter] Reject tokens with a counter less than or equal to this value.
      * @param {(algorithm: string, key: Uint8Array, message: Uint8Array) => Uint8Array} [config.hmac] Custom HMAC function.
      * @returns {number|null} Token delta or null if it is not found in the search window, in which case it should be considered invalid.
      */
      static validate({ token: token2, secret, algorithm, digits = _HOTP.defaults.digits, counter = _HOTP.defaults.counter, window: window2 = _HOTP.defaults.window, afterCounter, hmac = hmacDigest }) {
        if (typeof token2 !== "string" || token2.length !== digits || !/^\d+$/.test(token2)) return null;
        let delta = null;
        const check2 = (i) => {
          if (!(i > (afterCounter ?? -Infinity))) return;
          const generatedToken = _HOTP.generate({
            secret,
            algorithm,
            digits,
            counter: i,
            hmac
          });
          if (timingSafeEqual2(token2, generatedToken)) {
            delta = i - counter;
          }
        };
        check2(counter);
        for (let i = 1; i <= window2 && delta === null; ++i) {
          check2(counter - i);
          if (delta !== null) break;
          check2(counter + i);
          if (delta !== null) break;
        }
        return delta;
      }
      /**
      * Validates an HOTP token.
      * @param {Object} config Configuration options.
      * @param {string} config.token Token value.
      * @param {number} [config.counter=this.counter] Counter value.
      * @param {number} [config.window=1] Window of counter values to test.
      * @param {number|null} [config.afterCounter] Reject tokens with a counter less than or equal to this value.
      * @returns {number|null} Token delta or null if it is not found in the search window, in which case it should be considered invalid.
      */
      validate({ token: token2, counter = this.counter, window: window2, afterCounter }) {
        return _HOTP.validate({
          token: token2,
          secret: this.secret,
          algorithm: this.algorithm,
          digits: this.digits,
          counter,
          window: window2,
          afterCounter,
          hmac: this.hmac
        });
      }
      /**
      * Returns a Google Authenticator key URI.
      * @returns {string} URI.
      */
      toString() {
        const e = encodeURIComponent;
        return `otpauth://hotp/${this.issuer.length > 0 ? this.issuerInLabel ? `${e(this.issuer)}:${e(this.label)}?issuer=${e(this.issuer)}&` : `${e(this.label)}?issuer=${e(this.issuer)}&` : `${e(this.label)}?`}secret=${e(this.secret.base32)}&algorithm=${e(this.algorithm)}&digits=${e(this.digits)}&counter=${e(this.counter)}`;
      }
      /**
      * Creates an HOTP object.
      * @param {Object} [config] Configuration options.
      * @param {string} [config.issuer=''] Account provider.
      * @param {string} [config.label='OTPAuth'] Account label.
      * @param {boolean} [config.issuerInLabel=true] Include issuer prefix in label.
      * @param {Secret|string} [config.secret=Secret] Secret key.
      * @param {string} [config.algorithm='SHA1'] HMAC hashing algorithm.
      * @param {number} [config.digits=6] Token length.
      * @param {number} [config.counter=0] Initial counter value.
      * @param {(algorithm: string, key: Uint8Array, message: Uint8Array) => Uint8Array} [config.hmac] Custom HMAC function.
      */
      constructor({ issuer = _HOTP.defaults.issuer, label = _HOTP.defaults.label, issuerInLabel = _HOTP.defaults.issuerInLabel, secret = new Secret2(), algorithm = _HOTP.defaults.algorithm, digits = _HOTP.defaults.digits, counter = _HOTP.defaults.counter, hmac } = {}) {
        this.issuer = issuer;
        this.label = label;
        this.issuerInLabel = issuerInLabel;
        this.secret = typeof secret === "string" ? Secret2.fromBase32(secret) : secret;
        this.algorithm = hmac ? algorithm : canonicalizeAlgorithm(algorithm);
        this.digits = digits;
        this.counter = counter;
        this.hmac = hmac;
      }
    };
    var TOTP2 = class _TOTP {
      /**
      * Default configuration.
      * @type {{
      *   issuer: string,
      *   label: string,
      *   issuerInLabel: boolean,
      *   algorithm: string,
      *   digits: number,
      *   period: number
      *   window: number
      * }}
      */
      static get defaults() {
        return {
          issuer: "",
          label: "OTPAuth",
          issuerInLabel: true,
          algorithm: "SHA1",
          digits: 6,
          period: 30,
          window: 1
        };
      }
      /**
      * Calculates the counter. i.e. the number of periods since timestamp 0.
      * @param {Object} [config] Configuration options.
      * @param {number} [config.period=30] Token time-step duration.
      * @param {number} [config.timestamp=Date.now] Timestamp value in milliseconds.
      * @returns {number} Counter.
      */
      static counter({ period = _TOTP.defaults.period, timestamp = Date.now() } = {}) {
        return Math.floor(timestamp / 1e3 / period);
      }
      /**
      * Calculates the counter. i.e. the number of periods since timestamp 0.
      * @param {Object} [config] Configuration options.
      * @param {number} [config.timestamp=Date.now] Timestamp value in milliseconds.
      * @returns {number} Counter.
      */
      counter({ timestamp = Date.now() } = {}) {
        return _TOTP.counter({
          period: this.period,
          timestamp
        });
      }
      /**
      * Calculates the remaining time in milliseconds until the next token is generated.
      * @param {Object} [config] Configuration options.
      * @param {number} [config.period=30] Token time-step duration.
      * @param {number} [config.timestamp=Date.now] Timestamp value in milliseconds.
      * @returns {number} counter.
      */
      static remaining({ period = _TOTP.defaults.period, timestamp = Date.now() } = {}) {
        return period * 1e3 - timestamp % (period * 1e3);
      }
      /**
      * Calculates the remaining time in milliseconds until the next token is generated.
      * @param {Object} [config] Configuration options.
      * @param {number} [config.timestamp=Date.now] Timestamp value in milliseconds.
      * @returns {number} counter.
      */
      remaining({ timestamp = Date.now() } = {}) {
        return _TOTP.remaining({
          period: this.period,
          timestamp
        });
      }
      /**
      * Generates a TOTP token.
      * @param {Object} config Configuration options.
      * @param {Secret|string} config.secret Secret key.
      * @param {string} [config.algorithm='SHA1'] HMAC hashing algorithm.
      * @param {number} [config.digits=6] Token length.
      * @param {number} [config.period=30] Token time-step duration.
      * @param {number} [config.timestamp=Date.now] Timestamp value in milliseconds.
      * @param {(algorithm: string, key: Uint8Array, message: Uint8Array) => Uint8Array} [config.hmac] Custom HMAC function.
      * @returns {string} Token.
      */
      static generate({ secret, algorithm, digits, period = _TOTP.defaults.period, timestamp = Date.now(), hmac }) {
        return HOTP.generate({
          secret,
          algorithm,
          digits,
          counter: _TOTP.counter({
            period,
            timestamp
          }),
          hmac
        });
      }
      /**
      * Generates a TOTP token.
      * @param {Object} [config] Configuration options.
      * @param {number} [config.timestamp=Date.now] Timestamp value in milliseconds.
      * @returns {string} Token.
      */
      generate({ timestamp = Date.now() } = {}) {
        return _TOTP.generate({
          secret: this.secret,
          algorithm: this.algorithm,
          digits: this.digits,
          period: this.period,
          timestamp,
          hmac: this.hmac
        });
      }
      /**
      * Validates a TOTP token.
      * @param {Object} config Configuration options.
      * @param {string} config.token Token value.
      * @param {Secret|string} config.secret Secret key.
      * @param {string} [config.algorithm='SHA1'] HMAC hashing algorithm.
      * @param {number} [config.digits=6] Token length.
      * @param {number} [config.period=30] Token time-step duration.
      * @param {number} [config.timestamp=Date.now] Timestamp value in milliseconds.
      * @param {number} [config.window=1] Window of counter values to test.
      * @param {number|null} [config.afterCounter] Reject tokens with a counter less than or equal to this value.
      * @param {(algorithm: string, key: Uint8Array, message: Uint8Array) => Uint8Array} [config.hmac] Custom HMAC function.
      * @returns {number|null} Token delta or null if it is not found in the search window, in which case it should be considered invalid.
      */
      static validate({ token: token2, secret, algorithm, digits, period = _TOTP.defaults.period, timestamp = Date.now(), window: window2, afterCounter, hmac }) {
        return HOTP.validate({
          token: token2,
          secret,
          algorithm,
          digits,
          counter: _TOTP.counter({
            period,
            timestamp
          }),
          window: window2,
          afterCounter,
          hmac
        });
      }
      /**
      * Validates a TOTP token.
      * @param {Object} config Configuration options.
      * @param {string} config.token Token value.
      * @param {number} [config.timestamp=Date.now] Timestamp value in milliseconds.
      * @param {number} [config.window=1] Window of counter values to test.
      * @param {number|null} [config.afterCounter] Reject tokens with a counter less than or equal to this value.
      * @returns {number|null} Token delta or null if it is not found in the search window, in which case it should be considered invalid.
      */
      validate({ token: token2, timestamp, window: window2, afterCounter }) {
        return _TOTP.validate({
          token: token2,
          secret: this.secret,
          algorithm: this.algorithm,
          digits: this.digits,
          period: this.period,
          timestamp,
          window: window2,
          afterCounter,
          hmac: this.hmac
        });
      }
      /**
      * Returns a Google Authenticator key URI.
      * @returns {string} URI.
      */
      toString() {
        const e = encodeURIComponent;
        return `otpauth://totp/${this.issuer.length > 0 ? this.issuerInLabel ? `${e(this.issuer)}:${e(this.label)}?issuer=${e(this.issuer)}&` : `${e(this.label)}?issuer=${e(this.issuer)}&` : `${e(this.label)}?`}secret=${e(this.secret.base32)}&algorithm=${e(this.algorithm)}&digits=${e(this.digits)}&period=${e(this.period)}`;
      }
      /**
      * Creates a TOTP object.
      * @param {Object} [config] Configuration options.
      * @param {string} [config.issuer=''] Account provider.
      * @param {string} [config.label='OTPAuth'] Account label.
      * @param {boolean} [config.issuerInLabel=true] Include issuer prefix in label.
      * @param {Secret|string} [config.secret=Secret] Secret key.
      * @param {string} [config.algorithm='SHA1'] HMAC hashing algorithm.
      * @param {number} [config.digits=6] Token length.
      * @param {number} [config.period=30] Token time-step duration.
      * @param {(algorithm: string, key: Uint8Array, message: Uint8Array) => Uint8Array} [config.hmac] Custom HMAC function.
      */
      constructor({ issuer = _TOTP.defaults.issuer, label = _TOTP.defaults.label, issuerInLabel = _TOTP.defaults.issuerInLabel, secret = new Secret2(), algorithm = _TOTP.defaults.algorithm, digits = _TOTP.defaults.digits, period = _TOTP.defaults.period, hmac } = {}) {
        this.issuer = issuer;
        this.label = label;
        this.issuerInLabel = issuerInLabel;
        this.secret = typeof secret === "string" ? Secret2.fromBase32(secret) : secret;
        this.algorithm = hmac ? algorithm : canonicalizeAlgorithm(algorithm);
        this.digits = digits;
        this.period = period;
        this.hmac = hmac;
      }
    };
    var OTPURI_REGEX = /^otpauth:\/\/([ht]otp)\/(.+)\?([A-Z0-9.~_-]+=[^?&]*(?:&[A-Z0-9.~_-]+=[^?&]*)*)$/i;
    var LONE_SURROGATE_REGEX = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:^|[^\uD800-\uDBFF])[\uDC00-\uDFFF]/;
    var SECRET_REGEX = /^[2-7A-Z]{2,}=*$/i;
    var ALGORITHM_REGEX = /^SHA(?:1|224|256|384|512|3-224|3-256|3-384|3-512)$/i;
    var ALGORITHM_CUSTOM_REGEX = /^[A-Z0-9]+(?:[_-][A-Z0-9]+)*$/i;
    var INTEGER_REGEX = /^[+-]?\d+$/;
    var POSITIVE_INTEGER_REGEX = /^\+?[1-9]\d*$/;
    var MAX_DIGITS = 10;
    var URI = class {
      /**
      * Parses a Google Authenticator key URI and returns an HOTP/TOTP object.
      * @param {string} uri Google Authenticator Key URI.
      * @param {Object} [config] Configuration options.
      * @param {(algorithm: string, key: Uint8Array, message: Uint8Array) => Uint8Array} [config.hmac] Custom HMAC function.
      * @returns {HOTP|TOTP} HOTP/TOTP object.
      */
      static parse(uri, { hmac } = {}) {
        let uriGroups;
        try {
          uriGroups = uri.match(OTPURI_REGEX);
        } catch (_) {
        }
        if (!Array.isArray(uriGroups) || LONE_SURROGATE_REGEX.test(uri)) {
          throw new URIError("Invalid URI format");
        }
        const uriType = uriGroups[1].toLowerCase();
        const uriLabel = uriGroups[2].split(/(?::|%3A) *(.+)/i, 2).map(decodeURIComponent);
        const uriParams = uriGroups[3].split("&").reduce((acc, cur) => {
          const pairArr = cur.split(/=(.*)/, 2).map(decodeURIComponent);
          const pairKey = pairArr[0].toLowerCase();
          const pairVal = pairArr[1];
          const pairAcc = acc;
          pairAcc[pairKey] = pairVal;
          return pairAcc;
        }, {});
        let OTP;
        const config = {};
        if (uriType === "hotp") {
          OTP = HOTP;
          const counter = Number.parseInt(uriParams.counter, 10);
          if (typeof uriParams.counter !== "undefined" && INTEGER_REGEX.test(uriParams.counter) && Number.isSafeInteger(counter)) {
            config.counter = counter;
          } else {
            throw new TypeError("Missing or invalid 'counter' parameter");
          }
        } else if (uriType === "totp") {
          OTP = TOTP2;
          if (typeof uriParams.period !== "undefined") {
            const period = Number.parseInt(uriParams.period, 10);
            if (POSITIVE_INTEGER_REGEX.test(uriParams.period) && Number.isSafeInteger(period)) {
              config.period = period;
            } else {
              throw new TypeError("Invalid 'period' parameter");
            }
          }
        } else {
          throw new TypeError("Unknown OTP type");
        }
        if (typeof uriParams.issuer !== "undefined") {
          config.issuer = uriParams.issuer;
        }
        if (uriLabel.length === 2) {
          config.label = uriLabel[1];
          if (typeof config.issuer === "undefined" || config.issuer === "") {
            config.issuer = uriLabel[0];
          } else if (uriLabel[0] === "") {
            config.issuerInLabel = false;
          }
        } else {
          config.label = uriLabel[0];
          if (typeof config.issuer !== "undefined" && config.issuer !== "") {
            config.issuerInLabel = false;
          }
        }
        if (typeof uriParams.secret !== "undefined" && SECRET_REGEX.test(uriParams.secret)) {
          config.secret = uriParams.secret;
        } else {
          throw new TypeError("Missing or invalid 'secret' parameter");
        }
        if (typeof uriParams.algorithm !== "undefined") {
          if ((hmac ? ALGORITHM_CUSTOM_REGEX : ALGORITHM_REGEX).test(uriParams.algorithm)) {
            config.algorithm = uriParams.algorithm;
          } else {
            throw new TypeError("Invalid 'algorithm' parameter");
          }
        }
        if (typeof uriParams.digits !== "undefined") {
          const digits = Number.parseInt(uriParams.digits, 10);
          if (POSITIVE_INTEGER_REGEX.test(uriParams.digits) && digits <= MAX_DIGITS) {
            config.digits = digits;
          } else {
            throw new TypeError("Invalid 'digits' parameter");
          }
        }
        if (typeof hmac !== "undefined") {
          config.hmac = hmac;
        }
        return new OTP(config);
      }
      /**
      * Converts an HOTP/TOTP object to a Google Authenticator key URI.
      * @param {HOTP|TOTP} otp HOTP/TOTP object.
      * @returns {string} Google Authenticator Key URI.
      */
      static stringify(otp2) {
        if (otp2 instanceof HOTP || otp2 instanceof TOTP2) {
          return otp2.toString();
        }
        throw new TypeError("Invalid 'HOTP/TOTP' object");
      }
    };
    var version = "9.6.0";
    exports2.HOTP = HOTP;
    exports2.Secret = Secret2;
    exports2.TOTP = TOTP2;
    exports2.URI = URI;
    exports2.version = version;
  }
});

// server.cjs
var http = require("node:http");
var { DatabaseSync } = require("node:sqlite");
var {
  randomBytes,
  createHash,
  createCipheriv,
  createDecipheriv,
  scrypt,
  timingSafeEqual
} = require("node:crypto");
var { promisify } = require("node:util");
var { join } = require("node:path");
var fs = require("node:fs");
var { TOTP, Secret } = require_otpauth_node();
var port = Number(process.env.BRIEFREADY_PORT || 43871);
var host = "127.0.0.1:" + port;
var origin = "http://" + host;
var dir = process.env.BRIEFREADY_DATA || join(
  __dirname,
  require("node:path").basename(__dirname) === "dist" ? "../data" : "data"
);
fs.mkdirSync(dir, { recursive: true, mode: 448 });
var db = new DatabaseSync(join(dir, "reviews.sqlite"));
db.exec(
  "CREATE TABLE IF NOT EXISTS accounts(name TEXT PRIMARY KEY, salt BLOB, verifier BLOB, factor TEXT, backups TEXT, lastStep INTEGER, draft TEXT)"
);
var get = (name) => db.prepare("SELECT * FROM accounts WHERE name=?").get(name);
var keyPath = join(dir, "local.key");
if (!fs.existsSync(keyPath)) {
  if (db.prepare("SELECT COUNT(*) AS n FROM accounts").get().n)
    throw Error("Restore the original local.key before starting.");
  fs.writeFileSync(keyPath, randomBytes(32), { flag: "wx", mode: 384 });
}
var master = fs.readFileSync(keyPath);
var page = () => fs.readFileSync(join(__dirname, "index.html"));
var sessions = /* @__PURE__ */ new Map();
var pending = /* @__PURE__ */ new Map();
var attempts = /* @__PURE__ */ new Map();
var hash = (text) => createHash("sha256").update(text).digest("hex");
var token = () => randomBytes(32).toString("hex");
var derive = (password, salt) => promisify(scrypt)(password, salt, 64, {
  N: 131072,
  r: 8,
  p: 1,
  maxmem: 192 * 1024 * 1024
});
function seal(key, value, label) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key, iv);
  c.setAAD(Buffer.from(label));
  const data = Buffer.concat([c.update(JSON.stringify(value)), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString("base64");
}
function read(key, value, label) {
  const b = Buffer.from(value, "base64"), c = createDecipheriv("aes-256-gcm", key, b.subarray(0, 12));
  c.setAAD(Buffer.from(label));
  c.setAuthTag(b.subarray(12, 28));
  return JSON.parse(
    Buffer.concat([c.update(b.subarray(28)), c.final()]).toString()
  );
}
function otp(name, secret) {
  return new TOTP({
    issuer: "BriefReady",
    label: name,
    secret,
    period: 30,
    digits: 6,
    algorithm: "SHA1"
  });
}
function check(name, secret, code) {
  if (!/^\d{6}$/.test(code)) return -1;
  const timestamp = Date.now(), delta = otp(name, secret).validate({ token: code, timestamp, window: 1 });
  return delta === null ? -1 : Math.floor(timestamp / 3e4) + delta;
}
var ttl = 30 * 60 * 1e3;
function clean() {
  for (const map of [pending, sessions, attempts])
    for (const [id, v] of map) if (v.expires <= Date.now()) map.delete(id);
}
setInterval(clean, 3e4).unref();
function limit(id, cap) {
  const item = attempts.get(id) || { expires: Date.now() + 6e4, count: 0 };
  attempts.set(id, item);
  return ++item.count > cap;
}
var working = false;
http.createServer(async (req, res) => {
  const reply = (status, value) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(value));
  };
  const fail = (message, status = 400) => reply(status, { error: message });
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
  );
  try {
    if (req.headers.host !== host) return fail("Invalid host", 403);
    if (req.method === "GET" && req.url === "/") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(page());
      return;
    }
    if (req.url === "/favicon.ico") {
      res.writeHead(204);
      res.end();
      return;
    }
    if (req.method !== "POST" || req.headers.origin !== origin || req.headers["content-type"] !== "application/json")
      return fail("Open BriefReady on its local address.", 403);
    let size = 0;
    const parts = [];
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 12e6)
        return fail("Draft too large. Export a copy.", 413);
      parts.push(chunk);
    }
    const body = JSON.parse(Buffer.concat(parts).toString());
    clean();
    const id = hash(
      (req.headers.cookie || "").match(
        /(?:^|; )br_session=([a-f0-9]{64})/
      )?.[1] || ""
    );
    const session = sessions.get(id);
    const route = req.url;
    if (route === "/api/session") {
      if (!session) return reply(200, {});
      const draft = get(session.name).draft;
      return reply(200, {
        name: session.name,
        expires: session.expires,
        review: draft ? read(session.key, draft, session.name) : null
      });
    }
    if (route === "/api/logout") {
      sessions.delete(id);
      res.setHeader(
        "Set-Cookie",
        "br_session=; Path=/; SameSite=Strict; HttpOnly; Max-Age=0"
      );
      return reply(200, {});
    }
    if (route === "/api/save") {
      if (!session || session.name !== body.name)
        return fail("Sign in again.", 401);
      if (!body.review || !Array.isArray(body.review.messages))
        return fail("Invalid review");
      db.prepare("UPDATE accounts SET draft=? WHERE name=?").run(
        seal(session.key, body.review, session.name),
        session.name
      );
      return reply(200, { expires: session.expires });
    }
    if (!["/api/register", "/api/verify", "/api/login"].includes(route))
      return fail("Unknown request", 404);
    if (working)
      return fail("Another login is processing. Try again in a moment.", 429);
    if (limit("global", 30))
      return fail("Please wait a minute before trying again.", 429);
    const code = String(body.code || "").trim();
    let name, keys, codes;
    if (route === "/api/verify") {
      const entry = pending.get(body.ticket);
      if (!entry) return fail("Setup expired. Start a new registration.");
      if (++entry.tries > 5) {
        pending.delete(body.ticket);
        return fail("Start a new registration.");
      }
      name = entry.name;
      keys = entry.keys;
      const step = check(name, entry.secret, code);
      if (step < 0)
        return fail("Check the six digits and your device clock.");
      if (get(name)) return fail("Name already registered. Sign in instead.");
      pending.delete(body.ticket);
      codes = Array.from(
        { length: 6 },
        () => randomBytes(10).toString("hex")
      );
      db.prepare("INSERT INTO accounts VALUES(?,?,?,?,?,?,NULL)").run(
        name,
        entry.salt,
        keys.subarray(0, 32),
        seal(master, entry.secret, name),
        JSON.stringify(codes.map(hash)),
        step
      );
    } else {
      name = String(body.name || "").trim().toLowerCase();
      if (!/^[a-z0-9_.-]{3,32}$/.test(name))
        return fail(
          "Use 3\u201332 letters, digits, periods, underscores or hyphens."
        );
      if (typeof body.password !== "string" || body.password.length < 12 || body.password.length > 128)
        return fail("Use a password of 12\u2013128 characters.");
      if (limit("user:" + name, 6))
        return fail("Please wait a minute before trying again.", 429);
      const row = get(name), salt = row?.salt || randomBytes(16);
      working = true;
      try {
        keys = await derive(body.password, salt);
      } finally {
        working = false;
      }
      if (route === "/api/register") {
        if (row)
          return fail("Username unavailable. Pick another or sign in.");
        const secret = new Secret({ size: 20 }).base32, ticket = token();
        pending.set(ticket, {
          name,
          salt,
          keys,
          secret,
          tries: 0,
          expires: Date.now() + 3e5
        });
        return reply(200, {
          ticket,
          secret,
          uri: otp(name, secret).toString()
        });
      }
      const invalid = () => fail(
        "Check your username, password and code. Use a fresh code or an unused recovery code.",
        401
      );
      if (!row || !timingSafeEqual(keys.subarray(0, 32), row.verifier))
        return invalid();
      const step = check(name, read(master, row.factor, name), code);
      if (step > row.lastStep)
        db.prepare("UPDATE accounts SET lastStep=? WHERE name=?").run(
          step,
          name
        );
      else {
        const backups = JSON.parse(row.backups), index = backups.indexOf(hash(code.toLowerCase()));
        if (index < 0) return invalid();
        backups.splice(index, 1);
        db.prepare("UPDATE accounts SET backups=? WHERE name=?").run(
          JSON.stringify(backups),
          name
        );
      }
    }
    const sid = token();
    sessions.delete(id);
    sessions.set(hash(sid), {
      name,
      key: keys.subarray(32),
      expires: Date.now() + ttl
    });
    res.setHeader(
      "Set-Cookie",
      "br_session=" + sid + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=1800"
    );
    return reply(200, { name, codes });
  } catch {
    return fail("Request failed. Check the local server and try again.", 500);
  }
}).listen(
  port,
  "127.0.0.1",
  () => console.log("BriefReady is ready at " + origin + "/")
);
