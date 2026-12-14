// Disalin dari modules/encryptHandler.js dan modules/decryptHandler.js (logika tidak diubah)
const JavaScriptObfuscator = require('javascript-obfuscator');
async function obfuscateCode(code, level) {
    let options = {
        compact: true,
        controlFlowFlattening: false,
        deadCodeInjection: false,
        debugProtection: false,
        disableConsoleOutput: false,
        identifierNamesGenerator: 'hexadecimal',
        renameGlobals: false,
        selfDefending: false,
        simplify: true,
        stringArray: true,
        stringArrayEncoding: [],
        stringArrayThreshold: 0.75,
        transformObjectKeys: false,
        unicodeEscapeSequence: false
    };

    if (level === 'low') {
        options = {
            ...options,
            controlFlowFlattening: false,
            deadCodeInjection: false,
            stringArrayThreshold: 0.3,
            identifierNamesGenerator: 'mangled'
        };
    } else if (level === 'medium') {
        options = {
            ...options,
            controlFlowFlattening: true,
            controlFlowFlatteningThreshold: 0.5,
            deadCodeInjection: true,
            deadCodeInjectionThreshold: 0.3,
            stringArrayEncoding: ['base64'],
            stringArrayThreshold: 0.8,
            renameGlobals: true,
            transformObjectKeys: true
        };
    } else if (level === 'high') {
        options = {
            ...options,
            controlFlowFlattening: true,
            controlFlowFlatteningThreshold: 1,
            deadCodeInjection: true,
            deadCodeInjectionThreshold: 0.5,
            debugProtection: true,
            disableConsoleOutput: true,
            selfDefending: true,
            stringArrayEncoding: ['rc4'],
            stringArrayThreshold: 1,
            renameGlobals: true,
            transformObjectKeys: true,
            unicodeEscapeSequence: true,
            splitStrings: true,
            splitStringsChunkLength: 5
        };
    }

    const obfuscated = JavaScriptObfuscator.obfuscate(code, options);
    return obfuscated.getObfuscatedCode();
}


function parseAst(code) {
  const esprima = require("esprima");
  try { return esprima.parseScript(code, { range: true, tolerant: true }); }
  catch (_) { return esprima.parseModule(code, { range: true, tolerant: true }); }
}

function literalValue(node) {
  if (!node) return undefined;
  if (node.type === "Literal") return node.value;
  if (node.type === "UnaryExpression" && node.argument?.type === "Literal" &&
      typeof node.argument.value === "number" && (node.operator === "-" || node.operator === "+")) {
    return node.operator === "-" ? -node.argument.value : node.argument.value;
  }
  return undefined;
}

function staticArrayValues(node) {
  if (!node || node.type !== "ArrayExpression") return null;
  const values = [];
  for (const item of node.elements) {
    if (!item || item.type === "SpreadElement") return null;
    const value = literalValue(item);
    if (value === undefined || (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean" && value !== null)) return null;
    values.push(value);
  }
  return values;
}

function decodePass(source) {
  let ast;
  try { ast = parseAst(source); } catch (_) { return source; }
  const estraverse = require("estraverse");
  const arrays = new Map();
  const decoderFns = new Map();

  // Kumpulkan array statis tanpa mengeksekusi kode input.
  estraverse.traverse(ast, {
    enter(node) {
      if (node.type === "VariableDeclarator" && node.id?.type === "Identifier") {
        const values = staticArrayValues(node.init);
        if (values) arrays.set(node.id.name, values);
      }
    }
  });

  // Kenali fungsi lookup sederhana: return array[index +/- angka].
  estraverse.traverse(ast, {
    enter(node) {
      let name = null;
      let params = [];
      let body = null;
      if (node.type === "FunctionDeclaration" && node.id) {
        name = node.id.name; params = node.params || []; body = node.body;
      } else if (node.type === "VariableDeclarator" && node.id?.type === "Identifier" &&
                 (node.init?.type === "FunctionExpression" || node.init?.type === "ArrowFunctionExpression")) {
        name = node.id.name; params = node.init.params || []; body = node.init.body;
      }
      if (!name || !params.length || params[0].type !== "Identifier" || !body) return;
      const paramName = params[0].name;
      let found = null;
      estraverse.traverse(body, {
        enter(child) {
          if (child.type !== "ReturnStatement" || !child.argument || child.argument.type !== "MemberExpression") return;
          const m = child.argument;
          if (!m.computed || m.object?.type !== "Identifier" || !arrays.has(m.object.name)) return;
          const p = m.property;
          if (p.type === "Identifier" && p.name === paramName) {
            found = { arrayName: m.object.name, offset: 0, operator: "+" };
          } else if (p.type === "BinaryExpression" && p.left?.type === "Identifier" &&
                     p.left.name === paramName && literalValue(p.right) !== undefined &&
                     typeof literalValue(p.right) === "number" && (p.operator === "+" || p.operator === "-")) {
            found = { arrayName: m.object.name, offset: literalValue(p.right), operator: p.operator };
          }
        }
      });
      if (found) decoderFns.set(name, found);
    }
  });

  const replacements = [];
  const addReplacement = (node, value) => {
    if (!node?.range || value === undefined) return;
    replacements.push({ start: node.range[0], end: node.range[1], text: JSON.stringify(value) });
  };

  estraverse.traverse(ast, {
    enter(node, parent) {
      // Decode escaped literal text into readable literals.
      if (node.type === "Literal" && typeof node.value === "string" &&
          typeof node.raw === "string" && /\\(?:x[0-9a-f]{2}|u[0-9a-f]{4}|u\{[0-9a-f]+\})/i.test(node.raw)) {
        addReplacement(node, node.value);
        return;
      }

      // Decode atob("...") only when the argument is a literal string.
      if (node.type === "CallExpression" && node.callee?.type === "Identifier" &&
          node.callee.name === "atob" && node.arguments?.length === 1 &&
          node.arguments[0].type === "Literal" && typeof node.arguments[0].value === "string") {
        try {
          const decoded = Buffer.from(node.arguments[0].value, "base64").toString("utf8");
          if (decoded && !decoded.includes("\u0000")) addReplacement(node, decoded);
        } catch (_) {}
        return;
      }

      // Decode literal-indexed string arrays, excluding assignments to array slots.
      if (node.type === "MemberExpression" && node.computed && node.object?.type === "Identifier" &&
          arrays.has(node.object.name) && !(parent?.type === "AssignmentExpression" && parent.left === node) &&
          !(parent?.type === "UpdateExpression" && parent.argument === node)) {
        const idxRaw = literalValue(node.property);
        const idx = typeof idxRaw === "number" ? idxRaw : (typeof idxRaw === "string" && /^\d+$/.test(idxRaw) ? Number(idxRaw) : NaN);
        const values = arrays.get(node.object.name);
        if (Number.isInteger(idx) && idx >= 0 && idx < values.length) addReplacement(node, values[idx]);
        return;
      }

      // Resolve calls to simple decoder functions only for literal numeric arguments.
      if (node.type === "CallExpression" && node.callee?.type === "Identifier" &&
          decoderFns.has(node.callee.name) && node.arguments?.length === 1) {
        const arg = literalValue(node.arguments[0]);
        if (typeof arg !== "number") return;
        const info = decoderFns.get(node.callee.name);
        const idx = info.operator === "-" ? arg - info.offset : arg + info.offset;
        const values = arrays.get(info.arrayName) || [];
        if (Number.isInteger(idx) && idx >= 0 && idx < values.length) addReplacement(node, values[idx]);
      }
    }
  });

  if (!replacements.length) return source;
  // Pilih rentang luar lebih dahulu agar penggantian tidak saling tumpang tindih.
  replacements.sort((a, b) => a.start - b.start || b.end - a.end);
  const unique = [];
  let lastEnd = -1;
  for (const r of replacements) {
    if (r.start < lastEnd) continue;
    unique.push(r);
    lastEnd = r.end;
  }
  unique.sort((a, b) => b.start - a.start);
  let out = source;
  for (const r of unique) out = out.slice(0, r.start) + r.text + out.slice(r.end);
  return out;
}

function staticDeobfuscate(code, mode = "basic") {
  let result = String(code || "");
  // Beberapa lapisan statis dapat membuka decoder array bersarang tanpa mengeksekusi source.
  const passes = mode === "ultra" ? 6 : mode === "advanced" ? 4 : 2;
  for (let i = 0; i < passes; i++) {
    const next = decodePass(result);
    if (next === result) break;
    result = next;
  }
  try {
    const beautify = require("js-beautify");
    const jsBeautify = beautify.js || beautify;
    if (typeof jsBeautify === "function") {
      result = jsBeautify(result, {
        indent_size: 2,
        preserve_newlines: true,
        max_preserve_newlines: 2,
        end_with_newline: true,
        wrap_line_length: 120,
      });
    }
  } catch (_) {}
  const note = mode === "ultra" ? "ULTRA" : mode === "advanced" ? "ADVANCED" : "BASIC";
  return `// Deobfuscation ${note} — static best-effort; source tidak dieksekusi.\n// Obfuscation runtime/custom mungkin memerlukan decoder atau key asli.\n\n${result}`;
}


module.exports = { obfuscateCode, staticDeobfuscate };
