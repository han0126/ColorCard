/**
 * Pure SVG-native LaTeX inline formula renderer ($...$)
 * Converts LaTeX expressions into <tspan> elements with superscripts/subscripts,
 * Greek letters, scientific symbols, accents, and math italics—safe for SVG -> Canvas/PNG/PDF export.
 */
(() => {
  'use strict';

  const SYMBOLS = {
    // Lowercase Greek
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε',
    zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ',
    lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', varpi: 'ϖ',
    rho: 'ρ', varrho: 'ϱ', sigma: 'σ', varsigma: 'ς', tau: 'τ', upsilon: 'υ',
    phi: 'φ', varphi: 'ϕ', chi: 'χ', psi: 'ψ', omega: 'ω',
    // Uppercase Greek
    Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π',
    Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
    // Operators & Relations
    pm: '±', mp: '∓', times: '×', cdot: '·', div: '÷', ast: '∗', star: '⋆',
    leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠',
    approx: '≈', equiv: '≡', sim: '∼', simeq: '≃', cong: '≅', propto: '∝',
    ll: '≪', gg: '≫', in: '∈', notin: '∉', subset: '⊂', subseteq: '⊆',
    cup: '∪', cap: '∩', forall: '∀', exists: '∃',
    // Calculus & Sets
    infty: '∞', partial: '∂', nabla: '∇', sum: '∑', prod: '∏', int: '∫',
    oint: '∮', sqrt: '√',
    // Arrows & Misc
    to: '→', rightarrow: '→', leftarrow: '←', leftrightarrow: '↔',
    Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔', mapsto: '↦',
    degree: '°', circ: '°', angstrom: 'Å', AA: 'Å',
    '%': '%', ' ': ' ', ',': ' ', ';': ' ', quad: '  ', qquad: '    '
  };

  const ACCENTS = {
    hat: '\u0302',
    bar: '\u0304',
    tilde: '\u0303',
    vec: '\u20D7',
    dot: '\u0307',
    ddot: '\u0308'
  };

  function escapeXml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function readBracedGroup(src, idx) {
    if (src[idx] !== '{') return null;
    let depth = 1;
    let i = idx + 1;
    while (i < src.length && depth > 0) {
      if (src[i] === '\\' && i + 1 < src.length) {
        i += 2;
        continue;
      }
      if (src[i] === '{') depth++;
      else if (src[i] === '}') depth--;
      i++;
    }
    return { content: src.slice(idx + 1, i - 1), nextIdx: i };
  }

  function readSingleArg(src, idx) {
    while (idx < src.length && src[idx] === ' ') idx++;
    if (idx >= src.length) return { content: '', nextIdx: idx };
    if (src[idx] === '{') return readBracedGroup(src, idx);
    if (src[idx] === '\\') {
      const m = /^\\([A-Za-z]+|.)/.exec(src.slice(idx));
      if (m) return { content: m[0], nextIdx: idx + m[0].length };
    }
    return { content: src[idx], nextIdx: idx + 1 };
  }

  function parseMathExpr(expr, inheritedStyle = 'italic', inheritedWeight = 'normal') {
    const tokens = [];
    let i = 0;

    while (i < expr.length) {
      const ch = expr[i];

      if (ch === '^' || ch === '_') {
        const scriptType = ch === '^' ? 'sup' : 'sub';
        const arg = readSingleArg(expr, i + 1);
        const inner = parseMathExpr(arg.content, inheritedStyle, inheritedWeight);
        inner.forEach(t => {
          tokens.push({
            ...t,
            script: t.script || scriptType
          });
        });
        i = arg.nextIdx;
        continue;
      }

      if (ch === '\\') {
        const cmdMatch = /^\\([A-Za-z]+|.)/.exec(expr.slice(i));
        if (cmdMatch) {
          const cmd = cmdMatch[1];
          i += cmdMatch[0].length;

          if (cmd === 'text' || cmd === 'mathrm' || cmd === 'operatorname') {
            const arg = readSingleArg(expr, i);
            i = arg.nextIdx;
            tokens.push({ text: arg.content, style: 'normal', weight: inheritedWeight, script: null });
            continue;
          }
          if (cmd === 'mathbf' || cmd === 'textbf' || cmd === 'boldsymbol') {
            const arg = readSingleArg(expr, i);
            i = arg.nextIdx;
            const inner = parseMathExpr(arg.content, 'normal', '700');
            tokens.push(...inner);
            continue;
          }
          if (cmd === 'mathit' || cmd === 'textit') {
            const arg = readSingleArg(expr, i);
            i = arg.nextIdx;
            tokens.push({ text: arg.content, style: 'italic', weight: inheritedWeight, script: null });
            continue;
          }
          if (cmd === 'frac' || cmd === 'dfrac') {
            const numArg = readSingleArg(expr, i);
            const denArg = readSingleArg(expr, numArg.nextIdx);
            i = denArg.nextIdx;
            const numTokens = parseMathExpr(numArg.content, inheritedStyle, inheritedWeight);
            const denTokens = parseMathExpr(denArg.content, inheritedStyle, inheritedWeight);
            const wrapNum = numArg.content.trim().length > 2 && !numArg.content.trim().startsWith('\\');
            const wrapDen = denArg.content.trim().length > 2 && !denArg.content.trim().startsWith('\\');
            if (wrapNum) tokens.push({ text: '(', style: 'normal', weight: inheritedWeight, script: null });
            tokens.push(...numTokens);
            if (wrapNum) tokens.push({ text: ')', style: 'normal', weight: inheritedWeight, script: null });
            tokens.push({ text: '/', style: 'normal', weight: inheritedWeight, script: null });
            if (wrapDen) tokens.push({ text: '(', style: 'normal', weight: inheritedWeight, script: null });
            tokens.push(...denTokens);
            if (wrapDen) tokens.push({ text: ')', style: 'normal', weight: inheritedWeight, script: null });
            continue;
          }
          if (cmd === 'sqrt') {
            const arg = readSingleArg(expr, i);
            i = arg.nextIdx;
            tokens.push({ text: '√(', style: 'normal', weight: inheritedWeight, script: null });
            tokens.push(...parseMathExpr(arg.content, inheritedStyle, inheritedWeight));
            tokens.push({ text: ')', style: 'normal', weight: inheritedWeight, script: null });
            continue;
          }
          if (ACCENTS[cmd]) {
            const arg = readSingleArg(expr, i);
            i = arg.nextIdx;
            const inner = parseMathExpr(arg.content, inheritedStyle, inheritedWeight);
            if (inner.length > 0) {
              inner[0] = { ...inner[0], text: inner[0].text + ACCENTS[cmd] };
              tokens.push(...inner);
            }
            continue;
          }
          if (SYMBOLS[cmd] !== undefined) {
            tokens.push({ text: SYMBOLS[cmd], style: 'normal', weight: inheritedWeight, script: null });
            continue;
          }
          tokens.push({ text: cmd, style: 'normal', weight: inheritedWeight, script: null });
          continue;
        }
      }

      if (ch === '{') {
        const grp = readBracedGroup(expr, i);
        if (grp) {
          tokens.push(...parseMathExpr(grp.content, inheritedStyle, inheritedWeight));
          i = grp.nextIdx;
          continue;
        }
      }

      // Plain character inside math mode: italicize ASCII letters, keep digits/punctuation upright
      const isLetter = /[A-Za-z]/.test(ch);
      tokens.push({
        text: ch,
        style: isLetter ? inheritedStyle : 'normal',
        weight: inheritedWeight,
        script: null
      });
      i++;
    }

    return tokens;
  }

  function renderTokensToTspans(tokens, state) {
    let out = '';
    for (const tok of tokens) {
      if (!tok.text) continue;
      const targetDy = tok.script === 'sup' ? -0.38 : tok.script === 'sub' ? 0.24 : 0;
      const deltaDy = targetDy - state.currentDy;
      state.currentDy = targetDy;

      const attrs = [];
      if (Math.abs(deltaDy) > 0.001) {
        attrs.push(`dy="${deltaDy.toFixed(2)}em"`);
      }
      if (tok.script) {
        attrs.push('font-size="72%"');
      }
      if (tok.style === 'italic') {
        attrs.push('font-style="italic"');
      } else if (tok.style === 'normal') {
        attrs.push('font-style="normal"');
      }
      if (tok.weight === '700') {
        attrs.push('font-weight="700"');
      }
      out += `<tspan ${attrs.join(' ')}>${escapeXml(tok.text)}</tspan>`;
    }
    return out;
  }

  function renderInline(rawText, enableLatex = true) {
    const str = String(rawText ?? '');
    if (!enableLatex || !str.includes('$')) {
      return escapeXml(str);
    }

    // Parse alternating plain text and $...$ segments
    const normalized = str.replace(/\$\$([\s\S]*?)\$\$/g, (_, m) => `$${m}$`);
    const regex = /\$([^$]+)\$/g;
    let lastIndex = 0;
    let match;
    let html = '';
    const dyState = { currentDy: 0 };

    while ((match = regex.exec(normalized)) !== null) {
      if (match.index > lastIndex) {
        const plain = normalized.slice(lastIndex, match.index);
        html += renderTokensToTspans(
          [{ text: plain, style: 'normal', weight: 'normal', script: null }],
          dyState
        );
      }
      const mathTokens = parseMathExpr(match[1], 'italic', 'normal');
      html += renderTokensToTspans(mathTokens, dyState);
      lastIndex = regex.lastIndex;
    }

    if (lastIndex < normalized.length) {
      const tail = normalized.slice(lastIndex);
      html += renderTokensToTspans(
        [{ text: tail, style: 'normal', weight: 'normal', script: null }],
        dyState
      );
    }

    // Reset baseline if trailing token was super/subscript
    if (Math.abs(dyState.currentDy) > 0.001) {
      html += `<tspan dy="${(-dyState.currentDy).toFixed(2)}em"></tspan>`;
    }
    return html || escapeXml(str);
  }

  window.SvgLatex = {
    renderInline
  };
})();
