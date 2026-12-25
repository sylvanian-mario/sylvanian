// Compiles a dart2wasm-generated main module from `source` which can then
// be instantiated via the `instantiate` method.
//
// `source` needs to be a `Response` object (or promise thereof) e.g. created
// via the `fetch()` JS API.
export async function compileStreaming(source) {
  const builtins = {builtins: ['js-string'], importedStringConstants: ''};
  return new CompiledApp(
      await _compileStreaming(source, builtins), builtins);
}

// Compiles a dart2wasm-generated wasm module from `bytes` which is then
// instantiable via the `instantiate` method.
export async function compile(bytes) {
  const builtins = {builtins: ['js-string'], importedStringConstants: ''};
  return new CompiledApp(await WebAssembly.compile(bytes, builtins), builtins);
}

let _isCompileStreamingSupported;
async function _compileStreaming(source, builtins) {
  _isCompileStreamingSupported ??= WebAssembly.compileStreaming(
    new Response(
      new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,2,23,1,14,119,97,115,109,58,106,115,45,115,116,114,105,110,103,4,99,97,115,116,0,0]),
      {headers: {'Content-Type': 'application/wasm'}},
    ),
    builtins,
  ).then(() => false, (e) => e instanceof WebAssembly.CompileError);
  if (await _isCompileStreamingSupported) {
    return WebAssembly.compileStreaming(source, builtins);
  }
  return WebAssembly.compile(await (await source).arrayBuffer(), builtins);
}

class CompiledApp {
  constructor(module, builtins) {
    this.module = module;
    this.builtins = builtins;
  }

  // The second argument is an options object containing:
  // `loadDeferredModules` is a JS function that takes an array of module names
  //   matching wasm files produced by the dart2wasm compiler. It also takes a
  //   callback that should be invoked for each loaded module with 2 arguments:
  //   (1) the module name, (2) the loaded module in a format supported by
  //   `WebAssembly.compile` or `WebAssembly.compileStreaming`. The callback
  //   returns a Promise that resolves when the module is instantiated.
  //   loadDeferredModules should return a Promise that resolves when all the
  //   modules have been loaded and the callback promises have resolved.
  // `loadDeferredId` is a JS function that takes load ID produced by the
  //   compiler when the `use-load-ids` option is passed. Each load ID maps to
  //   one or more wasm files as specified in the emitted JSON file. It also
  //   takes a callback that should be invoked for each loaded module with 2
  //   arguments: (1) the module name, (2) the loaded module in a format
  //   supported by `WebAssembly.compile` or `WebAssembly.compileStreaming`.
  //   The callback returns a Promise that resolves when the module is
  //   instantiated.
  //   loadDeferredId should return a Promise that resolves when all the
  //   modules have been loaded and the callback promises have resolved.
  async instantiate(additionalImports, {loadDeferredModules, loadDeferredId} = {}) {
    let dartInstance;

    // Prints to the console
    function printToConsole(value) {
      if (typeof dartPrint == "function") {
        dartPrint(value);
        return;
      }
      if (typeof console == "object" && typeof console.log != "undefined") {
        console.log(value);
        return;
      }
      if (typeof print == "function") {
        print(value);
        return;
      }

      throw "Unable to print message: " + value;
    }

    // A special symbol attached to functions that wrap Dart functions.
    const jsWrappedDartFunctionSymbol = Symbol("JSWrappedDartFunction");

    function finalizeWrapper(dartFunction, wrapped) {
      wrapped.dartFunction = dartFunction;
      wrapped[jsWrappedDartFunctionSymbol] = true;
      return wrapped;
    }

    // Imports
    const dart2wasm = {
            AB: b => !!b,
      AC: Function.prototype.call.bind(DataView.prototype.setInt16),
      AD: x0 => x0.height,
      AE: x0 => x0.computedStyleMap(),
      AF: x0 => x0.clientX,
      AG: x0 => x0.current(),
      AH: x0 => x0.selectionEnd,
      AI: (x0,x1,x2,x3) => x0.initEvent(x1,x2,x3),
      AJ: (a, s, e) => a.slice(s, e),
      AK: () => globalThis.window.ImageDecoder,
      AL: x0 => x0.name,
      AM: x0 => x0.type,
      AN: x0 => x0.routeUrlStrategy,
      AO: (x0,x1) => x0.append(x1),
      AP: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      AQ: (x0,x1,x2) => x0.setProperty(x1,x2),
      AR: x0 => x0.active,
      AS: x0 => x0.x,
      AT: (x0,x1,x2) => ({mimeType: x0,audioBitsPerSecond: x1,bitsPerSecond: x2}),
      AU: (x0,x1) => x0.clearWatch(x1),
      AV: x0 => x0.zoom,
      AW: x0 => x0.fontManifest,
      B: s => printToConsole(s),
      BB: () => globalThis.document,
      BC: Function.prototype.call.bind(DataView.prototype.setUint16),
      BD: x0 => x0.width,
      BE: (x0,x1) => x0.get(x1),
      BF: x0 => x0.changedTouches,
      BG: (x0,x1) => new Intl.v8BreakIterator(x0,x1),
      BH: (x0,x1) => { x0.name = x1 },
      BI: x0 => x0.readText(),
      BJ: (x0,x1,x2,x3) => x0.putImageData(x1,x2,x3),
      BK: (a, i, v) => a.splice(i, 0, v),
      BL: x0 => ({create: x0}),
      BM: x0 => x0.blob(),
      BN: () => {
        // On browsers return `globalThis.location.href`
        if (globalThis.location != null) {
          return globalThis.location.href;
        }
        return null;
      },
      BO: x0 => x0.head,
      BP: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      BQ: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      BR: x0 => x0.canvasKitMaximumSurfaces,
      BS: x0 => new Magnetometer(x0),
      BT: (x0,x1) => new MediaRecorder(x0,x1),
      BU: x0 => globalThis.Intl.supportedValuesOf(x0),
      BV: x0 => x0.zoom,
      BW: x0 => x0.assetManifest,
      C: Function.prototype.call.bind(Number.prototype.toString),
      CB: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      CC: Function.prototype.call.bind(DataView.prototype.setUint8),
      CD: x0 => x0.screen,
      CE: (o, p) => p in o,
      CF: x0 => x0.key,
      CG: x0 => x0.v8BreakIterator,
      CH: (x0,x1) => { x0.placeholder = x1 },
      CI: x0 => x0.clipboard,
      CJ: x0 => x0.arrayBuffer(),
      CK: Function.prototype.call.bind(DataView.prototype.getBigUint64),
      CL: (x0,x1,x2) => x0.getDirectoryHandle(x1,x2),
      CM: (x0,x1,x2) => x0.slice(x1,x2),
      CN: x0 => x0.load(),
      CO: (x0,x1) => { x0.src = x1 },
      CP: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      CQ: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1) { return wasmFunction(f,arguments.length,x0,x1) }),
      CR: x0 => x0.nextSibling,
      CS: x0 => x0.start(),
      CT: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      CU: () => globalThis.Intl.DateTimeFormat(),
      CV: (x0,x1) => x0.lock(x1),
      CW: x0 => x0.buildConfig,
      D: Function.prototype.call.bind(BigInt.prototype.toString),
      DB: (x0,x1) => x0.focus(x1),
      DC: Function.prototype.call.bind(DataView.prototype.setInt8),
      DD: o => {
        if (o === null || o === undefined) return 0;
        if (typeof(o) === 'string') return 1;
        return 2;
      },
      DE: (x0,x1) => { x0.textContent = x1 },
      DF: x0 => x0.identifier,
      DG: () => globalThis.Intl,
      DH: (x0,x1) => { x0.autocomplete = x1 },
      DI: (x0,x1) => x0.writeText(x1),
      DJ: (x0,x1) => x0.transferFromImageBitmap(x1),
      DK: x0 => x0.webSocketEndpoint,
      DL: x0 => x0.getDirectory(),
      DM: (x0,x1) => x0.getRandomValues(x1),
      DN: x0 => x0.remove(),
      DO: (x0,x1) => { x0.type = x1 },
      DP: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      DQ: x0 => new MutationObserver(x0),
      DR: (x0,x1) => x0.debug(x1),
      DS: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      DT: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      DU: x0 => x0.resolvedOptions(),
      DV: x0 => x0.requestFullscreen(),
      DW: x0 => x0.length,
      E: (exn) => {
        let stackString = exn.toString();
        let frames = stackString.split('\n');
        let drop = 4;
        if (frames[0].startsWith('Error')) {
            drop += 1;
        }
        return frames.slice(drop).join('\n');
      },
      EB: () => ({}),
      EC: Function.prototype.call.bind(DataView.prototype.getInt8),
      ED: x0 => x0.tabIndex,
      EE: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      EF: x0 => x0.touches,
      EG: (x0,x1) => x0.segment(x1),
      EH: (x0,x1) => { x0.name = x1 },
      EI: x0 => x0.unlock(),
      EJ: x0 => x0.rasterEndMilliseconds,
      EK: x0 => x0.protocol,
      EL: (x0,x1) => x0.removeEntry(x1),
      EM: () => globalThis.crypto,
      EN: (o, p) => delete o[p],
      EO: (x0,x1) => { x0.charset = x1 },
      EP: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      EQ: x0 => ({childList: x0}),
      ER: x0 => x0.hostElement,
      ES: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      ET: (x0,x1) => x0.start(x1),
      EU: x0 => x0.timeZone,
      EV: x0 => x0.orientation,
      EW: x0 => x0.getReader(),
      F: () => new Error().stack,
      FB: (o, p, v) => o[p] = v,
      FC: o => {
        if (o === null || o === undefined) return 0;
        if (o instanceof Int8Array) return 1;
        return 2;
      },
      FD: (x0,x1) => x0.contains(x1),
      FE: x0 => x0.matches,
      FF: x0 => x0.pressure,
      FG: x0 => x0.index,
      FH: (x0,x1) => { x0.placeholder = x1 },
      FI: (x0,x1) => x0.lock(x1),
      FJ: x0 => x0.rasterStartMilliseconds,
      FK: (x0,x1,x2) => x0.close(x1,x2),
      FL: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      FM: l => new DataView(new ArrayBuffer(l)),
      FN: (x0,x1) => { x0.src = x1 },
      FO: (x0,x1) => { x0.async = x1 },
      FP: (x0,x1,x2,x3,x4,x5,x6,x7,x8,x9,x10,x11,x12,x13,x14,x15,x16,x17,x18,x19,x20) => x0.call(x1,x2,x3,x4,x5,x6,x7,x8,x9,x10,x11,x12,x13,x14,x15,x16,x17,x18,x19,x20),
      FQ: (x0,x1,x2) => x0.observe(x1,x2),
      FR: x0 => x0.location,
      FS: (x0,x1) => { x0.onerror = x1 },
      FT: x0 => x0.createAnalyser(),
      FU: (x0,x1) => x0.getRandomValues(x1),
      FV: x0 => x0.unlock(),
      FW: x0 => x0.value,
      G: s => JSON.stringify(s),
      GB: () => [],
      GC: (o, start, length) => new Float64Array(o.buffer, o.byteOffset + start, length),
      GD: x0 => x0.activeElement,
      GE: (x0,x1) => x0.matchMedia(x1),
      GF: x0 => x0.tiltY,
      GG: x0 => x0.next(),
      GH: (x0,x1) => { x0.spellcheck = x1 },
      GI: x0 => x0.orientation,
      GJ: x0 => x0.imageBitmaps,
      GK: x0 => x0.close(),
      GL: (x0,x1,x2) => x0.request(x1,x2),
      GM: x0 => globalThis.URL.createObjectURL(x0),
      GN: x0 => x0.pause(),
      GO: x0 => x0.message,
      GP: o => {
        if (o === null || o === undefined) return 0;
        if (o instanceof DataView) return 1;
        return 2;
      },
      GQ: x0 => x0.document,
      GR: (x0,x1) => x0.getModifierState(x1),
      GS: (x0,x1) => { x0.onreading = x1 },
      GT: (x0,x1) => { x0.smoothingTimeConstant = x1 },
      GU: (x0,x1,x2,x3) => x0.encrypt(x1,x2,x3),
      GV: (x0,x1) => { x0.srcObject = x1 },
      GW: x0 => x0.done,
      H: Function.prototype.call.bind(Number.prototype.toString),
      HB: (a, i) => a.push(i),
      HC: (o, start, length) => new Float32Array(o.buffer, o.byteOffset + start, length),
      HD: x0 => x0.parentNode,
      HE: x0 => x0.matches,
      HF: x0 => x0.tiltX,
      HG: x0 => x0.value,
      HH: (x0,x1) => { x0.disabled = x1 },
      HI: (x0,x1) => x0.querySelector(x1),
      HJ: (x0,x1) => { x0.height = x1 },
      HK: (x0,x1) => x0.send(x1),
      HL: x0 => ({create: x0}),
      HM: x0 => x0.read(),
      HN: x0 => x0.exitFullscreen(),
      HO: x0 => x0.error,
      HP: (x0,x1,x2,x3,x4) => x0.call(x1,x2,x3,x4),
      HQ: x0 => x0.scrollY,
      HR: x0 => x0.metaKey,
      HS: x0 => x0.z,
      HT: (x0,x1) => { x0.fftSize = x1 },
      HU: x0 => x0.subtle,
      HV: x0 => x0.srcObject,
      HW: x0 => x0.read(),
      I: Function.prototype.call.bind(String.prototype.indexOf),
      IB: x0 => new Int8Array(x0),
      IC: (o, start, length) => new Uint32Array(o.buffer, o.byteOffset + start, length),
      ID: x0 => x0.tagName,
      IE: o => typeof o === 'function' && o[jsWrappedDartFunctionSymbol] === true,
      IF: x0 => x0.pointerType,
      IG: x0 => x0.done,
      IH: (x0,x1,x2) => x0.setSelectionRange(x1,x2),
      II: (x0,x1) => { x0.title = x1 },
      IJ: (x0,x1) => { x0.width = x1 },
      IK: () => new Array(),
      IL: (x0,x1,x2) => x0.getFileHandle(x1,x2),
      IM: (x0,x1) => x0.getType(x1),
      IN: (x0,x1,x2,x3) => x0.drawImage(x1,x2,x3),
      IO: x0 => x0.playbackRate,
      IP: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1) { return wasmFunction(f,arguments.length,x0,x1) }),
      IQ: x0 => x0.scrollX,
      IR: x0 => x0.altKey,
      IS: x0 => x0.y,
      IT: (x0,x1) => { x0.onstop = x1 },
      IU: (x0,x1,x2,x3,x4,x5,x6,x7) => x0.unwrapKey(x1,x2,x3,x4,x5,x6,x7),
      IV: (x0,x1,x2) => x0.translate(x1,x2),
      IW: x0 => x0.body,
      J: (s, p, i) => s.lastIndexOf(p, i),
      JB: (jsArray, jsArrayOffset, wasmArray, wasmArrayOffset, length) => {
        const getValue = dartInstance.exports.$wasmI8ArrayGet;
        for (let i = 0; i < length; i++) {
          jsArray[jsArrayOffset + i] = getValue(wasmArray, wasmArrayOffset + i);
        }
      },
      JC: (o, start, length) => new Int32Array(o.buffer, o.byteOffset + start, length),
      JD: x0 => x0.target,
      JE: f => f.dartFunction,
      JF: x0 => x0.pointerId,
      JG: (o, m, a) => o[m].apply(o, a),
      JH: (x0,x1,x2) => x0.setSelectionRange(x1,x2),
      JI: (x0,x1) => x0.vibrate(x1),
      JJ: x0 => x0.convertToBlob(),
      JK: (x0,x1) => new WebSocket(x0,x1),
      JL: x0 => x0.createWritable(),
      JM: x0 => x0.types,
      JN: (x0,x1) => x0.toDataURL(x1),
      JO: x0 => x0.volume,
      JP: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1) { return wasmFunction(f,arguments.length,x0,x1) }),
      JQ: (x0,x1) => { x0.backgroundColor = x1 },
      JR: x0 => x0.ctrlKey,
      JS: x0 => x0.x,
      JT: x0 => x0.mimeType,
      JU: (x0,x1,x2,x3,x4,x5) => x0.importKey(x1,x2,x3,x4,x5),
      JV: (x0,x1,x2) => x0.scale(x1,x2),
      JW: x0 => x0.assetBase,
      K: o => o,
      KB: x0 => new Uint8Array(x0),
      KC: (o, start, length) => new Uint16Array(o.buffer, o.byteOffset + start, length),
      KD: x0 => x0.clientY,
      KE: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      KF: x0 => x0.getCoalescedEvents(),
      KG: x0 => x0.iterator,
      KH: x0 => x0.data,
      KI: x0 => x0.content,
      KJ: (x0,x1,x2) => new ImageData(x0,x1,x2),
      KK: x0 => x0.reason,
      KL: (x0,x1) => x0.write(x1),
      KM: x0 => x0.clipboard,
      KN: (x0,x1) => x0.getContext(x1),
      KO: (x0,x1) => x0.end(x1),
      KP: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1) { return wasmFunction(f,arguments.length,x0,x1) }),
      KQ: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      KR: x0 => x0.isComposing,
      KS: x0 => new LinearAccelerationSensor(x0),
      KT: (x0,x1) => { x0.ondataavailable = x1 },
      KU: (x0,x1,x2,x3) => x0.generateKey(x1,x2,x3),
      KV: (x0,x1,x2,x3,x4,x5) => x0.drawImage(x1,x2,x3,x4,x5),
      KW: x0 => x0.loader,
      L: o => {
        if (o === undefined || o === null) return 0;
        if (typeof o === 'number') return 1;
        return 2;
      },
      LB: x0 => new Uint8ClampedArray(x0),
      LC: (o, start, length) => new Int16Array(o.buffer, o.byteOffset + start, length),
      LD: x0 => x0.clientX,
      LE: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1) { return wasmFunction(f,arguments.length,x0,x1) }),
      LF: s => s.trimLeft(),
      LG: () => globalThis.Symbol,
      LH: s => {
        if (/[[\]{}()*+?.\\^$|]/.test(s)) {
            s = s.replace(/[[\]{}()*+?.\\^$|]/g, '\\$&');
        }
        return s;
      },
      LI: x0 => x0.document,
      LJ: (x0,x1) => x0.getContext(x1),
      LK: x0 => x0.code,
      LL: x0 => x0.close(),
      LM: x0 => new ClipboardItem(x0),
      LN: (x0,x1) => { x0.height = x1 },
      LO: x0 => x0.length,
      LP: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1) { return wasmFunction(f,arguments.length,x0,x1) }),
      LQ: x0 => x0.href,
      LR: x0 => x0.code,
      LS: x0 => x0.start(),
      LT: x0 => x0.data,
      LU: (x0,x1,x2,x3,x4) => x0.wrapKey(x1,x2,x3,x4),
      LV: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      LW: () => globalThis._flutter,
      M: x0 => x0.index,
      MB: x0 => new Int16Array(x0),
      MC: (o, start, length) => new Uint8ClampedArray(o.buffer, o.byteOffset + start, length),
      MD: (x0,x1,x2) => x0.addEventListener(x1,x2),
      ME: (p, s, f) => p.then(s, (e) => f(e, e === undefined)),
      MF: s => s.toUpperCase(),
      MG: (x0,x1) => new Intl.Segmenter(x0,x1),
      MH: x0 => x0.keyCode,
      MI: (a, i) => a.splice(i, 1)[0],
      MJ: (x0,x1) => new OffscreenCanvas(x0,x1),
      MK: (x0,x1,x2,x3) => x0.addEventListener(x1,x2,x3),
      ML: x0 => x0.abort(),
      MM: (x0,x1) => x0.write(x1),
      MN: x0 => x0.videoHeight,
      MO: x0 => x0.buffered,
      MP: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1) { return wasmFunction(f,arguments.length,x0,x1) }),
      MQ: x0 => x0.location,
      MR: x0 => x0.repeat,
      MS: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      MT: x0 => globalThis.MediaRecorder.isTypeSupported(x0),
      MU: (x0,x1,x2) => x0.exportKey(x1,x2),
      MV: (x0,x1,x2) => x0.toBlob(x1,x2),
      N: o => String(o),
      NB: (jsArray, jsArrayOffset, wasmArray, wasmArrayOffset, length) => {
        const getValue = dartInstance.exports.$wasmI16ArrayGet;
        for (let i = 0; i < length; i++) {
          jsArray[jsArrayOffset + i] = getValue(wasmArray, wasmArrayOffset + i);
        }
      },
      NC: (o, start, length) => new Uint8Array(o.buffer, o.byteOffset + start, length),
      ND: (x0,x1,x2) => x0.setAttribute(x1,x2),
      NE: (o, i) => o[i],
      NF: x0 => x0.pop(),
      NG: x0 => x0.Segmenter,
      NH: (x0,x1) => x0.scrollIntoView(x1),
      NI: (a, l) => a.length = l,
      NJ: x0 => x0.allocationSize(),
      NK: (x0,x1,x2,x3) => x0.removeEventListener(x1,x2,x3),
      NL: (x0,x1) => x0.getFileHandle(x1),
      NM: x0 => x0.naturalHeight,
      NN: (x0,x1) => { x0.width = x1 },
      NO: x0 => x0.duration,
      NP: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1) { return wasmFunction(f,arguments.length,x0,x1) }),
      NQ: x0 => x0.contentWindow,
      NR: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      NS: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      NT: x0 => x0.disconnect(),
      NU: x0 => x0.crypto,
      NV: x0 => ({torch: x0}),
      O: o => o === undefined,
      OB: x0 => new Uint16Array(x0),
      OC: (o, start, length) => new Int8Array(o.buffer, o.byteOffset + start, length),
      OD: (x0,x1) => x0.closest(x1),
      OE: o => o.length,
      OF: x0 => x0.flags,
      OG: x0 => x0.buffer,
      OH: x0 => x0.multiViewEnabled,
      OI: (x0,x1) => x0.createElement(x1),
      OJ: (x0,x1) => x0.copyTo(x1),
      OK: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      OL: x0 => x0.arrayBuffer(),
      OM: x0 => x0.naturalWidth,
      ON: x0 => x0.videoWidth,
      OO: x0 => x0.currentTime,
      OP: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1) { return wasmFunction(f,arguments.length,x0,x1) }),
      OQ: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      OR: x0 => globalThis.Wakelock.toggle(x0),
      OS: (x0,x1) => { x0.onerror = x1 },
      OT: x0 => x0.state,
      OU: x0 => x0.isSecureContext,
      OV: (x0,x1) => x0.applyConstraints(x1),
      P: (x0,x1) => x0.exec(x1),
      PB: x0 => new Int32Array(x0),
      PC: (x0,x1) => x0.querySelector(x1),
      PD: (ms, c) =>
      setTimeout(() => dartInstance.exports.$invokeCallback(c),ms),
      PE: o => {
        if (o === undefined) return 1;
        var type = typeof o;
        if (type === 'boolean') return 2;
        if (type === 'number') return 3;
        if (type === 'string') return 4;
        if (o instanceof Array) return 5;
        if (ArrayBuffer.isView(o)) {
          if (o instanceof Int8Array) return 6;
          if (o instanceof Uint8Array) return 7;
          if (o instanceof Uint8ClampedArray) return 8;
          if (o instanceof Int16Array) return 9;
          if (o instanceof Uint16Array) return 10;
          if (o instanceof Int32Array) return 11;
          if (o instanceof Uint32Array) return 12;
          if (o instanceof Float32Array) return 13;
          if (o instanceof Float64Array) return 14;
          if (o instanceof DataView) return 15;
        }
        if (o instanceof ArrayBuffer) return 16;
        // Feature check for `SharedArrayBuffer` before doing a type-check.
        if (globalThis.SharedArrayBuffer !== undefined &&
            o instanceof SharedArrayBuffer) {
            return 17;
        }
        if (o instanceof Promise) return 18;
        return 19;
      },
      PF: (a, s) => a.join(s),
      PG: x0 => x0.wasmMemory,
      PH: (x0,x1) => x0.replaceWith(x1),
      PI: (x0,x1) => x0.append(x1),
      PJ: (x0,x1) => { x0.height = x1 },
      PK: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      PL: () => new FileReader(),
      PM: (x0,x1) => { x0.pointerEvents = x1 },
      PN: (x0,x1) => x0.createElement(x1),
      PO: (x0,x1) => { x0.border = x1 },
      PP: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1) { return wasmFunction(f,arguments.length,x0,x1) }),
      PQ: x0 => x0.start(),
      PR: (x0,x1) => x0.querySelector(x1),
      PS: (x0,x1) => { x0.onreading = x1 },
      PT: x0 => x0.resume(),
      PU: (x0,x1,x2,x3) => x0.decrypt(x1,x2,x3),
      PV: x0 => x0.torch,
      Q: (x0,x1) => { x0.lastIndex = x1 },
      QB: (jsArray, jsArrayOffset, wasmArray, wasmArrayOffset, length) => {
        const getValue = dartInstance.exports.$wasmI32ArrayGet;
        for (let i = 0; i < length; i++) {
          jsArray[jsArrayOffset + i] = getValue(wasmArray, wasmArrayOffset + i);
        }
      },
      QC: (x0,x1) => x0.item(x1),
      QD: (handle) => clearTimeout(handle),
      QE: x0 => x0.language,
      QF: (x0,x1) => x0.error(x1),
      QG: () => globalThis.window._flutter_skwasmInstance,
      QH: (x0,x1) => { x0.className = x1 },
      QI: (x0,x1,x2) => x0.insertRule(x1,x2),
      QJ: (x0,x1) => { x0.width = x1 },
      QK: (o, t) => typeof o === t,
      QL: (x0,x1) => x0.readAsArrayBuffer(x1),
      QM: (x0,x1) => { x0.src = x1 },
      QN: x0 => x0.play(),
      QO: (x0,x1) => { x0.height = x1 },
      QP: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1) { return wasmFunction(f,arguments.length,x0,x1) }),
      QQ: (x0,x1) => globalThis.Object.is(x0,x1),
      QR: () => globalThis.Wakelock.enabled(),
      QS: x0 => x0.z,
      QT: x0 => x0.resume(),
      QU: (x0,x1) => x0.querySelector(x1),
      QV: x0 => ({mimeType: x0}),
      R: o => o,
      RB: x0 => new Uint32Array(x0),
      RC: x0 => x0.length,
      RD: x0 => x0.maxTouchPoints,
      RE: (x0,x1,x2,x3) => x0.register(x1,x2,x3),
      RF: () => globalThis.console,
      RG: () => new TextDecoder(),
      RH: (x0,x1) => { x0.action = x1 },
      RI: (x0,x1) => x0.add(x1),
      RJ: (x0,x1) => x0.toDataURL(x1),
      RK: x0 => x0.data,
      RL: x0 => x0.result,
      RM: x0 => x0.src,
      RN: x0 => x0.message,
      RO: (x0,x1) => { x0.width = x1 },
      RP: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      RQ: x0 => globalThis.JSON.stringify(x0),
      RR: (x0,x1) => x0.canShare(x1),
      RS: x0 => x0.y,
      RT: x0 => x0.suspend(),
      RU: (x0,x1) => x0.removeChild(x1),
      RV: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      S: (s, m) => {
        try {
          return new RegExp(s, m);
        } catch (e) {
          return String(e);
        }
      },
      SB: x0 => new Float32Array(x0),
      SC: (x0,x1) => x0.querySelectorAll(x1),
      SD: x0 => x0.platform,
      SE: () => globalThis.window.FinalizationRegistry,
      SF: s => s.trimRight(),
      SG: (map, o, v) => map.set(o, v),
      SH: (x0,x1) => { x0.method = x1 },
      SI: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      SJ: (x0,x1,x2,x3) => x0.drawImage(x1,x2,x3),
      SK: x0 => x0.readyState,
      SL: () => new XMLHttpRequest(),
      SM: x0 => x0.decode(),
      SN: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1) { return wasmFunction(f,arguments.length,x0,x1) }),
      SO: x0 => x0.style,
      SP: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      SQ: (x0,x1) => x0.getElementById(x1),
      SR: (x0,x1) => x0.share(x1),
      SS: x0 => x0.x,
      ST: x0 => x0.pause(),
      SU: x0 => x0.firstChild,
      SV: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      T: o => o instanceof RegExp,
      TB: (jsArray, jsArrayOffset, wasmArray, wasmArrayOffset, length) => {
        const getValue = dartInstance.exports.$wasmF32ArrayGet;
        for (let i = 0; i < length; i++) {
          jsArray[jsArrayOffset + i] = getValue(wasmArray, wasmArrayOffset + i);
        }
      },
      TC: (x0,x1) => x0.getAttribute(x1),
      TD: s => new Date(s * 1000).getTimezoneOffset() * 60,
      TE: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      TF: x0 => x0.blur(),
      TG: (map, o) => map.get(o),
      TH: (x0,x1) => { x0.noValidate = x1 },
      TI: (x0,x1,x2) => x0.addEventListener(x1,x2),
      TJ: (x0,x1,x2,x3,x4,x5,x6,x7,x8,x9) => x0.drawImage(x1,x2,x3,x4,x5,x6,x7,x8,x9),
      TK: (x0,x1) => { x0.binaryType = x1 },
      TL: (x0,x1,x2,x3) => x0.open(x1,x2,x3),
      TM: (x0,x1,x2,x3) => x0.open(x1,x2,x3),
      TN: x0 => ({xhrSetup: x0}),
      TO: (x0,x1) => { x0.controls = x1 },
      TP: (x0,x1,x2,x3,x4,x5,x6,x7,x8,x9,x10,x11,x12) => x0.call(x1,x2,x3,x4,x5,x6,x7,x8,x9,x10,x11,x12),
      TQ: (x0,x1) => { x0.textContent = x1 },
      TR: (o, a) => o + a,
      TS: x0 => ({name: x0}),
      TT: x0 => x0.enumerateDevices(),
      TU: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      TV: x0 => x0.start(),
      U: (string, times) => string.repeat(times),
      UB: x0 => new Float64Array(x0),
      UC: x0 => x0.remove(),
      UD: Date.now,
      UE: x0 => new window.FinalizationRegistry(x0),
      UF: x0 => x0.button,
      UG: () => new WeakMap(),
      UH: Function.prototype.call.bind(DataView.prototype.getBigInt64),
      UI: x0 => x0.preventDefault(),
      UJ: (x0,x1) => x0.getContext(x1),
      UK: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      UL: x0 => x0.send(),
      UM: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      UN: x0 => new Hls(x0),
      UO: (x0,x1,x2) => x0.call(x1,x2),
      UP: x0 => x0.call(),
      UQ: x0 => x0.isTrusted,
      UR: x0 => x0.children,
      US: (x0,x1) => x0.query(x1),
      UT: x0 => x0.label,
      UU: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      UV: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      V: o => o,
      VB: (jsArray, jsArrayOffset, wasmArray, wasmArrayOffset, length) => {
        const getValue = dartInstance.exports.$wasmF64ArrayGet;
        for (let i = 0; i < length; i++) {
          jsArray[jsArrayOffset + i] = getValue(wasmArray, wasmArrayOffset + i);
        }
      },
      VC: (x0,x1) => x0.appendChild(x1),
      VD: (x0,x1) => x0.contains(x1),
      VE: (x0,x1) => x0.unregister(x1),
      VF: (x0,x1) => x0.prepend(x1),
      VG: (d, digits) => d.toFixed(digits),
      VH: Function.prototype.call.bind(DataView.prototype.setBigInt64),
      VI: x0 => x0.createRange(),
      VJ: x0 => x0.displayHeight,
      VK: (x0,x1,x2,x3) => globalThis.jsConnect(x0,x1,x2,x3),
      VL: x0 => x0.type,
      VM: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      VN: (x0,x1) => x0.loadSource(x1),
      VO: (x0,x1,x2,x3) => x0.call(x1,x2,x3),
      VP: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      VQ: x0 => x0.origin,
      VR: x0 => ({url: x0}),
      VS: x0 => ({audio: x0}),
      VT: x0 => x0.deviceId,
      VU: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      VV: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      W: o => {
        if (o === undefined || o === null) return 0;
        if (typeof o === 'boolean') return 1;
        return 2;
      },
      WB: x0 => new ArrayBuffer(x0),
      WC: (x0,x1) => x0.append(x1),
      WD: (a, i, v) => a[i] = v,
      WE: x0 => x0.preventDefault(),
      WF: x0 => x0.parentElement,
      WG: x0 => x0.maxHeight,
      WH: (o, start, length) => new BigInt64Array(o.buffer, o.byteOffset + start, length),
      WI: (x0,x1) => x0.selectNode(x1),
      WJ: x0 => x0.format,
      WK: (x0,x1) => globalThis.jsSend(x0,x1),
      WL: x0 => x0.response,
      WM: x0 => x0.send(),
      WN: (x0,x1) => x0.attachMedia(x1),
      WO: (x0,x1,x2,x3,x4) => x0.call(x1,x2,x3,x4),
      WP: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      WQ: x0 => x0.ports,
      WR: (x0,x1,x2) => ({files: x0,title: x1,text: x2}),
      WS: (x0,x1) => x0.getUserMedia(x1),
      WT: x0 => x0.kind,
      WU: x0 => x0.parentNode,
      WV: (x0,x1) => { x0.videoBitsPerSecond = x1 },
      X: x0 => x0.dotAll,
      XB: (x0,x1,x2) => new Uint8Array(x0,x1,x2),
      XC: (x0,x1,x2,x3) => x0.setProperty(x1,x2,x3),
      XD: (decoder, codeUnits) => decoder.decode(codeUnits),
      XE: x0 => x0.parent,
      XF: x0 => x0.innerHeight,
      XG: x0 => x0.maxWidth,
      XH: x0 => x0.debugSkipFontRetryDelay,
      XI: x0 => x0.getSelection(),
      XJ: x0 => x0.height,
      XK: (x0,x1,x2) => x0.setItem(x1,x2),
      XL: (x0,x1) => { x0.responseType = x1 },
      XM: x0 => x0.status,
      XN: (x0,x1,x2) => x0.setRequestHeader(x1,x2),
      XO: x0 => x0.disconnect(),
      XP: (x0,x1) => { x0.defer = x1 },
      XQ: x0 => x0.source,
      XR: (x0,x1) => ({files: x0,text: x1}),
      XS: x0 => x0.getAudioTracks(),
      XT: (x0,x1) => x0.getFloatTimeDomainData(x1),
      XU: x0 => x0.files,
      XV: (x0,x1) => { x0.audioBitsPerSecond = x1 },
      Y: x0 => x0.unicode,
      YB: (x0,x1,x2) => new DataView(x0,x1,x2),
      YC: x0 => x0.style,
      YD: () => new TextDecoder("utf-8", {fatal: true}),
      YE: x0 => x0.timeStamp,
      YF: x0 => x0.innerWidth,
      YG: x0 => x0.minHeight,
      YH: x0 => x0.status,
      YI: x0 => x0.removeAllRanges(),
      YJ: (x0,x1,x2,x3,x4) => x0.getImageData(x1,x2,x3,x4),
      YK: x0 => x0.sessionStorage,
      YL: x0 => x0.vendor,
      YM: x0 => x0.response,
      YN: (x0,x1) => x0.canPlayType(x1),
      YO: x0 => x0.devicePixelRatio,
      YP: x0 => x0.disconnect(),
      YQ: (x0,x1) => { x0.borderWidth = x1 },
      YR: (x0,x1) => ({files: x0,title: x1}),
      YS: x0 => x0.stop(),
      YT: x0 => x0.fftSize,
      YU: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      YV: x0 => x0.message,
      Z: x0 => x0.ignoreCase,
      ZB: (o, p) => o[p],
      ZC: x0 => x0.debugShowSemanticsNodes,
      ZD: () => new TextDecoder("utf-8", {fatal: false}),
      ZE: (x0,x1) => x0.hasAttribute(x1),
      ZF: x0 => x0.height,
      ZG: x0 => x0.minWidth,
      ZH: (x0,x1,x2) => x0.set(x1,x2),
      ZI: (x0,x1) => x0.addRange(x1),
      ZJ: x0 => x0.data,
      ZK: x0 => x0.initialData,
      ZL: x0 => new Blob(x0),
      ZM: (x0,x1,x2) => x0.setRequestHeader(x1,x2),
      ZN: () => globalThis.Hls.isSupported(),
      ZO: (x0,x1) => x0.call(x1),
      ZP: x0 => x0.close(),
      ZQ: (x0,x1) => { x0.borderStyle = x1 },
      ZR: x0 => ({files: x0}),
      ZS: x0 => x0.mediaDevices,
      ZT: x0 => ({name: x0}),
      ZU: x0 => x0.target,
      ZV: x0 => x0.height,
      a: x0 => x0.multiline,
      aB: (o) => new DataView(o.buffer, o.byteOffset, o.byteLength),
      aC: (x0,x1) => x0.warn(x1),
      aD: (jsArray, jsArrayOffset, wasmArray, wasmArrayOffset, length) => {
        const setValue = dartInstance.exports.$wasmI8ArraySet;
        for (let i = 0; i < length; i++) {
          setValue(wasmArray, wasmArrayOffset + i, jsArray[jsArrayOffset + i]);
        }
      },
      aE: x0 => x0.type,
      aF: x0 => x0.width,
      aG: (x0,x1) => x0.removeProperty(x1),
      aH: x0 => x0.arrayBuffer(),
      aI: () => globalThis.window,
      aJ: x0 => x0.naturalHeight,
      aK: (x0,x1) => x0.getItem(x1),
      aL: x0 => ({type: x0}),
      aM: (x0,x1) => { x0.responseType = x1 },
      aN: x0 => x0.userAgent,
      aO: (x0,x1,x2,x3,x4,x5,x6,x7,x8) => x0.call(x1,x2,x3,x4,x5,x6,x7,x8),
      aP: (x0,x1) => x0.postMessage(x1),
      aQ: (x0,x1,x2,x3) => x0.replaceState(x1,x2,x3),
      aR: (x0,x1) => ({title: x0,text: x1}),
      aS: x0 => x0.state,
      aT: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      aU: (x0,x1) => { x0.accept = x1 },
      aV: x0 => x0.width,
      b: (exn) => {
        if (exn instanceof Error) {
          return exn.stack;
        } else {
          return null;
        }
      },
      bB: Function.prototype.call.bind(Object.getOwnPropertyDescriptor(DataView.prototype, 'byteLength').get),
      bC: x0 => x0.console,
      bD: (jsArray, jsArrayOffset, wasmArray, wasmArrayOffset, length) => {
        const setValue = dartInstance.exports.$wasmI16ArraySet;
        for (let i = 0; i < length; i++) {
          setValue(wasmArray, wasmArrayOffset + i, jsArray[jsArrayOffset + i]);
        }
      },
      bE: (x0,x1) => x0.getModifierState(x1),
      bF: x0 => x0.clientHeight,
      bG: (x0,x1,x2) => x0.insertBefore(x1,x2),
      bH: o => {
        if (o === null || o === undefined) return 0;
        if (o instanceof ArrayBuffer) return 1;
        if (globalThis.SharedArrayBuffer !== undefined &&
            o instanceof SharedArrayBuffer) {
          return 2;
        }
        return 3;
      },
      bI: (x0,x1) => { x0.innerText = x1 },
      bJ: x0 => x0.naturalWidth,
      bK: (x0,x1,x2,x3) => x0.open(x1,x2,x3),
      bL: (x0,x1) => new Blob(x0,x1),
      bM: () => new XMLHttpRequest(),
      bN: (x0,x1) => { x0.innerHTML = x1 },
      bO: x0 => x0.height,
      bP: (x0,x1) => x0.isSameNode(x1),
      bQ: x0 => x0.history,
      bR: x0 => ({text: x0}),
      bS: x0 => x0.permissions,
      bT: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      bU: (x0,x1) => { x0.multiple = x1 },
      bV: x0 => x0.code,
      c: (c) =>
      queueMicrotask(() => dartInstance.exports.$invokeCallback(c)),
      cB: o => o.byteOffset,
      cC: () => globalThis.window,
      cD: (jsArray, jsArrayOffset, wasmArray, wasmArrayOffset, length) => {
        const setValue = dartInstance.exports.$wasmI32ArraySet;
        for (let i = 0; i < length; i++) {
          setValue(wasmArray, wasmArrayOffset + i, jsArray[jsArrayOffset + i]);
        }
      },
      cE: x0 => x0.buttons,
      cF: x0 => x0.clientWidth,
      cG: x0 => x0.id,
      cH: (x0,x1) => x0.fetch(x1),
      cI: x0 => x0.offsetY,
      cJ: x0 => x0.displayWidth,
      cK: x0 => x0.innerHeight,
      cL: x0 => globalThis.fetch(x0),
      cM: (o, p) => p in o,
      cN: (x0,x1) => { x0.currentTime = x1 },
      cO: x0 => x0.width,
      cP: x0 => x0.fullscreenElement,
      cQ: (x0,x1) => x0.removeItem(x1),
      cR: () => ({}),
      cS: (x0,x1) => x0.createMediaStreamSource(x1),
      cT: (x0,x1,x2) => x0.getCurrentPosition(x1,x2),
      cU: (x0,x1) => { x0.draggable = x1 },
      cV: (x0,x1) => { x0.objectFit = x1 },
      d: (x0,x1) => x0.didCreateEngineInitializer(x1),
      dB: o => o.buffer,
      dC: (o, c) => o instanceof c,
      dD: (s) => +s,
      dE: x0 => x0.ctrlKey,
      dF: x0 => x0.isConnected,
      dG: (x0,x1) => x0.querySelectorAll(x1),
      dH: x0 => x0.fontFallbackBaseUrl,
      dI: x0 => x0.offsetX,
      dJ: x0 => x0.width,
      dK: x0 => x0.outerHeight,
      dL: x0 => x0.arrayBuffer(),
      dM: x0 => x0.groups,
      dN: x0 => x0.paused,
      dO: x0 => x0.isConnected,
      dP: (x0,x1) => x0.removeAttribute(x1),
      dQ: x0 => x0.localStorage,
      dR: (x0,x1,x2) => new File(x0,x1,x2),
      dS: (x0,x1) => x0.connect(x1),
      dT: x0 => ({video: x0}),
      dU: (x0,x1) => { x0.type = x1 },
      dV: (x0,x1) => { x0.pointerEvents = x1 },
      e: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      eB: Function.prototype.call.bind(DataView.prototype.getUint8),
      eC: (x0,x1) => x0[x1],
      eD: s => {
        if (!/^\s*[+-]?(?:Infinity|NaN|(?:\.\d+|\d+(?:\.\d*)?)(?:[eE][+-]?\d+)?)\s*$/.test(s)) {
          return NaN;
        }
        return parseFloat(s);
      },
      eE: x0 => x0.getBoundingClientRect(),
      eF: x0 => x0.head,
      eG: x0 => x0.offsetHeight,
      eH: o => o.byteLength,
      eI: x0 => x0.button,
      eJ: x0 => x0.close(),
      eK: x0 => x0.screenLeft,
      eL: x0 => x0.isActive,
      eM: x0 => x0.input,
      eN: x0 => x0.requestFullscreen(),
      eO: (x0,x1,x2,x3,x4,x5) => x0.call(x1,x2,x3,x4,x5),
      eP: (x0,x1,x2) => x0.scrollBy(x1,x2),
      eQ: (x0,x1) => x0.key(x1),
      eR: (x0,x1) => { x0.type = x1 },
      eS: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      eT: x0 => x0.getVideoTracks(),
      eU: (x0,x1) => { x0.target = x1 },
      eV: (x0,x1) => { x0.transformOrigin = x1 },
      f: (wasmFunction,f) => finalizeWrapper(f, function() { return wasmFunction(f,arguments.length) }),
      fB: (b, o) => new DataView(b, o),
      fC: x0 => x0.length,
      fD: s => s.trim(),
      fE: x0 => x0.y,
      fF: (x0,x1) => { x0.content = x1 },
      fG: x0 => x0.offsetWidth,
      fH: (jsArray, jsArrayOffset, wasmArray, wasmArrayOffset, length) => {
        const setValue = dartInstance.exports.$wasmF32ArraySet;
        for (let i = 0; i < length; i++) {
          setValue(wasmArray, wasmArrayOffset + i, jsArray[jsArrayOffset + i]);
        }
      },
      fI: x0 => x0.classList,
      fJ: (o, p, v) => o[p] = v,
      fK: x0 => x0.height,
      fL: x0 => x0.userActivation,
      fM: () => globalThis.window.navigator.userAgent,
      fN: x0 => x0.documentElement,
      fO: (x0,x1,x2,x3,x4,x5,x6) => x0.call(x1,x2,x3,x4,x5,x6),
      fP: x0 => x0.id,
      fQ: x0 => x0.length,
      fR: x0 => x0.message,
      fS: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      fT: x0 => x0.active,
      fU: x0 => x0.maxTouchPoints,
      fV: (x0,x1) => { x0.transform = x1 },
      g: (x0,x1) => ({initializeEngine: x0,autoStart: x1}),
      gB: (b, o, l) => new DataView(b, o, l),
      gC: (string, token) => string.split(token),
      gD: x0 => x0.classList,
      gE: x0 => x0.x,
      gF: (x0,x1) => { x0.name = x1 },
      gG: (x0,x1) => x0.removeAttribute(x1),
      gH: (jsArray, jsArrayOffset, wasmArray, wasmArrayOffset, length) => {
        const setValue = dartInstance.exports.$wasmF64ArraySet;
        for (let i = 0; i < length; i++) {
          setValue(wasmArray, wasmArrayOffset + i, jsArray[jsArrayOffset + i]);
        }
      },
      gI: (x0,x1) => { x0.height = x1 },
      gJ: (x0,x1,x2,x3,x4,x5) => x0.createImageBitmap(x1,x2,x3,x4,x5),
      gK: x0 => x0.width,
      gL: x0 => x0.abort(),
      gM: () => globalThis.document,
      gN: (x0,x1) => x0.push(x1),
      gO: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1) { return wasmFunction(f,arguments.length,x0,x1) }),
      gP: x0 => x0.defaultView,
      gQ: x0 => x0.getRegistration(),
      gR: x0 => x0.name,
      gS: (x0,x1) => { x0.onmessage = x1 },
      gT: x0 => x0.geolocation,
      gU: x0 => x0.hardwareConcurrency,
      gV: (x0,x1) => { x0.autoplay = x1 },
      h: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1) { return wasmFunction(f,arguments.length,x0,x1) }),
      hB: Function.prototype.call.bind(DataView.prototype.getFloat64),
      hC: o => o instanceof Array,
      hD: x0 => x0.relatedTarget,
      hE: x0 => x0.top,
      hF: (x0,x1) => x0.removeChild(x1),
      hG: (x0,x1) => { x0.tabIndex = x1 },
      hH: (x0,x1,x2) => x0.supports(x1,x2),
      hI: (x0,x1) => { x0.width = x1 },
      hJ: (x0,x1,x2) => x0.createImageBitmap(x1,x2),
      hK: x0 => x0.screen,
      hL: () => new AbortController(),
      hM: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      hN: (x0,x1) => x0.appendChild(x1),
      hO: x0 => new ResizeObserver(x0),
      hP: x0 => x0.contentDocument,
      hQ: (x0,x1) => x0.register(x1),
      hR: x0 => ({frequency: x0}),
      hS: x0 => x0.port,
      hT: x0 => x0.baseURI,
      hU: x0 => x0.vendorSub,
      hV: x0 => new Event(x0),
      i: x0 => new Promise(x0),
      iB: o => {
        if (o === null || o === undefined) return 0;
        if (o instanceof Float64Array) return 1;
        return 2;
      },
      iC: (a, i) => a[i],
      iD: x0 => x0.hasFocus(),
      iE: x0 => x0.left,
      iF: x0 => x0.firstChild,
      iG: x0 => x0.stopPropagation(),
      iH: () => globalThis.CSS,
      iI: x0 => x0.style,
      iJ: (x0,x1) => x0.createImageBitmap(x1),
      iK: x0 => new BroadcastChannel(x0),
      iL: (x0,x1,x2,x3,x4,x5) => ({method: x0,headers: x1,body: x2,credentials: x3,redirect: x4,signal: x5}),
      iM: x0 => x0.preventDefault(),
      iN: x0 => x0.readText(),
      iO: (x0,x1) => x0.observe(x1),
      iP: (x0,x1,x2) => x0.scrollTo(x1,x2),
      iQ: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      iR: x0 => new Gyroscope(x0),
      iS: x0 => x0.destination,
      iT: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      iU: x0 => x0.productSub,
      iV: x0 => x0.type,
      j: (x0,x1,x2) => x0.call(x1,x2),
      jB: Function.prototype.call.bind(DataView.prototype.setFloat64),
      jC: a => a.length,
      jD: x0 => x0.shiftKey,
      jE: x0 => x0.scrollTop,
      jF: x0 => x0.viewConstraints,
      jG: x0 => x0.value,
      jH: (x0,x1) => { x0.innerText = x1 },
      jI: x0 => x0.sheet,
      jJ: x0 => new Blob(x0),
      jK: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      jL: (x0,x1) => globalThis.fetch(x0,x1),
      jM: (x0,x1) => x0.item(x1),
      jN: x0 => x0.text(),
      jO: (o) => {
        const typeofValue = typeof o;
        return (typeofValue === 'object') ||
            typeofValue === 'function';
      },
      jP: (x0,x1) => x0.eval(x1),
      jQ: (x0,x1) => { x0.onmessage = x1 },
      jR: x0 => x0.start(),
      jS: (x0,x1) => x0.addModule(x1),
      jT: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      jU: x0 => x0.product,
      jV: x0 => x0.torch,
      k: (constructor, args) => {
        const factoryFunction = constructor.bind.apply(
            constructor, [null, ...args]);
        return new factoryFunction();
      },
      kB: (t, s) => t.set(s),
      kC: (x0,x1) => x0.test(x1),
      kD: x0 => x0.body,
      kE: x0 => x0.offsetTop,
      kF: x0 => x0.hostElement,
      kG: x0 => x0.disabled,
      kH: (x0,x1,x2,x3) => x0.pushState(x1,x2,x3),
      kI: x0 => x0.head,
      kJ: x0 => x0.close(),
      kK: (x0,x1,x2) => x0.addEventListener(x1,x2),
      kL: (x0,x1) => x0.get(x1),
      kM: x0 => x0.name,
      kN: x0 => x0.activeCues,
      kO: x0 => x0.body,
      kP: x0 => x0.arrayBuffer(),
      kQ: x0 => x0.payload,
      kR: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      kS: x0 => ({parameterData: x0}),
      kT: (x0,x1,x2) => ({enableHighAccuracy: x0,timeout: x1,maximumAge: x2}),
      kU: x0 => x0.platform,
      kV: x0 => ({zoom: x0}),
      l: x0 => new Array(x0),
      lB: Function.prototype.call.bind(DataView.prototype.setFloat32),
      lC: x0 => x0.userAgent,
      lD: x0 => x0.visibilityState,
      lE: x0 => x0.scrollLeft,
      lF: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      lG: (x0,x1) => { x0.type = x1 },
      lH: x0 => x0.history,
      lI: () => globalThis.document,
      lJ: (x0,x1) => { x0.src = x1 },
      lK: (x0,x1,x2) => x0.removeEventListener(x1,x2),
      lL: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1,x2) { return wasmFunction(f,arguments.length,x0,x1,x2) }),
      lM: x0 => x0.length,
      lN: (x0,x1) => { x0.mode = x1 },
      lO: (x0,x1) => { x0.id = x1 },
      lP: (x0,x1) => { x0.src = x1 },
      lQ: x0 => x0.reply,
      lR: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      lS: (x0,x1,x2) => new AudioWorkletNode(x0,x1,x2),
      lT: (x0,x1,x2,x3) => x0.getCurrentPosition(x1,x2,x3),
      lU: x0 => x0.languages,
      lV: x0 => x0.getTracks(),
      m: o => [o],
      mB: Function.prototype.call.bind(DataView.prototype.getFloat32),
      mC: x0 => x0.navigator,
      mD: (x0,x1,x2) => x0.removeEventListener(x1,x2),
      mE: x0 => x0.offsetLeft,
      mF: x0 => ({runApp: x0}),
      mG: (x0,x1) => { x0.min = x1 },
      mH: (x0,x1,x2,x3) => x0.replaceState(x1,x2,x3),
      mI: x0 => new WeakRef(x0),
      mJ: x0 => x0.duration,
      mK: x0 => x0.close(),
      mL: (x0,x1) => x0.forEach(x1),
      mM: x0 => x0.files,
      mN: (x0,x1) => x0[x1],
      mO: x0 => x0.call(),
      mP: (x0,x1) => x0.getAttribute(x1),
      mQ: x0 => x0.id,
      mR: (x0,x1) => { x0.onerror = x1 },
      mS: x0 => x0.audioWorklet,
      mT: x0 => x0.message,
      mU: x0 => x0.language,
      mV: x0 => x0.level,
      n: (o0, o1) => [o0, o1],
      nB: o => {
        if (o === null || o === undefined) return 0;
        if (o instanceof Float32Array) return 1;
        return 2;
      },
      nC: Function.prototype.call.bind(String.prototype.toLowerCase),
      nD: x0 => x0.disconnect(),
      nE: x0 => x0.offsetParent,
      nF: () => typeof dartUseDateNowForTicks !== "undefined",
      nG: (x0,x1) => { x0.max = x1 },
      nH: o => {
        const proto = Object.getPrototypeOf(o);
        return proto === Object.prototype || proto === null;
      },
      nI: x0 => x0.deref(),
      nJ: (x0,x1) => ({frameIndex: x0,completeFramesOnly: x1}),
      nK: () => {
        return typeof process != "undefined" &&
               Object.prototype.toString.call(process) == "[object process]" &&
               process.platform == "win32"
      },
      nL: x0 => x0.name,
      nM: x0 => x0.clipboardData,
      nN: x0 => x0.length,
      nO: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1,x2,x3) { return wasmFunction(f,arguments.length,x0,x1,x2,x3) }),
      nP: x0 => x0.blob(),
      nQ: x0 => x0.action,
      nR: x0 => x0.error,
      nS: x0 => x0.channelCount,
      nT: x0 => x0.code,
      nU: x0 => x0.deviceMemory,
      nV: x0 => x0.getBattery(),
      o: (o0, o1, o2) => [o0, o1, o2],
      oB: Function.prototype.call.bind(DataView.prototype.getUint32),
      oC: Object.is,
      oD: x0 => new Intl.Locale(x0),
      oE: x0 => x0.offsetY,
      oF: () => Date.now(),
      oG: (x0,x1) => { x0.value = x1 },
      oH: o => Object.keys(o),
      oI: () => globalThis.WeakRef,
      oJ: (x0,x1) => x0.decode(x1),
      oK: x0 => ({ifAvailable: x0}),
      oL: x0 => x0.statusText,
      oM: x0 => globalThis.jsDisconnect(x0),
      oN: x0 => x0.textTracks,
      oO: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      oP: x0 => x0.click(),
      oQ: x0 => x0.serviceWorker,
      oR: (x0,x1) => { x0.onreading = x1 },
      oS: x0 => x0.sampleRate,
      oT: x0 => x0.speed,
      oU: x0 => x0.appVersion,
      oV: x0 => x0.charging,
      p: (o0, o1, o2, o3) => [o0, o1, o2, o3],
      pB: o => {
        if (o === null || o === undefined) return 0;
        if (o instanceof Uint32Array) return 1;
        return 2;
      },
      pC: x0 => x0.vendor,
      pD: x0 => x0.region,
      pE: x0 => x0.offsetX,
      pF: () => 1000 * performance.now(),
      pG: (x0,x1) => { x0.disabled = x1 },
      pH: x0 => x0.state,
      pI: x0 => x0.pyodide,
      pJ: x0 => x0.image,
      pK: x0 => globalThis.AbortSignal.timeout(x0),
      pL: x0 => x0.url,
      pM: x0 => x0.storagePrefix,
      pN: (x0,x1) => { x0.srclang = x1 },
      pO: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1,x2) { return wasmFunction(f,arguments.length,x0,x1,x2) }),
      pP: (x0,x1) => { x0.display = x1 },
      pQ: x0 => x0.data,
      pR: x0 => x0.z,
      pS: x0 => ({sampleRate: x0}),
      pT: x0 => x0.heading,
      pU: x0 => x0.appName,
      pV: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      q: (x0,x1,x2) => { x0[x1] = x2 },
      qB: Function.prototype.call.bind(DataView.prototype.getInt32),
      qC: (x0,x1) => x0.createTextNode(x1),
      qD: x0 => x0.script,
      qE: (o, p, r) => o.replace(p, () => r),
      qF: (x0,x1) => x0.requestAnimationFrame(x1),
      qG: (x0,x1) => { x0.scrollTop = x1 },
      qH: x0 => x0.state,
      qI: () => globalThis.flet,
      qJ: x0 => x0.close(),
      qK: x0 => ({signal: x0}),
      qL: x0 => x0.status,
      qM: x0 => x0.isolated,
      qN: (x0,x1) => { x0.label = x1 },
      qO: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1,x2,x3) { return wasmFunction(f,arguments.length,x0,x1,x2,x3) }),
      qP: (x0,x1) => { x0.download = x1 },
      qQ: x0 => x0.tag,
      qR: x0 => x0.y,
      qS: x0 => new AudioContext(x0),
      qT: x0 => x0.accuracy,
      qU: x0 => x0.appCodeName,
      qV: (x0,x1) => { x0.onchargingchange = x1 },
      r: (o, p) => o[p],
      rB: o => {
        if (o === null || o === undefined) return 0;
        if (o instanceof Int32Array) return 1;
        return 2;
      },
      rC: (x0,x1) => { x0.id = x1 },
      rD: x0 => x0.language,
      rE: (o, p, r) => o.replaceAll(p, () => r),
      rF: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      rG: (x0,x1) => { x0.scrollLeft = x1 },
      rH: (x0,x1) => x0.go(x1),
      rI: (x0,x1) => x0.matchMedia(x1),
      rJ: (x0,x1,x2,x3,x4) => ({type: x0,data: x1,premultiplyAlpha: x2,colorSpaceConversion: x3,preferAnimation: x4}),
      rK: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      rL: x0 => x0.getReader(),
      rM: (x0,x1,x2,x3) => x0.register(x1,x2,x3),
      rN: (x0,x1) => { x0.kind = x1 },
      rO: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1,x2,x3,x4,x5,x6,x7,x8) { return wasmFunction(f,arguments.length,x0,x1,x2,x3,x4,x5,x6,x7,x8) }),
      rP: (x0,x1) => { x0.href = x1 },
      rQ: x0 => x0.body,
      rR: x0 => x0.x,
      rS: () => new AudioContext(),
      rT: x0 => x0.altitudeAccuracy,
      rU: x0 => x0.onLine,
      rV: (x0,x1) => { x0.loop = x1 },
      s: () => globalThis,
      sB: o => o instanceof Uint16Array,
      sC: (x0,x1) => { x0.nonce = x1 },
      sD: x0 => x0.languages,
      sE: x0 => x0.deltaMode,
      sF: x0 => x0.now(),
      sG: (x0,x1) => x0.add(x1),
      sH: x0 => x0.hash,
      sI: x0 => x0.matches,
      sJ: x0 => new window.ImageDecoder(x0),
      sK: (x0,x1,x2,x3) => x0.request(x1,x2,x3),
      sL: x0 => x0.read(),
      sM: (x0,x1,x2) => x0.register(x1,x2),
      sN: (x0,x1) => { x0.src = x1 },
      sO: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1,x2,x3,x4) { return wasmFunction(f,arguments.length,x0,x1,x2,x3,x4) }),
      sP: x0 => x0.cancel(),
      sQ: x0 => x0.title,
      sR: x0 => new Accelerometer(x0),
      sS: x0 => x0.sampleRate,
      sT: x0 => x0.altitude,
      sU: x0 => x0.getSupportedConstraints(),
      sV: (x0,x1) => { x0.value = x1 },
      t: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      tB: Function.prototype.call.bind(DataView.prototype.getUint16),
      tC: x0 => x0.nonce,
      tD: (x0,x1) => x0.observe(x1),
      tE: x0 => x0.deltaY,
      tF: x0 => x0.performance,
      tG: (x0,x1) => { x0.value = x1 },
      tH: x0 => x0.location,
      tI: () => globalThis.window,
      tJ: x0 => x0.name,
      tK: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1) { return wasmFunction(f,arguments.length,x0,x1) }),
      tL: x0 => x0.value,
      tM: (x0,x1) => x0.unregister(x1),
      tN: x0 => globalThis.URL.revokeObjectURL(x0),
      tO: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1) { return wasmFunction(f,arguments.length,x0,x1) }),
      tP: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1,x2) { return wasmFunction(f,arguments.length,x0,x1,x2) }),
      tQ: x0 => x0.getNotifications(),
      tR: x0 => x0.start(),
      tS: x0 => x0.getSettings(),
      tT: x0 => x0.timestamp,
      tU: x0 => x0.getCapabilities(),
      tV: x0 => x0.gain,
      u: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      uB: o => o instanceof Int16Array,
      uC: () => globalThis.window.flutterConfiguration,
      uD: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1) { return wasmFunction(f,arguments.length,x0,x1) }),
      uE: x0 => x0.deltaX,
      uF: x0 => new Uint8Array(x0),
      uG: x0 => x0.value,
      uH: x0 => x0.search,
      uI: (a, i) => a.splice(i, 1),
      uJ: x0 => x0.repetitionCount,
      uK: (o,s,v) => o[s] = v,
      uL: x0 => x0.done,
      uM: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      uN: (x0,x1) => { x0.playbackRate = x1 },
      uO: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      uP: (x0,x1) => x0.forEach(x1),
      uQ: () => globalThis.Notification.permission,
      uR: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      uS: (x0,x1) => x0.removeTrack(x1),
      uT: x0 => x0.longitude,
      uU: (o) => Array.isArray(o) || o instanceof Array,
      uV: (x0,x1) => x0.createMediaElementSource(x1),
      v: (x0,x1) => ({addView: x0,removeView: x1}),
      vB: Function.prototype.call.bind(DataView.prototype.getInt16),
      vC: (x0,x1) => x0.attachShadow(x1),
      vD: x0 => new ResizeObserver(x0),
      vE: x0 => x0.wheelDeltaY,
      vF: (x0,x1,x2) => x0.slice(x1,x2),
      vG: x0 => x0.selectionDirection,
      vH: x0 => x0.pathname,
      vI: a => a.pop(),
      vJ: x0 => x0.frameCount,
      vK: () => Symbol("jsBoxedDartObjectProperty"),
      vL: x0 => x0.cancel(),
      vM: x0 => new FinalizationRegistry(x0),
      vN: (x0,x1) => { x0.volume = x1 },
      vO: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      vP: (x0,x1,x2,x3,x4) => ({method: x0,headers: x1,body: x2,credentials: x3,signal: x4}),
      vQ: () => globalThis.Notification.requestPermission(),
      vR: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      vS: x0 => x0.close(),
      vT: x0 => x0.latitude,
      vU: x0 => x0.facingMode,
      vV: x0 => x0.createGain(),
      w: (l, r) => l === r,
      wB: o => o instanceof Uint8ClampedArray,
      wC: (x0,x1) => x0.createElement(x1),
      wD: (x0,x1) => x0.getPropertyValue(x1),
      wE: x0 => x0.wheelDeltaX,
      wF: (x0,x1) => x0.decode(x1),
      wG: x0 => x0.selectionStart,
      wH: x0 => x0.click(),
      wI: (handle) => clearInterval(handle),
      wJ: x0 => x0.selectedTrack,
      wK: x0 => x0.navigator,
      wL: x0 => x0.body,
      wM: () => globalThis.FinalizationRegistry,
      wN: (x0,x1) => { x0.muted = x1 },
      wO: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1,x2,x3,x4,x5,x6) { return wasmFunction(f,arguments.length,x0,x1,x2,x3,x4,x5,x6) }),
      wP: (x0,x1,x2) => x0.fetch(x1,x2),
      wQ: x0 => x0.close(),
      wR: (x0,x1) => { x0.onerror = x1 },
      wS: (x0,x1) => x0.warn(x1),
      wT: x0 => x0.coords,
      wU: x0 => x0.facingMode,
      wV: x0 => x0.createStereoPanner(),
      x: x0 => x0.random(),
      xB: o => {
        if (o === null || o === undefined) return 0;
        if (o instanceof Uint8Array) return 1;
        return 2;
      },
      xC: x0 => x0.scale,
      xD: x0 => globalThis.parseFloat(x0),
      xE: x0 => x0.bottom,
      xF: (x0,x1) => x0.adoptText(x1),
      xG: x0 => x0.selectionEnd,
      xH: (x0,x1) => x0.getElementsByClassName(x1),
      xI: (ms, c) =>
      setInterval(() => dartInstance.exports.$invokeCallback(c), ms),
      xJ: x0 => x0.completed,
      xK: x0 => x0.getFile(),
      xL: x0 => x0.headers,
      xM: x0 => x0.multiView,
      xN: x0 => x0.muted,
      xO: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1,x2) { return wasmFunction(f,arguments.length,x0,x1,x2) }),
      xP: (x0,x1) => { x0.srcdoc = x1 },
      xQ: (x0,x1,x2) => x0.showNotification(x1,x2),
      xR: (x0,x1) => { x0.onreading = x1 },
      xS: () => globalThis.console,
      xT: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      xU: (x0,x1) => ({video: x0,audio: x1}),
      xV: (x0,x1) => { x0.crossOrigin = x1 },
      y: () => globalThis.Math,
      yB: Function.prototype.call.bind(DataView.prototype.setInt32),
      yC: x0 => x0.visualViewport,
      yD: (x0,x1) => x0.getComputedStyle(x1),
      yE: x0 => x0.right,
      yF: x0 => x0.first(),
      yG: x0 => x0.selectionDirection,
      yH: (x0,x1) => x0.dispatchEvent(x1),
      yI: () => Date.now(),
      yJ: x0 => x0.ready,
      yK: x0 => x0.size,
      yL: x0 => x0.signal,
      yM: x0 => x0.assetsDir,
      yN: (x0,x1,x2) => x0.setAttribute(x1,x2),
      yO: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1,x2) { return wasmFunction(f,arguments.length,x0,x1,x2) }),
      yP: x0 => x0.title,
      yQ: (x0,x1,x2,x3,x4,x5,x6,x7,x8,x9,x10,x11,x12) => ({dir: x0,lang: x1,body: x2,tag: x3,image: x4,icon: x5,badge: x6,timestamp: x7,renotify: x8,silent: x9,requireInteraction: x10,data: x11,actions: x12}),
      yR: x0 => x0.z,
      yS: x0 => x0.state,
      yT: (wasmFunction,f) => finalizeWrapper(f, function(x0) { return wasmFunction(f,arguments.length,x0) }),
      yU: x0 => x0.max,
      yV: (x0,x1) => { x0.preload = x1 },
      z: (x0,x1,x2,x3) => x0.addEventListener(x1,x2,x3),
      zB: Function.prototype.call.bind(DataView.prototype.setUint32),
      zC: x0 => x0.devicePixelRatio,
      zD: x0 => x0.documentElement,
      zE: x0 => x0.clientY,
      zF: x0 => x0.next(),
      zG: x0 => x0.selectionStart,
      zH: (x0,x1) => x0.createEvent(x1),
      zI: (o, offsetInBytes, lengthInBytes) => {
        var dst = new ArrayBuffer(lengthInBytes);
        new Uint8Array(dst).set(new Uint8Array(o, offsetInBytes, lengthInBytes));
        return new DataView(dst);
      },
      zJ: x0 => x0.tracks,
      zK: x0 => x0.kind,
      zL: (x0,x1,x2,x3) => x0.slice(x1,x2,x3),
      zM: x0 => x0.baseURI,
      zN: (x0,x1) => x0.append(x1),
      zO: (wasmFunction,f) => finalizeWrapper(f, function(x0,x1,x2) { return wasmFunction(f,arguments.length,x0,x1,x2) }),
      zP: (x0,x1) => x0.removeProperty(x1),
      zQ: (x0,x1) => ({action: x0,title: x1}),
      zR: x0 => x0.y,
      zS: x0 => x0.stop(),
      zT: (x0,x1,x2,x3) => x0.watchPosition(x1,x2,x3),
      zU: x0 => x0.min,
      zV: x0 => x0.extraAssets,

    };

    const baseImports = {
      _: dart2wasm,
      Math: Math,
      Date: Date,
      Object: Object,
      Array: Array,
      Reflect: Reflect,
      WebAssembly: {
        JSTag: WebAssembly.JSTag,
      },
      s: [
        "([ \r\n\t]+)|([!-\\[\\]-‧‪-퟿豈-￿][̀-ͯ]*|[\ud800-\udbff][\udc00-\udfff][̀-ͯ]*|\\\\verb\\*([^]).*?\\3|\\\\verb([^*a-zA-Z]).*?\\4|\\\\operatorname\\*|\\\\[a-zA-Z@]+[ \r\n\t]*|\\\\[^\ud800-\udfff])",
      ],
      "": new Proxy({}, { get(_, prop) { return prop; } }),

    };

    

    dartInstance = await WebAssembly.instantiate(this.module, {
      ...baseImports,
      ...additionalImports,
      
    });

    return new InstantiatedApp(this, dartInstance);
  }
}

class InstantiatedApp {
  constructor(compiledApp, instantiatedModule) {
    this.compiledApp = compiledApp;
    this.instantiatedModule = instantiatedModule;
  }

  // Call the main function with the given arguments.
  invokeMain(...args) {
    this.instantiatedModule.exports.$invokeMain(args);
  }
}
