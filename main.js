(function () {
  const ROOT_ID = 'ai-hack-bm-root';
  const OVERLAY_ID = 'ai-hack-bm-overlay';

  const existingRoot = document.getElementById(ROOT_ID);
  const existingOverlay = document.getElementById(OVERLAY_ID);

  if (existingRoot) {
    [
      window.__aihTimer,
      window.__aihWaitTimer,
      window.__aihScanTimer,
      window.__aihTradeBadgeTimer
    ].forEach((timerId) => {
      if (timerId) clearTimeout(timerId);
    });

    [
      window.__aihTick,
      window.__aihWickTimer,
      window.__aihTrackTimer
    ].forEach((intervalId) => {
      if (intervalId) clearInterval(intervalId);
    });

    window.__aihActive = false;
    window.__aihScanning = false;
    window.__aihDom = null;
    window.__aihPred = null;
    window.__aihTicks = [];

    existingRoot.remove();
    if (existingOverlay) existingOverlay.remove();
    return;
  }

  const DURATION = 0;
  const SHOW_LABEL = true;
  const AUTO_NEW = true;
  const GEMINI_API_KEY = 'AQ.Ab8RN6Is-G1F03v-4d616nSFkxp4d8dPerLVMp74VSwikR66_w';
  const GEMINI_MODEL = 'gemini-2.5-flash';

  window.__aihAutoTrade = false;
  window.__aihAiGate = true;
  window.__aihUserTime = 5;
  window.__aihLastTradeTs = 0;
  window.__aihLastSig = null;
  window.__aihAiLast = null;
  window.__aihApiOk = null;
  window.__aihApiChecking = false;
  window.__aihApiTs = 0;
  window.__aihLastApiErr = '';
  window.__aihAuthMode = 'auto';
  window.__aihPre = {
    min: -1,
    sampling: false,
    samples: [],
    sentAi: false,
    ready: false,
    blocked: false,
    notified12: false
  };
  window.__aihWsTicks = window.__aihWsTicks || [];
  window.__aihWsLastTs = window.__aihWsLastTs || 0;
  window.__aihLiveStats = window.__aihLiveStats || {
    w: 0,
    t: 0,
    lossStreak: 0,
    cooldown: false
  };

  const styleEl = document.createElement('style');
  styleEl.id = `${ROOT_ID}-css`;
  styleEl.textContent = `
    @keyframes aihSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    @keyframes aihSpinR { from { transform: rotate(360deg); } to { transform: rotate(0deg); } }
    @keyframes aihBar { from { transform: scaleX(1); } to { transform: scaleX(0); } }
    @keyframes aihScanX { from { left: 4%; } to { left: 94%; } }
    @keyframes aihScanFill { from { transform: scaleX(0); } to { transform: scaleX(1); } }
    @keyframes aihPulseRing {
      0% { transform: scale(0.6); opacity: 0.95; }
      100% { transform: scale(2.3); opacity: 0; }
    }
    #${ROOT_ID} *, #${OVERLAY_ID} * {
      box-sizing: border-box;
      font-family: system-ui, -apple-system, sans-serif;
    }
  `;
  if (!document.getElementById(styleEl.id)) {
    document.head.appendChild(styleEl);
  }

  const overlay = document.createElement('div');
  overlay.id = OVERLAY_ID;
  overlay.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483646;overflow:hidden;';
  document.body.appendChild(overlay);

  const root = document.createElement('div');
  root.id = ROOT_ID;
  root.style.cssText = 'position:fixed;left:18px;bottom:140px;z-index:2147483647;display:flex;flex-direction:column;align-items:center;gap:4px;user-select:none;touch-action:none;';

  const orb = document.createElement('div');
  orb.style.cssText = 'position:relative;width:82px;height:82px;cursor:pointer;flex-shrink:0;display:flex;align-items:center;justify-content:center;';
  orb.innerHTML = `
    <svg id="aih-r1" viewBox="0 0 120 120" style="position:absolute;inset:0;width:100%;height:100%;animation:aihSpin 8s linear infinite">
      <circle cx="60" cy="60" r="55" fill="none" stroke="#2DD4BF" stroke-width="3.4" stroke-dasharray="40 12 14 12 48 14" stroke-linecap="round"/>
    </svg>
    <svg viewBox="0 0 120 120" style="position:absolute;inset:0;width:100%;height:100%;animation:aihSpinR 13s linear infinite">
      <circle cx="60" cy="60" r="45" fill="none" stroke="#10B981" stroke-width="1.8" stroke-dasharray="14 9 7 9"/>
    </svg>
    <div id="aih-core" style="position:relative;width:62px;height:62px;border-radius:50%;background:radial-gradient(circle,rgba(16,185,129,0.22) 0%,rgba(7,12,20,0.94) 72%);border:1.5px solid rgba(45,212,191,0.75);box-shadow:0 0 18px rgba(16,185,129,0.32);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;overflow:hidden;">
      <svg id="aih-bolt" viewBox="0 0 24 24" style="position:absolute;width:34px;height:34px;opacity:0.28;fill:#10B981;transition:all 0.15s ease;">
        <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>
      </svg>
      <span style="position:relative;font-size:9.5px;font-weight:800;letter-spacing:0.6px;color:#A7F3D0;text-shadow:0 1px 4px rgba(0,0,0,0.95)">AI HACK</span>
      <span id="aih-sub" style="position:relative;font-size:8px;font-weight:800;color:#34D399;margin-top:1px;display:none"></span>
    </div>
  `;

  function extractGeminiJson(respJson) {
    try {
      const cand = respJson && respJson.candidates && respJson.candidates[0];
      const parts = cand && cand.content && cand.content.parts;
      if (!parts || !parts.length) return null;
      let rawTxt = '';
      for (let i = 0; i < parts.length; i++) {
        if (parts[i].text) rawTxt += parts[i].text;
      }
      rawTxt = rawTxt.replace(/```json/gi, '').replace(/```/g, '').trim();
      const firstBrace = rawTxt.indexOf('{');
      const lastBrace = rawTxt.lastIndexOf('}');
      if (firstBrace >= 0 && lastBrace > firstBrace) {
        rawTxt = rawTxt.slice(firstBrace, lastBrace + 1);
      }
      return JSON.parse(rawTxt);
    } catch (e) {
      return null;
    }
  }

  async function callGeminiRaw(bodyObj, signal) {
    const baseUrl = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
    const isAuthKey = GEMINI_API_KEY.indexOf('AQ.') === 0;

    const attempts = [];
    if (window.__aihAuthMode === 'bearer') {
      attempts.push({
        url: baseUrl,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${GEMINI_API_KEY}`
        },
        mode: 'bearer'
      });
    } else if (window.__aihAuthMode === 'xgoog') {
      attempts.push({
        url: baseUrl,
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': GEMINI_API_KEY
        },
        mode: 'xgoog'
      });
    } else if (window.__aihAuthMode === 'query') {
      attempts.push({
        url: `${baseUrl}?key=${encodeURIComponent(GEMINI_API_KEY)}`,
        headers: { 'Content-Type': 'application/json' },
        mode: 'query'
      });
    } else if (isAuthKey) {
      attempts.push(
        {
          url: baseUrl,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${GEMINI_API_KEY}`
          },
          mode: 'bearer'
        },
        {
          url: baseUrl,
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': GEMINI_API_KEY
          },
          mode: 'xgoog'
        },
        {
          url: `${baseUrl}?key=${encodeURIComponent(GEMINI_API_KEY)}`,
          headers: { 'Content-Type': 'application/json' },
          mode: 'query'
        }
      );
    } else {
      attempts.push(
        {
          url: `${baseUrl}?key=${encodeURIComponent(GEMINI_API_KEY)}`,
          headers: { 'Content-Type': 'application/json' },
          mode: 'query'
        },
        {
          url: baseUrl,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${GEMINI_API_KEY}`
          },
          mode: 'bearer'
        }
      );
    }

    let lastStatus = 0;
    let lastNetErr = '';

    for (let i = 0; i < attempts.length; i++) {
      const att = attempts[i];
      try {
        const res = await fetch(att.url, {
          method: 'POST',
          headers: att.headers,
          signal,
          body: JSON.stringify(bodyObj)
        });
        if (res.ok) {
          window.__aihAuthMode = att.mode;
          const json = await res.json();
          return { ok: true, json, mode: att.mode };
        }
        lastStatus = res.status;
        if (res.status !== 401 && res.status !== 403) {
          break;
        }
      } catch (err) {
        if (err && err.name === 'AbortError') {
          lastNetErr = 'TIMEOUT';
          break;
        }
        lastNetErr = 'CORS/NET';
      }
    }

    return {
      ok: false,
      status: lastStatus,
      errCode: lastStatus ? `HTTP_${lastStatus}` : (lastNetErr || 'ERR')
    };
  }

  const timeOpts = [0, 5, 15, 30, 60];
  const timeRow = document.createElement('div');
  timeRow.id = 'aih-time-row';
  timeRow.style.cssText = 'display:flex;align-items:center;gap:2px;background:rgba(10,15,25,0.92);border:1px solid rgba(45,212,191,0.35);border-radius:9px;padding:2px;box-shadow:0 3px 10px rgba(0,0,0,0.55);';

  const timeBtns = [];
  function syncTimeBtns() {
    const cur = window.__aihUserTime || 0;
    for (let i = 0; i < timeBtns.length; i++) {
      const b = timeBtns[i];
      const v = parseInt(b.getAttribute('data-t'), 10);
      const act = v === cur;
      b.style.cssText = `border:none;border-radius:6px;font-size:7.5px;font-weight:800;padding:2px 4.5px;cursor:pointer;letter-spacing:0.2px;background:${act ? '#14B8A6' : 'transparent'};color:${act ? '#042F2E' : '#94A3B8'};transition:all 0.12s;`;
    }
  }

  for (let ti = 0; ti < timeOpts.length; ti++) {
    const secVal = timeOpts[ti];
    const tb = document.createElement('button');
    tb.type = 'button';
    tb.setAttribute('data-t', String(secVal));
    tb.textContent = secVal === 0 ? 'AI' : (secVal === 60 ? '1m' : `${secVal}s`);
    tb.onpointerdown = (e) => e.stopPropagation();
    tb.onclick = (e) => {
      e.stopPropagation();
      window.__aihUserTime = secVal;
      if (secVal !== 60) {
        window.__aihAiLast = null;
      } else if (window.__aihApiOk !== true) {
        checkApiStatus(true);
      }
      syncTimeBtns();
      syncAiBtn();
      if (secVal === 60 && (!window.__aihAiGate || !GEMINI_API_KEY || window.__aihApiOk === false)) {
        clearOverlay();
        const errTag = window.__aihLastApiErr ? ` (${window.__aihLastApiErr})` : '';
        showTradeToast(`⛔ 1m BLOCKED · GEMINI API ERROR${errTag}`, '#EF4444', '#F87171');
        return;
      }
      if (window.__aihActive && window.__aihGlCache) {
        renderProjection(analyzeSnap(window.__aihGlCache.snap, window.__aihPred), true);
      }
      showTradeToast(
        secVal === 60
          ? '⏱ 1m · DIRECT GEMINI AI + PRE-SCAN ON'
          : (secVal === 0 ? '⏱ AI AUTO (LOCAL QUANT)' : `⏱ ${secVal}s (LOCAL QUANT)`),
        '#14B8A6',
        '#5EEAD4'
      );
    };
    timeRow.appendChild(tb);
    timeBtns.push(tb);
  }
  syncTimeBtns();

  const actRow = document.createElement('div');
  actRow.style.cssText = 'display:flex;align-items:center;gap:3px;';

  const aiBtn = document.createElement('button');
  aiBtn.id = 'aih-ai-btn';
  aiBtn.type = 'button';

  function syncAiBtn() {
    const hasKey = !!GEMINI_API_KEY;
    const on = !!window.__aihAiGate && hasKey;
    const is1m = (window.__aihUserTime || 0) === 60;
    const apiSt = window.__aihApiOk;
    if (!hasKey || apiSt === false) {
      const errCode = window.__aihLastApiErr ? ` ${window.__aihLastApiErr}` : '';
      aiBtn.textContent = is1m ? `API ERR${errCode}` : (!window.__aihAiGate ? 'AI: OFF' : `NO API${errCode}`);
      aiBtn.style.cssText = `border:1px solid ${is1m ? '#EF4444' : '#F59E0B'};background:${is1m ? 'rgba(239,68,68,0.22)' : 'rgba(245,158,11,0.16)'};color:${is1m ? '#FCA5A5' : '#FCD34D'};font-size:7.5px;font-weight:800;padding:2px 6px;border-radius:10px;cursor:pointer;letter-spacing:0.3px;box-shadow:0 2px 8px rgba(0,0,0,0.5);white-space:nowrap;`;
      return;
    }
    if (!on) {
      aiBtn.textContent = 'AI: OFF';
      aiBtn.style.cssText = 'border:1px solid #475569;background:rgba(15,23,42,0.88);color:#94A3B8;font-size:7.5px;font-weight:800;padding:2px 6px;border-radius:10px;cursor:pointer;letter-spacing:0.3px;box-shadow:0 2px 8px rgba(0,0,0,0.5);white-space:nowrap;';
      return;
    }
    if (apiSt === null) {
      aiBtn.textContent = is1m ? 'GEMINI: CHECK...' : 'GEMINI: 1m';
      aiBtn.style.cssText = 'border:1px solid #475569;background:rgba(15,23,42,0.88);color:#94A3B8;font-size:7.5px;font-weight:800;padding:2px 6px;border-radius:10px;cursor:pointer;letter-spacing:0.3px;box-shadow:0 2px 8px rgba(0,0,0,0.5);white-space:nowrap;';
      return;
    }
    aiBtn.textContent = is1m ? 'GEMINI: ON (1m)' : 'GEMINI: READY';
    aiBtn.style.cssText = `border:1px solid ${is1m ? '#06B6D4' : '#10B981'};background:${is1m ? 'rgba(6,182,212,0.22)' : 'rgba(16,185,129,0.16)'};color:${is1m ? '#67E8F9' : '#6EE7B7'};font-size:7.5px;font-weight:800;padding:2px 6px;border-radius:10px;cursor:pointer;letter-spacing:0.3px;box-shadow:0 2px 8px rgba(0,0,0,0.5);white-space:nowrap;`;
  }

  function checkApiStatus(force) {
    if (!GEMINI_API_KEY) {
      window.__aihApiOk = false;
      window.__aihLastApiErr = 'NO_KEY';
      syncAiBtn();
      return Promise.resolve(false);
    }
    if (window.__aihApiChecking) return Promise.resolve(window.__aihApiOk === true);
    if (!force && window.__aihApiOk === true && Date.now() - (window.__aihApiTs || 0) < 60000) {
      return Promise.resolve(true);
    }
    window.__aihApiChecking = true;
    syncAiBtn();
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const tm = ctrl ? setTimeout(() => ctrl.abort(), 5500) : null;

    return callGeminiRaw(
      {
        contents: [{ parts: [{ text: 'Reply ONLY with JSON: {"ok":true}' }] }],
        generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 20 }
      },
      ctrl ? ctrl.signal : undefined
    ).then((res) => {
      if (tm) clearTimeout(tm);
      window.__aihApiChecking = false;
      window.__aihApiTs = Date.now();
      if (!res.ok) {
        window.__aihApiOk = false;
        window.__aihLastApiErr = res.errCode || 'ERR';
        syncAiBtn();
        return false;
      }
      const hasResp = Boolean(res.json && res.json.candidates && res.json.candidates.length);
      window.__aihApiOk = hasResp;
      window.__aihLastApiErr = hasResp ? '' : 'EMPTY';
      syncAiBtn();
      return hasResp;
    });
  }

  syncAiBtn();
  checkApiStatus(true);

  aiBtn.onpointerdown = (e) => e.stopPropagation();
  aiBtn.onclick = (e) => {
    e.stopPropagation();
    window.__aihAiGate = !window.__aihAiGate;
    if (!window.__aihAiGate) {
      window.__aihAiLast = null;
    } else {
      window.__aihAuthMode = 'auto';
      checkApiStatus(true);
    }
    syncAiBtn();
  };

  const autoBtn = document.createElement('button');
  autoBtn.id = 'aih-auto-btn';
  autoBtn.type = 'button';

  function syncAutoBtn() {
    const cd = window.__aihLiveStats && window.__aihLiveStats.cooldown;
    const on = !!window.__aihAutoTrade;
    if (cd) {
      autoBtn.textContent = 'COOLDOWN · RESET';
      autoBtn.style.cssText = 'border:1px solid #F59E0B;background:rgba(245,158,11,0.22);color:#FBBF24;font-size:7.5px;font-weight:800;padding:2px 6px;border-radius:10px;cursor:pointer;letter-spacing:0.3px;box-shadow:0 2px 8px rgba(0,0,0,0.5);white-space:nowrap;';
      return;
    }
    autoBtn.textContent = on ? 'AUTO: ON' : 'AUTO: OFF';
    autoBtn.style.cssText = `border:1px solid ${on ? '#10B981' : '#475569'};background:${on ? 'rgba(16,185,129,0.22)' : 'rgba(15,23,42,0.88)'};color:${on ? '#34D399' : '#94A3B8'};font-size:7.5px;font-weight:800;padding:2px 6px;border-radius:10px;cursor:pointer;letter-spacing:0.3px;box-shadow:0 2px 8px rgba(0,0,0,0.5);white-space:nowrap;`;
  }

  syncAutoBtn();
  autoBtn.onpointerdown = (e) => e.stopPropagation();
  autoBtn.onclick = (e) => {
    e.stopPropagation();
    if (window.__aihLiveStats && window.__aihLiveStats.cooldown) {
      window.__aihLiveStats.cooldown = false;
      window.__aihLiveStats.lossStreak = 0;
      window.__aihAutoTrade = true;
    } else {
      window.__aihAutoTrade = !window.__aihAutoTrade;
    }
    syncAutoBtn();
  };

  actRow.appendChild(aiBtn);
  actRow.appendChild(autoBtn);
  root.appendChild(orb);
  root.appendChild(timeRow);
  root.appendChild(actRow);
  document.body.appendChild(root);

  function countHits(snap) {
    if (!snap || !snap.data) return 0;
    const { w, h, data: img } = snap;
    const sx = Math.floor(w * 0.04);
    const ex = Math.floor(w * 0.84);
    const sy = Math.floor(h * 0.06);
    const ey = Math.floor(h * 0.91);
    let hits = 0;
    for (let x = sx; x < ex; x += 3) {
      for (let y = sy; y < ey; y += 3) {
        const p = (y * w + x) * 4;
        const R = img[p], G = img[p + 1], B = img[p + 2], A = img[p + 3];
        if (A < 70) continue;
        if ((G > R + 18 && G > B + 8 && G > 75) || (R > G + 18 && R > B + 8 && R > 85)) {
          hits++;
        }
      }
    }
    return hits;
  }

  function readWebGLSnap(gl, cv, r) {
    try {
      if (gl.getParameter && gl.FRAMEBUFFER_BINDING && gl.getParameter(gl.FRAMEBUFFER_BINDING) !== null) return null;
      const gw = gl.drawingBufferWidth || cv.width;
      const gh = gl.drawingBufferHeight || cv.height;
      if (gw < 100 || gh < 100) return null;
      const raw = new Uint8Array(gw * gh * 4);
      gl.readPixels(0, 0, gw, gh, gl.RGBA, gl.UNSIGNED_BYTE, raw);
      const scale = Math.min(1, 520 / Math.max(1, r.width));
      const tw = Math.max(120, Math.round(r.width * scale));
      const th = Math.max(100, Math.round(r.height * scale));
      const stepX = Math.max(1, Math.floor(gw / tw));
      const out = new Uint8ClampedArray(tw * th * 4);
      for (let y = 0; y < th; y++) {
        const gy = Math.max(0, Math.min(gh - 1, gh - 1 - Math.floor((y / th) * gh)));
        for (let x = 0; x < tw; x++) {
          const gx = Math.max(0, Math.min(gw - 1, Math.floor((x / tw) * gw)));
          let bestSi = (gy * gw + gx) * 4;
          if (stepX >= 2 && gx + 1 < gw) {
            const si2 = bestSi + 4;
            const s1 = raw[bestSi] + raw[bestSi + 1] + raw[bestSi + 2] + Math.abs(raw[bestSi + 1] - raw[bestSi]);
            const s2 = raw[si2] + raw[si2 + 1] + raw[si2 + 2] + Math.abs(raw[si2 + 1] - raw[si2]);
            if (s2 > s1) bestSi = si2;
          }
          const di = (y * tw + x) * 4;
          out[di] = raw[bestSi];
          out[di + 1] = raw[bestSi + 1];
          out[di + 2] = raw[bestSi + 2];
          out[di + 3] = raw[bestSi + 3];
        }
      }
      return { w: tw, h: th, data: out, rect: r };
    } catch (e) {
      return null;
    }
  }

  function read2DSnap(cv, r) {
    const scale = Math.min(1, 520 / Math.max(1, r.width));
    const tw = Math.max(120, Math.round(r.width * scale));
    const th = Math.max(100, Math.round(r.height * scale));
    try {
      const tmp = document.createElement('canvas');
      tmp.width = tw;
      tmp.height = th;
      const tcx = tmp.getContext('2d', { willReadFrequently: true }) || tmp.getContext('2d');
      if (tcx) {
        tcx.drawImage(cv, 0, 0, tw, th);
        const s1 = { w: tw, h: th, data: tcx.getImageData(0, 0, tw, th).data, rect: r };
        if (countHits(s1) >= 8) return s1;
      }
    } catch (e) {}
    try {
      const cx = cv.getContext('2d');
      if (cx && cv.width >= 100 && cv.height >= 100) {
        const s2 = { w: cv.width, h: cv.height, data: cx.getImageData(0, 0, cv.width, cv.height).data, rect: r };
        if (countHits(s2) >= 8) return s2;
      }
    } catch (e) {}
    return null;
  }

  window.__aihNeedGl = true;
  window.__aihGlQueued = false;
  window.__aihGlCache = null;
  window.__aihOnCapture = null;
  window.__aihGlLastTs = 0;

  window.__aihGlCaptureFn = function (glCtx) {
    if (window.__aihGlQueued) return;
    if (!window.__aihNeedGl && !window.__aihActive) return;
    const nowTs = Date.now();
    if (!window.__aihNeedGl && nowTs - window.__aihGlLastTs < 45) return;
    window.__aihGlQueued = true;
    Promise.resolve().then(() => {
      window.__aihGlQueued = false;
      try {
        const cv = glCtx.canvas;
        if (!cv || !cv.getBoundingClientRect) return;
        const r = cv.getBoundingClientRect();
        if (r.width < 130 || r.height < 110 || r.bottom <= 0 || r.top >= window.innerHeight) return;
        const snap = read2DSnap(cv, r) || readWebGLSnap(glCtx, cv, r);
        if (snap && countHits(snap) >= 8) {
          window.__aihGlLastTs = Date.now();
          window.__aihGlCache = { snap, ts: window.__aihGlLastTs };
          window.__aihNeedGl = false;
          if (window.__aihOnCapture) {
            const fn = window.__aihOnCapture;
            window.__aihOnCapture = null;
            fn(snap);
          } else if (window.__aihActive && window.__aihDom) {
            renderProjection(analyzeSnap(snap, window.__aihPred), true);
          }
        }
      } catch (e) {}
    });
  };

  function hookGLProto(proto) {
    if (!proto || proto.__aihHooked) return;
    proto.__aihHooked = true;
    ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced'].forEach((mName) => {
      const orig = proto[mName];
      if (typeof orig !== 'function') return;
      proto[mName] = function () {
        const res = orig.apply(this, arguments);
        if (window.__aihGlCaptureFn) window.__aihGlCaptureFn(this);
        return res;
      };
    });
  }

  if (typeof WebGLRenderingContext !== 'undefined') hookGLProto(WebGLRenderingContext.prototype);
  if (typeof WebGL2RenderingContext !== 'undefined') hookGLProto(WebGL2RenderingContext.prototype);

  function parseWsPayload(raw) {
    if (!raw) return;
    let s = '';
    if (typeof raw === 'string') {
      s = raw;
    } else if (raw instanceof ArrayBuffer && typeof TextDecoder !== 'undefined') {
      try {
        s = new TextDecoder().decode(new Uint8Array(raw.slice(0, 900)));
      } catch (e) {}
    }
    if (!s || s.length < 8) return;
    let m = /(?:quotes\/stream|price|close)["\],:\s]+([0-9]+\.[0-9]{2,6})/i.exec(s);
    if (!m) {
      const mArr = /\["([A-Za-z0-9_\/\-]+)"\s*,\s*\d{9,14}(?:\.\d+)?\s*,\s*([0-9]+\.[0-9]{2,6})\]/.exec(s);
      if (mArr) m = [mArr[0], mArr[2]];
    }
    if (m) {
      const pr = parseFloat(m[1]);
      if (!isNaN(pr) && pr > 0) {
        const nowW = Date.now();
        let arr = window.__aihWsTicks;
        if (arr.length && Math.abs(pr - arr[arr.length - 1].p) / Math.max(1e-6, arr[arr.length - 1].p) > 0.06) {
          arr = [];
        }
        arr.push({ ts: nowW, p: pr });
        if (arr.length > 150) arr.shift();
        window.__aihWsTicks = arr;
        window.__aihWsLastTs = nowW;
      }
    }
  }

  function bindWs(ws) {
    if (!ws || ws.__aihWsBound) return;
    ws.__aihWsBound = true;
    try {
      ws.addEventListener('message', (ev) => parseWsPayload(ev.data));
    } catch (e) {}
  }

  if (typeof window.WebSocket === 'function' && !window.WebSocket.prototype.__aihWsHooked) {
    window.WebSocket.prototype.__aihWsHooked = true;
    const origWsSend = window.WebSocket.prototype.send;
    window.WebSocket.prototype.send = function () {
      bindWs(this);
      return origWsSend.apply(this, arguments);
    };
    const OrigWS = window.WebSocket;
    if (!OrigWS.__aihWrapped) {
      const WrappedWS = function (u, p) {
        const ws = p !== undefined ? new OrigWS(u, p) : new OrigWS(u);
        bindWs(ws);
        return ws;
      };
      WrappedWS.prototype = OrigWS.prototype;
      WrappedWS.CONNECTING = OrigWS.CONNECTING;
      WrappedWS.OPEN = OrigWS.OPEN;
      WrappedWS.CLOSING = OrigWS.CLOSING;
      WrappedWS.CLOSED = OrigWS.CLOSED;
      WrappedWS.__aihWrapped = true;
      try {
        window.WebSocket = WrappedWS;
      } catch (e) {}
    }
  }

  function collectNodes(rootDoc, tag, out) {
    try {
      const els = rootDoc.querySelectorAll(tag);
      for (let i = 0; i < els.length; i++) out.push(els[i]);
      const all = rootDoc.querySelectorAll('*');
      for (let j = 0; j < all.length; j++) {
        if (all[j].shadowRoot) collectNodes(all[j].shadowRoot, tag, out);
      }
    } catch (e) {}
  }

  function getCanvasesAndFrames() {
    const cvs = [], iframes = [];
    collectNodes(document, 'canvas', cvs);
    collectNodes(document, 'iframe', iframes);
    for (let i = 0; i < iframes.length; i++) {
      try {
        const doc = iframes[i].contentDocument || iframes[i].contentWindow.document;
        if (doc) collectNodes(doc, 'canvas', cvs);
      } catch (e) {}
    }
    return { cvs, iframes };
  }

  function findFallbackChartRect(cvs, iframes) {
    let bestRect = null, maxArea = 0;
    const check = (list) => {
      for (let i = 0; i < list.length; i++) {
        const el = list[i];
        if (el.id === ROOT_ID || el.id === OVERLAY_ID) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 150 || r.height < 120 || r.bottom <= 0 || r.top >= window.innerHeight) continue;
        const area = r.width * r.height;
        if (area > maxArea) {
          maxArea = area;
          bestRect = r;
        }
      }
    };
    check(cvs);
    if (!bestRect) check(iframes);
    if (!bestRect) {
      try {
        const chartEls = document.querySelectorAll('[class*="chart"],[id*="chart"],[class*="trading"],main');
        check(chartEls);
      } catch (e) {}
    }
    if (!bestRect) {
      const vw = window.innerWidth || 360;
      const vh = window.innerHeight || 640;
      bestRect = {
        left: 8,
        top: Math.round(vh * 0.16),
        right: vw - 8,
        bottom: Math.round(vh * 0.70),
        width: vw - 16,
        height: Math.round(vh * 0.54)
      };
    }
    return bestRect;
  }

  function readQuotexTimer() {
    const now = new Date();
    const fallbackRem = Math.max(1, 60 - now.getSeconds());
    let remSec = -1, tradeSec = -1, clockSec = -1;
    try {
      const nodes = document.querySelectorAll('div,span,button,input');
      const rx3 = /^(\d{2}):(\d{2}):(\d{2})(?:\s|$)/;
      const rx2 = /^(\d{2}):(\d{2})$/;
      for (let i = 0; i < nodes.length; i++) {
        const el = nodes[i];
        if (el.closest && (el.closest(`#${ROOT_ID}`) || el.closest(`#${OVERLAY_ID}`))) continue;
        if (el.children && el.children.length > 0) continue;
        const txt = (el.value !== undefined && el.value !== '' ? el.value : el.textContent || '').trim();
        if (!txt || txt.length > 18) continue;
        const m3 = rx3.exec(txt);
        if (m3) {
          const hh = parseInt(m3[1], 10), mm = parseInt(m3[2], 10), ss = parseInt(m3[3], 10);
          if (hh === 0 && mm <= 15 && ss < 60 && tradeSec < 0) {
            tradeSec = mm * 60 + ss;
          } else if (hh <= 23 && mm < 60 && ss < 60) {
            clockSec = Math.max(1, 60 - ss);
          }
          continue;
        }
        const m2 = rx2.exec(txt);
        if (m2) {
          const mm2 = parseInt(m2[1], 10), ss2 = parseInt(m2[2], 10);
          if (mm2 <= 5 && ss2 < 60 && remSec < 0) {
            remSec = mm2 * 60 + ss2;
          }
        }
      }
    } catch (e) {}
    if (remSec <= 0) remSec = clockSec > 0 ? clockSec : fallbackRem;
    if (remSec > 60) remSec = remSec - Math.floor(remSec / 60) * 60;
    if (remSec <= 0) remSec = fallbackRem;
    return { remSec, tradeSec: tradeSec > 0 ? tradeSec : 5 };
  }

  function detectMarketInfo() {
    let pair = 'MARKET', isOtc = false;
    try {
      const els = document.querySelectorAll('span,div,button,p');
      const prx = /([A-Z]{3}\s*\/\s*[A-Z]{3}(?:\s*\(OTC\))?)/i;
      for (let i = 0; i < els.length; i++) {
        const el = els[i];
        if (el.closest && (el.closest(`#${ROOT_ID}`) || el.closest(`#${OVERLAY_ID}`))) continue;
        if (el.children && el.children.length > 2) continue;
        const tx = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (!tx || tx.length > 28) continue;
        const mm = prx.exec(tx);
        if (mm) {
          pair = mm[1].toUpperCase();
          isOtc = pair.indexOf('OTC') >= 0;
          break;
        }
      }
    } catch (e) {}
    return { pair, isOtc };
  }

  function calcEMA(vals, period) {
    if (!vals.length) return 0;
    const k = 2 / (period + 1);
    let e = vals[0];
    for (let i = 1; i < vals.length; i++) {
      e = vals[i] * k + e * (1 - k);
    }
    return e;
  }

  function scoreSeq(seq, liveY, vel3, vel8, snapVel, hasRunBody, runC, pxScaleY, tW, rW, isOtc, tickUpRatio, wsBias) {
    if (!seq || seq.length < 3) {
      return {
        score: 0, trendScore: 0, revScore: 0, isUp: true, rsi: 50, stochK: 50,
        mtfDir: 'FLAT', supY: -1, resY: -1, tag: 'SCAN',
        avgBody: Math.round(24 * pxScaleY), avgUW: 8, avgLW: 8, conf: 52,
        isChop: false, isSpike: false
      };
    }
    const tw = tW || 1, rw = rW || 1;
    const closes = [];
    let avgBody = 0, avgRange = 0, avgUW = 0, avgLW = 0, nW = 0, dojiCnt = 0, prevRange = 0, prevN = 0;

    for (let i = 0; i < seq.length; i++) {
      const c = seq[i];
      closes.push(c.isUp ? c.bTop : c.bBot);
      avgBody += c.bodyH;
      avgRange += c.rangeH;
      if (i < seq.length - 1) {
        prevRange += c.rangeH;
        prevN++;
      }
      if (i >= seq.length - 4 && c.bodyH <= c.rangeH * 0.24) dojiCnt++;
      if (i >= Math.max(0, seq.length - 6)) {
        const uw = Math.max(0, Math.min(c.bTop, c.bBot) - c.wTop);
        const lw = Math.max(0, c.wBot - Math.max(c.bTop, c.bBot));
        avgUW += uw;
        avgLW += lw;
        nW++;
      }
    }

    avgBody /= seq.length;
    avgRange /= seq.length;
    prevRange = prevN ? prevRange / prevN : avgRange;
    avgUW = nW ? avgUW / nW : avgBody * 0.28;
    avgLW = nW ? avgLW / nW : avgBody * 0.28;

    let trendScore = 0, revScore = 0, tag = 'EMA';
    const ema5 = calcEMA(closes, 5);
    const ema12 = calcEMA(closes, 12);
    const ema20 = calcEMA(closes, 20);
    const prevEma5 = closes.length >= 2 ? calcEMA(closes.slice(0, -1), 5) : ema5;

    if (ema5 < ema12 && ema5 <= prevEma5) trendScore += 2.2;
    else if (ema5 > ema12 && ema5 >= prevEma5) trendScore -= 2.2;
    else if (ema5 < ema12) trendScore += 0.9;
    else trendScore -= 0.9;

    if (closes.length >= 8) {
      const mid = Math.floor(closes.length / 2);
      let earlyAvg = 0, lateAvg = 0;
      for (let m1 = 0; m1 < mid; m1++) earlyAvg += closes[m1];
      for (let m2 = mid; m2 < closes.length; m2++) lateAvg += closes[m2];
      earlyAvg /= Math.max(1, mid);
      lateAvg /= Math.max(1, closes.length - mid);
      if (ema5 < ema20 && lateAvg < earlyAvg - avgBody * 0.25) trendScore += 0.95;
      else if (ema5 > ema20 && lateAvg > earlyAvg + avgBody * 0.25) trendScore -= 0.95;
    }

    let mtfDir = 'FLAT';
    if (seq.length >= 10) {
      const b1O = seq[seq.length - 10].isUp ? seq[seq.length - 10].bBot : seq[seq.length - 10].bTop;
      const b1C = closes[closes.length - 6];
      const b2O = seq[seq.length - 5].isUp ? seq[seq.length - 5].bBot : seq[seq.length - 5].bTop;
      const b2C = closes[closes.length - 1];
      const b1M = (b1O + b1C) / 2, b2M = (b2O + b2C) / 2;
      if (b2C < b2O - avgBody * 0.2 && b2M < b1M) {
        mtfDir = 'UP';
        trendScore += 1.15;
      } else if (b2C > b2O + avgBody * 0.2 && b2M > b1M) {
        mtfDir = 'DOWN';
        trendScore -= 1.15;
      }
    }

    const bbN = Math.min(20, closes.length);
    let sma = 0, sq = 0;
    for (let bi = closes.length - bbN; bi < closes.length; bi++) sma += closes[bi];
    sma /= bbN;
    for (let bi = closes.length - bbN; bi < closes.length; bi++) {
      const dv = closes[bi] - sma;
      sq += dv * dv;
    }
    const std = Math.sqrt(sq / bbN);
    const upperBB = sma - 2.0 * std;
    const lowerBB = sma + 2.0 * std;
    const bbWidth = (4.0 * std) / Math.max(4, avgRange);
    const isChop = (dojiCnt >= 3) || (bbWidth < 1.25 && avgBody < avgRange * 0.36);
    const oscMult = Math.abs(trendScore) >= 2.6 ? 0.35 : 1.0;

    let gains = 0, losses = 0;
    const rsiN = Math.min(7, closes.length - 1);
    for (let i = closes.length - rsiN; i < closes.length; i++) {
      const diff = closes[i - 1] - closes[i];
      if (diff > 0) gains += diff;
      else losses -= diff;
    }
    const rs = losses > 0.001 ? (gains / rsiN) / (losses / rsiN) : 10;
    const rsi = Math.round(100 - 100 / (1 + rs));

    if (rsi <= 24) {
      revScore += 2.0 * oscMult;
      if (oscMult > 0.5) tag = 'RSI-OS';
    } else if (rsi >= 76) {
      revScore -= 2.0 * oscMult;
      if (oscMult > 0.5) tag = 'RSI-OB';
    } else if (rsi >= 54) {
      trendScore += 1.0;
    } else if (rsi <= 46) {
      trendScore -= 1.0;
    }

    const refY = liveY > 0 ? liveY : closes[closes.length - 1];
    const stN = Math.min(5, seq.length);
    let hi5 = seq[seq.length - 1].wTop;
    let lo5 = seq[seq.length - 1].wBot;
    for (let si = seq.length - stN; si < seq.length; si++) {
      if (seq[si].wTop < hi5) hi5 = seq[si].wTop;
      if (seq[si].wBot > lo5) lo5 = seq[si].wBot;
    }
    const stochK = Math.max(0, Math.min(100, Math.round(((lo5 - refY) / Math.max(4, lo5 - hi5)) * 100)));
    if (stochK <= 18 && rsi <= 34) {
      revScore += 1.25 * oscMult;
      if (oscMult > 0.5) tag = 'STOCH-OS';
    } else if (stochK >= 82 && rsi >= 66) {
      revScore -= 1.25 * oscMult;
      if (oscMult > 0.5) tag = 'STOCH-OB';
    }

    if (std > 2) {
      if (refY >= lowerBB && rsi <= 36) {
        revScore += 1.5;
        tag = 'BB-OS';
      } else if (refY <= upperBB && rsi >= 64) {
        revScore -= 1.5;
        tag = 'BB-OB';
      }
    }

    const tol = Math.max(4, avgRange * 0.32);
    const supLevels = [], resLevels = [];
    for (let i = 1; i < seq.length - 1; i++) {
      if (seq[i].wBot >= seq[i - 1].wBot && seq[i].wBot >= seq[i + 1].wBot) {
        const py = seq[i].wBot;
        let foundS = false;
        for (let li = 0; li < supLevels.length; li++) {
          if (Math.abs(supLevels[li].y - py) <= tol) {
            supLevels[li].y = (supLevels[li].y * supLevels[li].cnt + py) / (supLevels[li].cnt + 1);
            supLevels[li].cnt++;
            foundS = true;
            break;
          }
        }
        if (!foundS) supLevels.push({ y: py, cnt: 1 });
      }
      if (seq[i].wTop <= seq[i - 1].wTop && seq[i].wTop <= seq[i + 1].wTop) {
        const pyR = seq[i].wTop;
        let foundR = false;
        for (let ri = 0; ri < resLevels.length; ri++) {
          if (Math.abs(resLevels[ri].y - pyR) <= tol) {
            resLevels[ri].y = (resLevels[ri].y * resLevels[ri].cnt + pyR) / (resLevels[ri].cnt + 1);
            resLevels[ri].cnt++;
            foundR = true;
            break;
          }
        }
        if (!foundR) resLevels.push({ y: pyR, cnt: 1 });
      }
    }

    let supY = -1, supCnt = 0, resY = -1, resCnt = 0;
    for (let li = 0; li < supLevels.length; li++) {
      if (supLevels[li].cnt < 2) continue;
      if (supLevels[li].y >= refY - tol * 0.35 && (supY < 0 || supLevels[li].cnt > supCnt)) {
        supY = supLevels[li].y;
        supCnt = supLevels[li].cnt;
      }
    }
    for (let ri = 0; ri < resLevels.length; ri++) {
      if (resLevels[ri].cnt < 2) continue;
      if (resLevels[ri].y <= refY + tol * 0.35 && (resY < 0 || resLevels[ri].cnt > resCnt)) {
        resY = resLevels[ri].y;
        resCnt = resLevels[ri].cnt;
      }
    }
    if (supY > 0 && Math.abs(refY - supY) <= tol * 1.25) {
      revScore += 2.0;
      tag = 'SUP';
    }
    if (resY > 0 && Math.abs(refY - resY) <= tol * 1.25) {
      revScore -= 2.0;
      tag = 'RES';
    }

    const p1 = seq[seq.length - 1];
    const p1Cl = p1.isUp ? p1.bTop : p1.bBot;
    const isSpike = (p1.rangeH > prevRange * 2.45) || (hasRunBody && runC && runC.rangeH > avgRange * 2.55);

    if (seq.length >= 6) {
      let swHi = seq[seq.length - 2].wTop, swLo = seq[seq.length - 2].wBot;
      for (let swi = Math.max(0, seq.length - 6); swi < seq.length - 1; swi++) {
        if (seq[swi].wTop < swHi) swHi = seq[swi].wTop;
        if (seq[swi].wBot > swLo) swLo = seq[swi].wBot;
      }
      if (p1.wBot > swLo + tol * 0.25 && p1Cl <= swLo) {
        revScore += 2.15;
        tag = 'SWEEP-UP';
      } else if (p1.wTop < swHi - tol * 0.25 && p1Cl >= swHi) {
        revScore -= 2.15;
        tag = 'SWEEP-DN';
      }
    }

    const p1UW = Math.max(0, Math.min(p1.bTop, p1.bBot) - p1.wTop);
    const p1LW = Math.max(0, p1.wBot - Math.max(p1.bTop, p1.bBot));
    if (p1LW > p1.bodyH * 1.35 && p1LW > p1UW * 1.5) {
      revScore += 1.8;
      if (tag.indexOf('SWEEP') < 0) tag = 'PIN-UP';
    } else if (p1UW > p1.bodyH * 1.35 && p1UW > p1LW * 1.5) {
      revScore -= 1.8;
      if (tag.indexOf('SWEEP') < 0) tag = 'PIN-DN';
    }

    if (seq.length >= 2) {
      const p2 = seq[seq.length - 2];
      if (p1.bodyH > p2.bodyH * 1.2 && p1.isUp !== p2.isUp) {
        revScore += p1.isUp ? 1.7 : -1.7;
        if (tag.indexOf('SWEEP') < 0) tag = 'ENGULF';
      }
    }

    let streak = 0;
    const refDir = p1.isUp;
    for (let i = seq.length - 1; i >= 0; i--) {
      if (seq[i].isUp === refDir) streak++;
      else break;
    }
    if (streak >= (isOtc ? 4 : 5) && oscMult > 0.5) {
      revScore += refDir ? -1.2 : 1.2;
    }
    if (hasRunBody && runC && runC.bodyH > avgBody * 0.32) {
      trendScore += runC.isUp ? 1.1 : -1.1;
    }
    if (Math.abs(vel3) >= 1.2 || Math.abs(vel8) >= 1.0) {
      const vDir = vel3 + vel8 * 0.6;
      trendScore += Math.max(-1.6, Math.min(1.6, vDir * 0.45));
    }
    if (typeof tickUpRatio === 'number' && tickUpRatio >= 0) {
      if (tickUpRatio >= 0.72) trendScore += 0.85;
      else if (tickUpRatio <= 0.28) trendScore -= 0.85;
    }
    if (typeof wsBias === 'number' && wsBias !== 0) {
      trendScore += Math.max(-1.1, Math.min(1.1, wsBias));
    }
    if (Math.abs(snapVel) >= 1.4) {
      revScore += Math.max(-1.5, Math.min(1.5, snapVel * 0.55));
      if (Math.abs(snapVel) >= 2.5 && tag.indexOf('SWEEP') < 0) {
        tag = snapVel > 0 ? 'SNAP-UP' : 'SNAP-DN';
      }
    }

    const regT = isOtc ? 0.92 : 1.12;
    const regR = isOtc ? 1.14 : 0.95;
    let score = trendScore * tw * regT + revScore * rw * regR;

    if (mtfDir === 'UP' && score < 0 && tag.indexOf('SWEEP') < 0 && tag.indexOf('BB') < 0) {
      score *= 0.76;
    } else if (mtfDir === 'DOWN' && score > 0 && tag.indexOf('SWEEP') < 0 && tag.indexOf('BB') < 0) {
      score *= 0.76;
    }

    if (isSpike) {
      score *= 0.3;
      tag = 'SPIKE';
    } else if (isChop) {
      score *= 0.35;
      tag = 'CHOP';
    }

    const absS = Math.abs(score);
    const conf = Math.max(42, Math.min(97, Math.round(50 + absS * 5.1)));

    return {
      score, trendScore, revScore, isUp: score >= 0,
      rsi, stochK, mtfDir, supY, resY, tag,
      avgBody, avgUW, avgLW, conf, isChop, isSpike
    };
  }

  function analyzeSnap(snap, lockedPred) {
    const { data: d, w, h, rect: bestRect } = snap;
    const sx = Math.floor(w * 0.03), ex = Math.floor(w * 0.855);
    const sy = Math.floor(h * 0.085), ey = Math.floor(h * 0.91);
    const sw = ex - sx, sh = ey - sy;
    const pxScaleX = w / Math.max(1, bestRect.width);
    const pxScaleY = h / Math.max(1, bestRect.height);

    const blueCounts = [];
    let maxBlue = 0;
    const axX = Math.floor(w * 0.82);
    for (let y0 = sy; y0 < ey; y0 += 2) {
      let bRow = 0;
      for (let x0 = axX; x0 < w - 2; x0 += 2) {
        const q = (y0 * w + x0) * 4;
        if (d[q + 2] > d[q] + 32 && d[q + 2] > d[q + 1] + 6 && d[q + 2] > 130 && d[q + 3] > 120) {
          bRow++;
        }
      }
      blueCounts.push({ y: y0, b: bRow });
      if (bRow > maxBlue) maxBlue = bRow;
    }

    let bluePillY = -1;
    if (maxBlue >= 3) {
      let bTopBand = -1, bBotBand = -1;
      for (let bi = 0; bi < blueCounts.length; bi++) {
        if (blueCounts[bi].b >= maxBlue * 0.6) {
          if (bTopBand < 0) bTopBand = blueCounts[bi].y;
          bBotBand = blueCounts[bi].y;
        }
      }
      if (bTopBand >= 0) bluePillY = (bTopBand + bBotBand) / 2;
    }

    const cols = [];
    const minBodyRun = Math.max(4, Math.round(4.0 * pxScaleY));
    const minColHits = Math.max(4, Math.round(4.0 * pxScaleY));
    for (let x = sx; x < ex; x++) {
      let gCnt = 0, rCnt = 0, wCntCol = 0, curRun = 0, curCol = 0, curTop = 0, bestRun = 0, bestCol = 0, bestTop = 0, bestBot = 0;
      let spanTop = -1, spanBot = -1;
      for (let y = sy; y < ey; y++) {
        const idx = (y * w + x) * 4;
        const R = d[idx], G = d[idx + 1], B = d[idx + 2], A = d[idx + 3];
        let c = 0;
        if (A > 80) {
          if (G > R + 18 && G > B + 8 && G > 75) {
            c = 1;
            gCnt++;
          } else if (R > G + 18 && R > B + 8 && R > 85) {
            c = 2;
            rCnt++;
          } else if (R > 160 && G > 160 && B > 160 && Math.abs(R - G) < 35 && Math.abs(G - B) < 35) {
            wCntCol++;
          }
        }
        if (c > 0) {
          if (spanTop < 0) spanTop = y;
          spanBot = y;
          if (c === curCol) {
            curRun++;
          } else {
            curCol = c;
            curRun = 1;
            curTop = y;
          }
          if (curRun > bestRun) {
            bestRun = curRun;
            bestCol = c;
            bestTop = curTop;
            bestBot = y;
          }
        } else {
          curCol = 0;
          curRun = 0;
        }
      }
      cols.push({ g: gCnt, r: rCnt, w: wCntCol, run: bestRun, col: bestCol, bTop: bestTop, bBot: bestBot, sTop: spanTop, sBot: spanBot });
    }

    const rawCandles = [];
    let inC = false, cStart = 0, prevDir = 0, cMaxRun = 0;
    const lineMaxRun = Math.max(4, Math.round(4.5 * pxScaleY));
    for (let x = 0; x < sw; x++) {
      let active = cols[x].run >= minBodyRun || (cols[x].g + cols[x].r >= minColHits && cols[x].run >= Math.max(2, Math.round(2.5 * pxScaleY)));
      if (active && inC && cMaxRun >= lineMaxRun * 2.5 && cols[x].run <= lineMaxRun) {
        const nextHasTaller = x + 1 < sw && cols[x + 1].run >= lineMaxRun * 2;
        if (nextHasTaller || cols[x].run < cMaxRun * 0.28) active = false;
      }
      const curDir = cols[x].col || (cols[x].g >= cols[x].r ? 1 : 2);
      if (active && !inC) {
        inC = true;
        cStart = x;
        prevDir = curDir;
        cMaxRun = cols[x].run;
      } else if (active && inC && curDir !== prevDir && cols[x].run >= minBodyRun && cols[x - 1].run >= minBodyRun) {
        if (x - cStart >= Math.max(2, Math.round(2 * pxScaleX))) rawCandles.push({ l: cStart, r: x - 1, dir: prevDir });
        cStart = x;
        prevDir = curDir;
        cMaxRun = cols[x].run;
      } else if (active && inC) {
        if (cols[x].run > cMaxRun) cMaxRun = cols[x].run;
      } else if (!active && inC) {
        let bridged = false;
        if (cols[x].w >= 8) {
          for (let bx = x + 1; bx <= Math.min(sw - 1, x + 2); bx++) {
            const bAct = cols[bx].run >= minBodyRun || (cols[bx].g + cols[bx].r >= minColHits);
            const bDir = cols[bx].col || (cols[bx].g >= cols[bx].r ? 1 : 2);
            if (bAct && bDir === prevDir) {
              bridged = true;
              break;
            }
          }
        }
        if (!bridged) {
          if (x - cStart >= Math.max(2, Math.round(2 * pxScaleX))) rawCandles.push({ l: cStart, r: x - 1, dir: prevDir });
          inC = false;
          cMaxRun = 0;
        }
      }
    }
    if (inC && sw - cStart >= Math.max(2, Math.round(2 * pxScaleX))) {
      rawCandles.push({ l: cStart, r: sw - 1, dir: prevDir });
    }

    let candles = [];
    const minCandlePx = Math.max(6, Math.round(5 * pxScaleY));
    for (let i = 0; i < rawCandles.length; i++) {
      const rc = rawCandles[i];
      const cw = rc.r - rc.l + 1;
      if (cw > Math.round(112 * pxScaleX)) continue;
      let gSum = 0, rSum = 0, maxRun = 0, wTop = ey, wBot = sy;
      for (let x = rc.l; x <= rc.r; x++) {
        gSum += cols[x].g;
        rSum += cols[x].r;
        if (cols[x].run > maxRun) maxRun = cols[x].run;
        if (cols[x].sTop >= 0 && cols[x].sTop < wTop) wTop = cols[x].sTop;
        if (cols[x].sBot > wBot) wBot = cols[x].sBot;
      }
      if (gSum + rSum < minCandlePx || maxRun < 2) continue;
      const bTops = [], bBots = [];
      for (let x = rc.l; x <= rc.r; x++) {
        if (cols[x].run >= Math.max(2, maxRun * 0.45)) {
          bTops.push(cols[x].bTop);
          bBots.push(cols[x].bBot);
        }
      }
      bTops.sort((a, b) => a - b);
      bBots.sort((a, b) => a - b);
      const bTop = bTops.length ? bTops[Math.floor(bTops.length / 2)] : wTop;
      const bBot = bBots.length ? bBots[Math.floor(bBots.length / 2)] : wBot;
      candles.push({
        cx: sx + (rc.l + rc.r) / 2,
        w: cw,
        isUp: gSum >= rSum,
        bTop,
        bBot,
        wTop,
        wBot,
        bodyH: Math.max(2, bBot - bTop),
        rangeH: Math.max(4, wBot - wTop)
      });
    }

    const allW = [], allS = [];
    for (let i = 0; i < candles.length; i++) {
      allW.push(candles[i].w);
      if (i > 0) {
        const st0 = candles[i].cx - candles[i - 1].cx;
        if (st0 > candles[i].w * 0.85 && st0 < candles[i].w * 3.6) allS.push(st0);
      }
    }
    allW.sort((a, b) => a - b);
    allS.sort((a, b) => a - b);
    const rawMedW = allW.length ? allW[Math.floor(allW.length / 2)] : Math.round(14 * pxScaleX);
    const rawMedStep = allS.length ? allS[Math.floor(allS.length / 2)] : Math.round(rawMedW * 1.45);

    const cleanCandles = candles.filter((cc) => !(cc.bodyH <= 3 && cc.rangeH <= 5 && cc.w > rawMedW * 1.5));
    if (cleanCandles.length) candles = cleanCandles;

    const vCandidates = [];
    const vxMin = sx, vxMax = Math.min(ex - 1, Math.floor(w * 0.84));
    const vBandH = Math.max(8, Math.floor(sh * 0.10));
    for (let x = vxMin; x <= vxMax; x++) {
      let wCnt = 0, vMinY = ey, vMaxY = sy, bandMask = 0;
      for (let y = sy; y < ey; y += 3) {
        const idx = (y * w + x) * 4;
        const R = d[idx], G = d[idx + 1], B = d[idx + 2];
        if (R > 160 && G > 160 && B > 160 && Math.abs(R - G) < 35 && Math.abs(G - B) < 35) {
          wCnt++;
          if (y < vMinY) vMinY = y;
          if (y > vMaxY) vMaxY = y;
          const bi = Math.min(7, Math.floor((y - sy) / vBandH));
          bandMask |= (1 << bi);
        }
      }
      if (wCnt >= 6 && (vMaxY - vMinY) >= sh * 0.30) {
        let bBits = 0;
        for (let b = 0; b < 8; b++) {
          if ((bandMask >> b) & 1) bBits++;
        }
        if (bBits >= 4) vCandidates.push({ x, cnt: wCnt });
      }
    }

    let chain = [];
    if (candles.length) {
      const maxGap = Math.max(rawMedStep * 2.4, rawMedW * 4.2);
      const chains = [[candles[0]]];
      for (let i = 1; i < candles.length; i++) {
        if (candles[i].cx - candles[i - 1].cx <= maxGap) chains[chains.length - 1].push(candles[i]);
        else chains.push([candles[i]]);
      }
      let bestChainIdx = 0;
      for (let i = 1; i < chains.length; i++) {
        if (chains[i].length >= chains[bestChainIdx].length) bestChainIdx = i;
      }
      chain = chains[bestChainIdx].slice();
      for (let i = bestChainIdx + 1; i < chains.length; i++) {
        const curEnd = chain[chain.length - 1].cx;
        const nxt = chains[i];
        const gap = nxt[0].cx - curEnd;
        const hasRealW = nxt.some((item) => item.w >= Math.max(2, rawMedW * 0.45) && item.w <= rawMedW * 2.0);
        const hasV = vCandidates.some((vc) => Math.abs(vc.x - nxt[nxt.length - 1].cx) <= Math.max(rawMedW, 10 * pxScaleX));
        const hasStrongVLeft = vCandidates.some((vc) => vc.cnt >= 10 && vc.x <= curEnd + Math.max(rawMedW, 10 * pxScaleX));
        const maxTrail = hasStrongVLeft ? Math.max(rawMedStep * 1.8, rawMedW * 2.6) : Math.max(rawMedStep * 2.6, rawMedW * 4.2);
        if ((gap <= maxTrail && hasRealW) || hasV) {
          for (let k = 0; k < nxt.length; k++) chain.push(nxt[k]);
        }
      }
    }

    const widths = [], steps = [];
    for (let i = Math.max(0, chain.length - 8); i < chain.length; i++) {
      widths.push(chain[i].w);
      if (i > 0) {
        const stp = chain[i].cx - chain[i - 1].cx;
        if (stp > chain[i].w * 0.85 && stp < chain[i].w * 3.6) steps.push(stp);
      }
    }
    widths.sort((a, b) => a - b);
    steps.sort((a, b) => a - b);
    const medW = widths.length ? widths[Math.floor(widths.length / 2)] : rawMedW;
    const medStep = steps.length ? steps[Math.floor(steps.length / 2)] : rawMedStep;

    let lastC = chain.length ? chain[chain.length - 1] : null;
    if (lastC) {
      const scanL = Math.max(0, Math.round(lastC.cx - sx + Math.max(lastC.w * 0.65, medW * 0.6)));
      const scanR = Math.min(sw - 1, Math.round(lastC.cx - sx + Math.max(medStep * 3.5, medW * 4.5)));
      let tIn = false, tStart = 0, tBest = null;
      for (let x = scanL; x <= scanR; x++) {
        const tAct = cols[x].run >= 2 || (cols[x].g + cols[x].r >= 2);
        if (tAct && !tIn) {
          tIn = true;
          tStart = x;
        } else if (!tAct && tIn) {
          const tw0 = x - tStart;
          if (tw0 >= Math.max(2, Math.round(medW * 0.4)) && tw0 <= Math.round(medW * 1.6)) {
            let tg = 0, tr = 0, tm = 0, tyT = ey, tyB = sy;
            for (let tx = tStart; tx < x; tx++) {
              tg += cols[tx].g;
              tr += cols[tx].r;
              if (cols[tx].run > tm) {
                tm = cols[tx].run;
                tyT = cols[tx].bTop;
                tyB = cols[tx].bBot;
              }
            }
            if (tg + tr >= 4 && tm >= 2) {
              tBest = {
                cx: sx + (tStart + x - 1) / 2,
                w: tw0,
                isUp: tg >= tr,
                bTop: tyT,
                bBot: tyB,
                wTop: tyT,
                wBot: tyB,
                bodyH: Math.max(2, tyB - tyT),
                rangeH: Math.max(2, tyB - tyT)
              };
            }
          }
          tIn = false;
        }
      }
      if (tIn) {
        const tw0 = scanR + 1 - tStart;
        if (tw0 >= Math.max(2, Math.round(medW * 0.4)) && tw0 <= Math.round(medW * 1.6)) {
          let tg = 0, tr = 0, tm = 0, tyT = ey, tyB = sy;
          for (let tx = tStart; tx <= scanR; tx++) {
            tg += cols[tx].g;
            tr += cols[tx].r;
            if (cols[tx].run > tm) {
              tm = cols[tx].run;
              tyT = cols[tx].bTop;
              tyB = cols[tx].bBot;
            }
          }
          if (tg + tr >= 4 && tm >= 2) {
            tBest = {
              cx: sx + (tStart + scanR) / 2,
              w: tw0,
              isUp: tg >= tr,
              bTop: tyT,
              bBot: tyB,
              wTop: tyT,
              wBot: tyB,
              bodyH: Math.max(2, tyB - tyT),
              rangeH: Math.max(2, tyB - tyT)
            };
          }
        }
      }
      if (tBest) {
        chain.push(tBest);
        lastC = tBest;
      }
    }

    let vLineX = -1, bestV = 0, globalV = null;
    for (let i = 0; i < vCandidates.length; i++) {
      if (!globalV || vCandidates[i].cnt > globalV.cnt) globalV = vCandidates[i];
    }
    if (lastC && vCandidates.length) {
      for (let i = 0; i < vCandidates.length; i++) {
        const vc = vCandidates[i];
        if (vc.x >= lastC.cx - Math.max(medW * 0.95, 10 * pxScaleX) && vc.cnt > bestV) {
          bestV = vc.cnt;
          vLineX = vc.x;
        }
      }
    }
    if (vLineX < 0 && globalV && (!lastC || globalV.x >= lastC.cx - medW)) {
      bestV = globalV.cnt;
      vLineX = globalV.x;
    }

    const targetC = lastC;
    let runCX, runW, openY, hasRunningBody = false;
    if (targetC) {
      if (vLineX > 0 && vLineX > targetC.cx + Math.max(targetC.w * 0.65, medW * 0.65) && (vLineX <= targetC.cx + Math.max(medStep * 4.2, medW * 5.5) || bestV >= 8)) {
        runCX = vLineX;
        runW = Math.max(Math.round(10 * pxScaleX), medW);
        openY = bluePillY > 0 ? bluePillY : (targetC.isUp ? targetC.bTop : targetC.bBot);
      } else {
        runCX = (vLineX > 0 && Math.abs(vLineX - targetC.cx) <= Math.max(medW * 0.9, 10 * pxScaleX)) ? vLineX : targetC.cx;
        runW = Math.max(targetC.w, medW);
        hasRunningBody = true;
        if (bluePillY > 0 && targetC.bodyH > Math.round(3 * pxScaleY)) {
          const dTop = Math.abs(bluePillY - targetC.bTop);
          const dBot = Math.abs(bluePillY - targetC.bBot);
          openY = dTop <= dBot ? targetC.bBot : targetC.bTop;
        } else if (bluePillY > 0) {
          openY = bluePillY;
        } else {
          openY = targetC.isUp ? targetC.bBot : targetC.bTop;
        }
      }
    } else {
      runCX = vLineX > 0 ? vLineX : Math.round(w * 0.54);
      runW = Math.max(Math.round(10 * pxScaleX), medW);
      openY = bluePillY > 0 ? bluePillY : Math.round(h * 0.46);
    }

    openY = Math.max(sy + Math.round(4 * pxScaleY), Math.min(ey - Math.round(4 * pxScaleY), openY));
    window.__aihTicks = window.__aihTicks || [];

    const closedList = (hasRunningBody && chain.length >= 6) ? chain.slice(0, -1) : chain.slice();
    const liveRefY = bluePillY > 0 ? bluePillY : openY;
    const nowTickTs = Date.now();

    if (bluePillY > 0) {
      const prevTk = window.__aihTicks.length ? window.__aihTicks[window.__aihTicks.length - 1] : null;
      if (!prevTk || Math.abs(bluePillY - prevTk.rawY) < sh * 0.25) {
        window.__aihTicks.push({ ts: nowTickTs, dy: openY - bluePillY, rawY: bluePillY });
        if (window.__aihTicks.length > 120) window.__aihTicks.shift();
      } else {
        window.__aihTicks = [{ ts: nowTickTs, dy: openY - bluePillY, rawY: bluePillY }];
      }
    }

    const tks = window.__aihTicks;
    let vel3 = 0, vel8 = 0, snapVel = 0, upT = 0, dnT = 0;
    if (tks.length >= 2) {
      const lastTk = tks[tks.length - 1];
      let minDy = lastTk.dy, maxDy = lastTk.dy;
      for (let ti = tks.length - 1; ti >= 0; ti--) {
        const dt = (lastTk.ts - tks[ti].ts) / 1000;
        if (ti > 0 && dt <= 8.0) {
          const stepD = tks[ti].dy - tks[ti - 1].dy;
          if (stepD > 0.2) upT++;
          else if (stepD < -0.2) dnT++;
        }
        if (dt <= 3.0) {
          if (tks[ti].dy < minDy) minDy = tks[ti].dy;
          if (tks[ti].dy > maxDy) maxDy = tks[ti].dy;
        }
        if (dt >= 2.2 && vel3 === 0) vel3 = (lastTk.dy - tks[ti].dy) / Math.max(1, dt);
        if (dt >= 6.5) {
          vel8 = (lastTk.dy - tks[ti].dy) / Math.max(1, dt);
          break;
        }
      }
      const dipBounce = lastTk.dy - minDy;
      const peakDrop = maxDy - lastTk.dy;
      if (dipBounce >= Math.max(4, sh * 0.035) && dipBounce > peakDrop * 1.4) {
        snapVel = Math.min(3.2, dipBounce / Math.max(2, sh * 0.02));
      } else if (peakDrop >= Math.max(4, sh * 0.035) && peakDrop > dipBounce * 1.4) {
        snapVel = -Math.min(3.2, peakDrop / Math.max(2, sh * 0.02));
      }
      if (vel8 === 0 && lastTk.ts - tks[0].ts > 800) {
        vel8 = (lastTk.dy - tks[0].dy) / Math.max(0.8, (lastTk.ts - tks[0].ts) / 1000);
        if (vel3 === 0) vel3 = vel8;
      }
    }

    const tickUpRatio = (upT + dnT >= 5) ? (upT / (upT + dnT)) : -1;
    let wsBias = 0;
    if (window.__aihWsTicks && window.__aihWsTicks.length >= 5 && (nowTickTs - window.__aihWsLastTs < 15000)) {
      const wArr = window.__aihWsTicks;
      const wLast = wArr[wArr.length - 1];
      const wPrev = wArr[Math.max(0, wArr.length - 8)];
      let wUp = 0, wDn = 0;
      for (let wi = Math.max(1, wArr.length - 10); wi < wArr.length; wi++) {
        if (wArr[wi].p > wArr[wi - 1].p) wUp++;
        else if (wArr[wi].p < wArr[wi - 1].p) wDn++;
      }
      if (wUp + wDn >= 4) {
        const wr = wUp / (wUp + wDn);
        if (wr >= 0.68 && wLast.p > wPrev.p) wsBias = 0.95;
        else if (wr <= 0.32 && wLast.p < wPrev.p) wsBias = -0.95;
      }
    }

    const mkt = detectMarketInfo();
    const isOtc = mkt.isOtc;
    let wins = 0, btTotal = 0, tWins = 0, tTot = 0, rWins = 0, rTot = 0;
    const btStart = Math.max(5, closedList.length - 14);
    for (let k = btStart; k < closedList.length; k++) {
      const subSeq = closedList.slice(Math.max(0, k - 18), k);
      const btSc = scoreSeq(subSeq, -1, 0, 0, 0, false, null, pxScaleY, 1, 1, isOtc, -1, 0);
      const actualUp = closedList[k].isUp;
      if (Math.abs(btSc.trendScore) >= 1.2) {
        tTot++;
        if ((btSc.trendScore >= 0) === actualUp) tWins++;
      }
      if (Math.abs(btSc.revScore) >= 1.2) {
        rTot++;
        if ((btSc.revScore >= 0) === actualUp) rWins++;
      }
      if (Math.abs(btSc.score) >= 1.4 && !btSc.isChop && !btSc.isSpike) {
        btTotal++;
        if (btSc.isUp === actualUp) wins++;
      }
    }

    const tAcc = tTot >= 3 ? (tWins / tTot) : 0.5;
    const rAcc = rTot >= 3 ? (rWins / rTot) : 0.5;
    const tW = tTot >= 3 ? Math.max(0.7, Math.min(1.45, 0.65 + tAcc * 0.8)) : 1;
    const rW = rTot >= 3 ? Math.max(0.7, Math.min(1.45, 0.65 + rAcc * 0.8)) : 1;

    const curEval = scoreSeq(closedList.slice(-20), liveRefY, vel3, vel8, snapVel, hasRunningBody, targetC, pxScaleY, tW, rW, isOtc, tickUpRatio, wsBias);

    if (window.__aihLastSig && closedList.length >= 2) {
      const prevS = window.__aihLastSig;
      const lastCl = closedList[closedList.length - 1];
      if (!prevS.settled && Date.now() - prevS.ts > 45000 && Math.abs(lastCl.cx - prevS.cx) <= Math.max(medW * 1.2, 12)) {
        prevS.settled = true;
        window.__aihLiveStats.t++;
        if (lastCl.isUp === prevS.isUp) {
          window.__aihLiveStats.w++;
          window.__aihLiveStats.lossStreak = 0;
          window.__aihLiveStats.cooldown = false;
        } else {
          window.__aihLiveStats.lossStreak = (window.__aihLiveStats.lossStreak || 0) + 1;
          if (window.__aihLiveStats.lossStreak >= 2) window.__aihLiveStats.cooldown = true;
        }
        syncAutoBtn();
      }
    }

    const histAcc = btTotal >= 3 ? Math.round((wins / btTotal) * 100) : curEval.conf;
    const adaptBoost = (Math.max(tAcc, rAcc) >= 0.68 && (tTot >= 3 || rTot >= 3)) ? 4 : 0;
    const wsBonus = Math.abs(wsBias) > 0.5 ? 2 : 0;
    let accPct = Math.max(38, Math.min(97, btTotal >= 3 ? Math.round(histAcc * 0.70 + curEval.conf * 0.30 + adaptBoost + wsBonus) : curEval.conf));

    const tInfo = readQuotexTimer();
    const remSec = tInfo.remSec;
    const userSec = window.__aihUserTime || 0;
    const absScore = Math.abs(curEval.score);
    let isWait = curEval.isChop || curEval.isSpike || absScore < 1.65 || accPct < 54;
    const mtfAligned = (curEval.mtfDir === 'UP' && curEval.isUp) || (curEval.mtfDir === 'DOWN' && !curEval.isUp);

    let aiRecSec = 0;
    if (!isWait) {
      if ((Math.abs(snapVel) >= 2.1 || Math.abs(vel3) >= 2.2) && absScore >= 4.1 && (curEval.tag.indexOf('SWEEP') >= 0 || curEval.tag.indexOf('SNAP') >= 0)) {
        aiRecSec = 5;
      } else if (remSec <= 10) {
        aiRecSec = Math.abs(vel3) >= 1.5 ? 5 : Math.max(5, remSec);
      } else if ((Math.abs(vel3) >= 1.4 || Math.abs(snapVel) >= 1.4 || isOtc) && absScore >= 3.2 && remSec >= 15) {
        aiRecSec = 15;
      } else if (remSec >= 46 && mtfAligned && !isOtc && absScore >= 3.0) {
        aiRecSec = 60;
      } else if (remSec >= 28 && mtfAligned && absScore >= 2.7) {
        aiRecSec = 30;
      } else {
        aiRecSec = remSec >= 20 ? 15 : Math.max(5, remSec);
      }
    }

    const aiRecLbl = aiRecSec === 60 ? '1m' : `${aiRecSec}s`;
    const userLbl = userSec === 60 ? '1m' : `${userSec}s`;

    let timeAdvice = '';
    if (isWait) {
      timeAdvice = `WAIT (${curEval.tag})`;
    } else if (userSec === 5) {
      timeAdvice = aiRecSec === 5 ? `5s OK · ${curEval.tag}` : `5s RISKY -> REC ${aiRecLbl}`;
    } else if (userSec > 0) {
      timeAdvice = userSec === aiRecSec ? `${userLbl} OPTIMAL` : `YOU ${userLbl} -> AI REC ${aiRecLbl}`;
    } else {
      timeAdvice = `AI REC ${aiRecLbl}${isOtc ? ' · OTC' : ' · REAL'}`;
    }

    const bestSec = userSec > 0 ? userSec : aiRecSec;
    let isUp, scale, uRatio, lRatio, bodyPct, sizeLbl;
    const avgBody = Math.max(Math.round(14 * pxScaleY), curEval.avgBody);

    if (lockedPred) {
      isUp = lockedPred.isUp;
      scale = lockedPred.scale;
      uRatio = lockedPred.uRatio;
      lRatio = lockedPred.lRatio;
      bodyPct = accPct;
      sizeLbl = isWait ? 'WAIT' : aiRecLbl;
    } else {
      isUp = curEval.isUp;
      scale = Math.max(0.75, Math.min(1.48, 0.84 + absScore * 0.085));
      uRatio = Math.max(0.16, Math.min(0.55, curEval.avgUW / Math.max(8, avgBody)));
      lRatio = Math.max(0.16, Math.min(0.55, curEval.avgLW / Math.max(8, avgBody)));
      bodyPct = accPct;
      sizeLbl = isWait ? 'WAIT' : aiRecLbl;
      if (!isWait) {
        window.__aihLastSig = { cx: runCX, isUp, ts: Date.now(), settled: false };
      }
    }

    let projBody = Math.max(Math.round(18 * pxScaleY), Math.min(Math.round(sh * 0.44), Math.round(avgBody * scale)));
    if (isUp && curEval.resY > 0 && curEval.resY < openY - Math.round(12 * pxScaleY)) {
      projBody = Math.min(projBody, Math.round(openY - curEval.resY));
    } else if (!isUp && curEval.supY > 0 && curEval.supY > openY + Math.round(12 * pxScaleY)) {
      projBody = Math.min(projBody, Math.round(curEval.supY - openY));
    }
    projBody = Math.max(Math.round(14 * pxScaleY), projBody);

    const uWick = Math.max(Math.round(6 * pxScaleY), Math.round(projBody * uRatio));
    const lWick = Math.max(Math.round(6 * pxScaleY), Math.round(projBody * lRatio));
    const minPlotY = sy + Math.round(4 * pxScaleY);
    const maxPlotY = ey - Math.round(4 * pxScaleY);
    const tgtCloseY = Math.max(minPlotY, Math.min(maxPlotY, isUp ? openY - projBody : openY + projBody));
    const tgtHighY = Math.max(minPlotY, Math.min(maxPlotY, isUp ? tgtCloseY - uWick : openY - uWick));
    const tgtLowY = Math.max(minPlotY, Math.min(maxPlotY, isUp ? openY + lWick : tgtCloseY + lWick));

    let aiVerdict = 'LOCAL', aiTrapReason = '';
    const aiRec = window.__aihAiLast;
    if ((window.__aihUserTime || 0) === 60 && (!window.__aihAiGate || !GEMINI_API_KEY || window.__aihApiOk === false)) {
      isWait = true;
      curEval.tag = 'NO-API';
      timeAdvice = '1m BLOCKED · NO API';
    } else if (window.__aihAiGate && (window.__aihUserTime || 0) === 60 && aiRec && Date.now() - aiRec.ts < 60000) {
      aiVerdict = aiRec.verdict || 'LOCAL';
      aiTrapReason = aiRec.trapReason || '';
      accPct = Math.max(38, Math.min(97, accPct + (aiRec.confidenceAdj || 0)));
      if (aiVerdict === 'SKIP') {
        isWait = true;
        curEval.tag = 'AI-SKIP';
        timeAdvice = `AI SKIP · ${aiTrapReason || 'TRAP'}`;
      } else if (!isWait && aiVerdict === 'CONFIRM') {
        timeAdvice = `${timeAdvice} · AI OK`;
      } else if (!isWait && aiVerdict === 'CAUTION') {
        timeAdvice = `${timeAdvice} · AI!`;
      }
    }

    return {
      rect: bestRect,
      sx: bestRect.width / w,
      sy: bestRect.height / h,
      cx: runCX,
      w: runW,
      openY,
      tgtCloseY,
      tgtHighY,
      tgtLowY,
      isUp,
      scale,
      uRatio,
      lRatio,
      bodyPct: accPct,
      sizeLbl,
      remSec,
      bestSec,
      aiRecSec,
      aiRecLbl,
      userSec,
      timeAdvice,
      isOtc,
      isWait,
      isChop: curEval.isChop,
      isSpike: curEval.isSpike,
      pair: mkt.pair,
      rsi: curEval.rsi,
      stochK: curEval.stochK,
      mtfDir: curEval.mtfDir,
      tag: curEval.tag,
      aiVerdict,
      aiTrapReason,
      candleSumm: closedList.slice(-10).map((cc) => ({
        dir: cc.isUp ? 'UP' : 'DN',
        body: Math.round(cc.bodyH),
        range: Math.round(cc.rangeH)
      })),
      wins,
      btTotal,
      modeLbl: tW > rW + 0.12 ? 'TREND' : (rW > tW + 0.12 ? 'REV' : 'MIX')
    };
  }

  function buildFallbackProjection(cvs, iframes) {
    const fbRect = findFallbackChartRect(cvs, iframes);
    const t0 = readQuotexTimer();
    const cw0 = Math.max(11, Math.min(22, Math.round(fbRect.width * 0.048)));
    const bh0 = Math.max(26, Math.round(fbRect.height * 0.18));
    const openY0 = Math.round(fbRect.height * 0.44);
    const cx0 = Math.round(fbRect.width * (fbRect.width < 520 ? 0.54 : 0.65));
    const uw0 = Math.max(8, Math.round(bh0 * 0.26));
    const lw0 = Math.max(8, Math.round(bh0 * 0.26));
    const tc0 = openY0 - bh0;
    return {
      rect: fbRect, sx: 1, sy: 1, cx: cx0, w: cw0,
      openY: openY0, tgtCloseY: tc0, tgtHighY: tc0 - uw0, tgtLowY: openY0 + lw0,
      isUp: true, scale: 0.95, uRatio: 0.26, lRatio: 0.26,
      bodyPct: 50, sizeLbl: 'WAIT', remSec: t0.remSec, bestSec: 0,
      aiRecSec: 0, aiRecLbl: 'WAIT', userSec: window.__aihUserTime || 0,
      timeAdvice: 'SCANNING...', isOtc: false, isWait: true,
      isChop: false, isSpike: false, pair: 'MARKET', rsi: 50, stochK: 50,
      mtfDir: 'FLAT', tag: 'SCAN', aiVerdict: 'LOCAL', aiTrapReason: '',
      candleSumm: [], wins: 0, btTotal: 0, modeLbl: 'SCAN'
    };
  }

  function findQuotexTradeBtn(isUp) {
    const rx = isUp ? /^(buy|call|up|higher)$/i : /^(sell|put|down|lower)$/i;
    const btns = document.querySelectorAll('button,[role="button"],div,a');
    let bestBtn = null, bestScore = -1;
    for (let i = 0; i < btns.length; i++) {
      const el = btns[i];
      if (el.closest && (el.closest(`#${ROOT_ID}`) || el.closest(`#${OVERLAY_ID}`))) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 55 || r.height < 24 || r.top < window.innerHeight * 0.45 || r.bottom > window.innerHeight) continue;
      const txt = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!txt || txt.length > 24) continue;
      const words = txt.split(' ');
      const matched = words.some((w) => rx.test(w));
      if (!matched || el.disabled) continue;
      const cs = window.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.pointerEvents === 'none') continue;
      const rgb = /(\d+),\s*(\d+),\s*(\d+)/.exec(cs.backgroundColor || '');
      let colMatch = 0;
      if (rgb) {
        const r0 = parseInt(rgb[1], 10), g0 = parseInt(rgb[2], 10);
        if (isUp && g0 > r0 + 20) colMatch = 3;
        else if (!isUp && r0 > g0 + 20) colMatch = 3;
      }
      const sc = (el.tagName === 'BUTTON' ? 4 : 1) + colMatch + (words.length === 1 ? 2 : 0);
      if (sc > bestScore) {
        bestScore = sc;
        bestBtn = el;
      }
    }
    return bestBtn;
  }

  function showTradeToast(msg, col, brd) {
    const oldT = document.getElementById('aih-trade-toast');
    if (oldT) oldT.remove();
    if (window.__aihTradeBadgeTimer) clearTimeout(window.__aihTradeBadgeTimer);
    const t = document.createElement('div');
    t.id = 'aih-trade-toast';
    t.style.cssText = `position:fixed;left:50%;bottom:132px;transform:translateX(-50%);z-index:2147483647;background:rgba(10,14,22,0.96);border:1.5px solid ${col};color:${brd};font-size:11px;font-weight:800;padding:6px 14px;border-radius:99px;box-shadow:0 6px 20px rgba(0,0,0,0.65);pointer-events:none;white-space:nowrap;letter-spacing:0.3px;`;
    t.textContent = msg;
    document.body.appendChild(t);
    window.__aihTradeBadgeTimer = setTimeout(() => {
      if (t && t.parentNode) t.remove();
    }, 2600);
  }

  function executeAutoTrade(p) {
    if (!window.__aihAutoTrade) return;
    if (window.__aihLiveStats && window.__aihLiveStats.cooldown) {
      showTradeToast('COOLDOWN · 2 LOSS PAUSE (TAP BUTTON TO RESET)', '#F59E0B', '#FBBF24');
      return;
    }
    if (p.isWait || p.bodyPct < 60) {
      showTradeToast(`WAIT · LOW ACC (${p.bodyPct}%) · NO TRADE`, '#F59E0B', '#FBBF24');
      return;
    }
    const now = Date.now();
    if (now - (window.__aihLastTradeTs || 0) < 2500) return;
    const btn = findQuotexTradeBtn(p.isUp);
    const col = p.isUp ? '#10B981' : '#EF4444';
    const brd = p.isUp ? '#34D399' : '#F87171';
    const tNote = p.userSec > 0 && p.userSec !== p.aiRecSec ? ` (${p.timeAdvice})` : ` · ${p.aiRecLbl || `${p.bestSec}s`}`;
    if (btn) {
      window.__aihLastTradeTs = now;
      const prevShadow = btn.style.boxShadow;
      btn.style.boxShadow = `0 0 0 3px ${brd}, 0 0 22px ${col}`;
      setTimeout(() => {
        if (btn) btn.style.boxShadow = prevShadow || '';
      }, 1000);
      try {
        btn.click();
      } catch (e) {}
      showTradeToast(`⚡ AUTO ${p.isUp ? 'BUY' : 'SELL'}${tNote} · ${p.bodyPct}%`, col, brd);
    } else {
      showTradeToast(`${p.isUp ? '▲ BUY' : '▼ SELL'}${tNote} · ${p.bodyPct}%`, col, brd);
    }
  }

  window.__aihActive = false;
  window.__aihScanning = false;
  window.__aihPendingTrade = false;
  window.__aihDom = null;
  window.__aihPred = null;
  window.__aihWickBounds = null;

  function clearOverlay() {
    window.__aihActive = false;
    window.__aihPred = null;
    window.__aihDom = null;
    window.__aihWickBounds = null;
    if (window.__aihWickTimer) {
      clearInterval(window.__aihWickTimer);
      window.__aihWickTimer = null;
    }
    if (window.__aihTrackTimer) {
      clearInterval(window.__aihTrackTimer);
      window.__aihTrackTimer = null;
    }
    overlay.style.opacity = '1';
    overlay.innerHTML = '';
    const bolt = document.getElementById('aih-bolt');
    const r1 = document.getElementById('aih-r1');
    const sub = document.getElementById('aih-sub');
    if (bolt) {
      bolt.style.opacity = '0.28';
      bolt.style.fill = '#10B981';
      bolt.style.transform = 'scale(1)';
    }
    if (r1) r1.style.animationDuration = '8s';
    if (sub) sub.style.display = 'none';
  }

  function updateOverlayPositions(p) {
    const dom = window.__aihDom;
    if (!dom) return;
    const leftX = p.rect.left + (p.cx - p.w / 2) * p.sx;
    const boxW = Math.max(10, p.w * p.sx);
    const centerX = leftX + boxW / 2;
    const topY = p.rect.top + Math.min(p.openY, p.tgtCloseY) * p.sy;
    const botY = p.rect.top + Math.max(p.openY, p.tgtCloseY) * p.sy;
    const boxH = Math.max(12, botY - topY);
    const highY = p.rect.top + p.tgtHighY * p.sy;
    const lowY = p.rect.top + p.tgtLowY * p.sy;
    const tgtScreenY = p.rect.top + p.tgtCloseY * p.sy;
    const openScreenY = p.rect.top + p.openY * p.sy;
    const visible = centerX >= p.rect.left + 4 && centerX <= p.rect.right - 12 && openScreenY >= p.rect.top + 4 && openScreenY <= p.rect.bottom - 4;

    overlay.style.opacity = visible ? '1' : '0';
    window.__aihWickBounds = { highY, lowY, minTop: p.rect.top + 4, maxBot: p.rect.bottom - 4 };

    dom.wick.style.left = `${Math.round(centerX)}px`;
    dom.topDot.style.left = `${Math.round(centerX - 2.5)}px`;
    dom.botDot.style.left = `${Math.round(centerX - 2.5)}px`;
    dom.gbox.style.left = `${Math.round(leftX)}px`;
    dom.gbox.style.top = `${Math.round(topY)}px`;
    dom.gbox.style.width = `${Math.round(boxW)}px`;
    dom.gbox.style.height = `${Math.round(boxH)}px`;
    dom.tline.style.left = `${Math.round(leftX - 4)}px`;
    dom.tline.style.top = `${Math.round(tgtScreenY)}px`;
    dom.tline.style.width = `${Math.round(boxW + 24)}px`;
    dom.oline.style.left = `${Math.round(leftX - 3)}px`;
    dom.oline.style.top = `${Math.round(openScreenY)}px`;
    dom.oline.style.width = `${Math.round(boxW + 6)}px`;
    if (dom.pulse) {
      dom.pulse.style.left = `${Math.round(centerX - 9)}px`;
      dom.pulse.style.top = `${Math.round(openScreenY - 9)}px`;
    }

    const brd = p.isWait ? '#FBBF24' : (p.isUp ? '#34D399' : '#F87171');
    const sub = document.getElementById('aih-sub');
    if (sub) {
      sub.style.display = 'block';
      sub.style.color = brd;
      sub.textContent = `${p.isWait ? 'WAIT ' : (p.isUp ? '▲ ' : '▼ ')}${p.bodyPct}%·${p.remSec}s`;
    }

    const ls = window.__aihLiveStats;
    const wlTxt = (ls && ls.t > 0) ? ` · W:${ls.w}/${ls.t}` : '';
    if (dom.lbl) {
      const mainEl = dom.lbl.firstChild;
      const subEl = mainEl ? mainEl.nextSibling : null;
      if (mainEl) mainEl.textContent = p.isWait ? `WAIT · ACC ${p.bodyPct}%` : `${p.isUp ? '▲ ' : '▼ '}${p.timeAdvice} · ${p.bodyPct}%`;
      if (subEl && subEl.nodeType === 1 && !subEl.getAttribute('data-bar')) {
        subEl.textContent = `${p.remSec}s LEFT · MTF:${p.mtfDir} · R:${p.rsi} K:${p.stochK} · ${p.tag}${wlTxt}`;
      }
      const lblTop = p.isUp ? Math.max(p.rect.top + 8, tgtScreenY - 34) : Math.min(p.rect.bottom - 38, tgtScreenY + 4);
      const lblLeft = Math.min(p.rect.right - 168, leftX + boxW + 6);
      dom.lbl.style.left = `${Math.round(lblLeft)}px`;
      dom.lbl.style.top = `${Math.round(lblTop)}px`;
    }
  }

  function renderProjection(p, keepExisting) {
    if (keepExisting && window.__aihDom) {
      updateOverlayPositions(p);
      return;
    }
    clearOverlay();
    window.__aihScanning = false;
    window.__aihActive = true;
    window.__aihPred = {
      isUp: p.isUp,
      scale: p.scale || 1,
      uRatio: p.uRatio || 0.28,
      lRatio: p.lRatio || 0.28,
      bodyPct: p.bodyPct,
      sizeLbl: p.sizeLbl
    };

    const col = p.isWait ? '#F59E0B' : (p.isUp ? '#10B981' : '#EF4444');
    const brd = p.isWait ? '#FBBF24' : (p.isUp ? '#34D399' : '#F87171');
    const fill = p.isWait ? 'rgba(245,158,11,0.12)' : (p.isUp ? 'rgba(16,185,129,0.14)' : 'rgba(239,68,68,0.14)');
    const glow = p.isWait ? 'rgba(245,158,11,0.38)' : (p.isUp ? 'rgba(16,185,129,0.48)' : 'rgba(239,68,68,0.48)');

    const bolt = document.getElementById('aih-bolt');
    const r1 = document.getElementById('aih-r1');
    const sub = document.getElementById('aih-sub');
    if (bolt) {
      bolt.style.opacity = '0.95';
      bolt.style.fill = col;
      bolt.style.transform = 'scale(1.14)';
    }
    if (r1) r1.style.animationDuration = '1.4s';
    if (sub) {
      sub.style.display = 'block';
      sub.style.color = brd;
      sub.textContent = `${p.isWait ? 'WAIT ' : (p.isUp ? '▲ ' : '▼ ')}${p.bodyPct}%·${p.remSec}s`;
    }

    const pulse = document.createElement('div');
    pulse.style.cssText = `position:fixed;width:18px;height:18px;border-radius:50%;border:2px solid ${brd};box-shadow:0 0 12px ${glow};animation:aihPulseRing 1.1s ease-out infinite;`;
    overlay.appendChild(pulse);

    const wick = document.createElement('div');
    wick.style.cssText = `position:fixed;width:2px;margin-left:-1px;border-left:2px dashed ${brd};box-shadow:0 0 8px ${glow};transition:top 0.09s linear,height 0.09s linear,opacity 0.09s linear;`;
    overlay.appendChild(wick);

    const topDot = document.createElement('div');
    topDot.style.cssText = `position:fixed;width:5px;height:5px;border-radius:50%;background:${brd};box-shadow:0 0 8px ${col};transition:top 0.09s linear,opacity 0.09s linear;`;
    overlay.appendChild(topDot);

    const botDot = document.createElement('div');
    botDot.style.cssText = `position:fixed;width:5px;height:5px;border-radius:50%;background:${brd};box-shadow:0 0 8px ${col};transition:top 0.09s linear,opacity 0.09s linear;`;
    overlay.appendChild(botDot);

    const gbox = document.createElement('div');
    gbox.style.cssText = `position:fixed;border:1.8px solid ${col};background:${fill};box-shadow:0 0 14px ${glow},inset 0 0 8px ${fill};border-radius:1px;transition:top 0.22s cubic-bezier(0.22,1,0.36,1),height 0.22s cubic-bezier(0.22,1,0.36,1);`;
    overlay.appendChild(gbox);

    const tline = document.createElement('div');
    tline.style.cssText = `position:fixed;height:1.5px;border-top:1.5px dashed ${brd};opacity:0.92;`;
    overlay.appendChild(tline);

    const oline = document.createElement('div');
    oline.style.cssText = 'position:fixed;height:1.5px;background:rgba(255,255,255,0.75);';
    overlay.appendChild(oline);

    let lbl = null;
    const ls = window.__aihLiveStats;
    const wlTxt = (ls && ls.t > 0) ? ` · W:${ls.w}/${ls.t}` : '';
    if (SHOW_LABEL) {
      lbl = document.createElement('div');
      lbl.style.cssText = `position:fixed;background:rgba(11,15,23,0.95);border:1px solid ${col};color:#FFFFFF;font-size:10px;font-weight:800;padding:3px 7px;border-radius:4px;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.55);overflow:hidden;line-height:1.25;`;
      lbl.innerHTML = `<div style="color:${brd}">${p.isWait ? `WAIT · ACC ${p.bodyPct}%` : `${p.isUp ? '▲ ' : '▼ '}${p.timeAdvice} · ${p.bodyPct}%`}</div><div style="font-size:8.5px;font-weight:700;color:#CBD5E1">${p.remSec}s LEFT · MTF:${p.mtfDir} · R:${p.rsi} K:${p.stochK} · ${p.tag}${wlTxt}</div>${DURATION > 0 ? `<div data-bar="1" style="position:absolute;left:0;right:0;bottom:0;height:2px;background:${col};transform-origin:left;animation:aihBar ${DURATION}ms linear forwards"></div>` : ''}`;
      overlay.appendChild(lbl);
    }

    window.__aihDom = { wick, topDot, botDot, gbox, tline, oline, lbl, pulse };
    updateOverlayPositions(p);

    if (window.__aihPendingTrade) {
      window.__aihPendingTrade = false;
      executeAutoTrade(p);
    }

    let tickStep = 0;
    const applyWickPulse = () => {
      const wb = window.__aihWickBounds;
      if (!wb) return;
      const pulseStep = tickStep - Math.floor(tickStep / 2) * 2;
      const jTop = pulseStep === 0 ? -5 : 3;
      const jBot = pulseStep === 0 ? 5 : -3;
      const curH = Math.max(wb.minTop, wb.highY + jTop);
      const curL = Math.min(wb.maxBot, wb.lowY + jBot);
      wick.style.top = `${Math.round(curH)}px`;
      wick.style.height = `${Math.max(6, Math.round(curL - curH))}px`;
      wick.style.opacity = pulseStep === 0 ? '1' : '0.38';
      topDot.style.top = `${Math.round(curH - 2.5)}px`;
      topDot.style.opacity = pulseStep === 0 ? '1' : '0.35';
      botDot.style.top = `${Math.round(curL - 2.5)}px`;
      botDot.style.opacity = pulseStep === 0 ? '1' : '0.35';
    };

    applyWickPulse();
    window.__aihWickTimer = setInterval(() => {
      tickStep++;
      applyWickPulse();
    }, 190);

    window.__aihTrackTimer = setInterval(() => {
      if (!window.__aihActive) return;
      sampleChart(true);
    }, 110);

    if (DURATION > 0) {
      window.__aihTimer = setTimeout(clearOverlay, DURATION);
    }
  }

  function sampleChart(isTrack) {
    const { cvs: canvases, iframes } = getCanvasesAndFrames();
    let bestSnap = null, bestHits = 0;
    for (let i = 0; i < canvases.length; i++) {
      const cv = canvases[i];
      const r = cv.getBoundingClientRect();
      if (r.width < 130 || r.height < 110 || r.bottom <= 0 || r.top >= window.innerHeight) continue;
      const snap = read2DSnap(cv, r);
      if (snap) {
        const h = countHits(snap);
        if (h > bestHits) {
          bestHits = h;
          bestSnap = snap;
        }
      }
      if (!snap) {
        try {
          const gl = cv.getContext('webgl2') || cv.getContext('webgl') || cv.getContext('experimental-webgl');
          if (gl) {
            const gSnap = readWebGLSnap(gl, cv, r);
            if (gSnap) {
              const gh = countHits(gSnap);
              if (gh > bestHits) {
                bestHits = gh;
                bestSnap = gSnap;
              }
            }
          }
        } catch (e) {}
      }
    }

    if (bestSnap && bestHits >= 8) {
      renderProjection(analyzeSnap(bestSnap, isTrack ? window.__aihPred : null), isTrack);
      return;
    }

    if (!isTrack && window.__aihGlCache && (Date.now() - window.__aihGlCache.ts < 900)) {
      renderProjection(analyzeSnap(window.__aihGlCache.snap, null), false);
      return;
    }

    if (!isTrack || !window.__aihOnCapture) {
      window.__aihNeedGl = true;
      window.__aihOnCapture = (liveSnap) => {
        if (window.__aihWaitTimer) {
          clearTimeout(window.__aihWaitTimer);
          window.__aihWaitTimer = null;
        }
        if (isTrack && !window.__aihActive) return;
        renderProjection(analyzeSnap(liveSnap, isTrack ? window.__aihPred : null), isTrack && !!window.__aihDom);
      };
    }

    if (!isTrack) {
      window.__aihWaitTimer = setTimeout(() => {
        window.__aihOnCapture = null;
        if (!overlay.innerHTML || window.__aihScanning) {
          renderProjection(buildFallbackProjection(canvases, iframes), false);
        }
      }, 600);
    }
  }

  function grabQuickSnap() {
    const { cvs } = getCanvasesAndFrames();
    for (let i = 0; i < cvs.length; i++) {
      const cv = cvs[i], r = cv.getBoundingClientRect();
      if (r.width < 130 || r.height < 110 || r.bottom <= 0 || r.top >= window.innerHeight) continue;
      const s = read2DSnap(cv, r);
      if (s && countHits(s) >= 8) return s;
    }
    if (window.__aihGlCache && (Date.now() - window.__aihGlCache.ts < 3500)) {
      return window.__aihGlCache.snap;
    }
    return null;
  }

  function applyAiGateData(data, isPre) {
    if (!data || !data.verdict) return false;
    window.__aihApiOk = true;
    window.__aihLastApiErr = '';
    window.__aihApiTs = Date.now();
    window.__aihAiLast = {
      verdict: data.verdict,
      suggestedSec: data.suggestedSec || 60,
      confidenceAdj: Number(data.confidenceAdj) || 0,
      trapReason: data.trapReason || '',
      ts: Date.now()
    };
    if (window.__aihPre) {
      window.__aihPre.ready = true;
      window.__aihPre.blocked = false;
    }
    syncAiBtn();
    if (isPre) {
      const subEl = document.getElementById('aih-sub');
      if (subEl) {
        subEl.style.display = 'block';
        subEl.style.color = '#67E8F9';
        subEl.textContent = data.verdict === 'SKIP' ? 'SKIP' : 'AI OK';
      }
      showTradeToast(
        `✅ GEMINI READY · ${data.verdict}${data.trapReason ? ` (${data.trapReason})` : ''} -> :00`,
        data.verdict === 'SKIP' ? '#F59E0B' : '#06B6D4',
        data.verdict === 'SKIP' ? '#FBBF24' : '#67E8F9'
      );
    }
    return true;
  }

  function requestAiGate(p, phase) {
    if (!window.__aihAiGate || !p || !GEMINI_API_KEY || (window.__aihUserTime || 0) !== 60) return;
    try {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const isPre = phase === 'PRESCAN_53' || phase === 'PRESCAN_56';
      const tm = ctrl ? setTimeout(() => ctrl.abort(), isPre ? 5400 : 3500) : null;
      const payload = {
        pair: p.pair || 'MARKET',
        marketType: p.isOtc ? 'OTC' : 'REAL',
        direction: p.isUp ? 'UP' : 'DOWN',
        accuracyPercent: p.bodyPct,
        recommendedSec: p.aiRecSec || 60,
        userTimeSec: p.userSec || 60,
        rsi: p.rsi,
        stochK: p.stochK,
        mtfDir: p.mtfDir,
        reasonTag: p.tag,
        isChop: !!p.isChop,
        isSpike: !!p.isSpike,
        remSec: p.remSec,
        phase,
        candles: p.candleSumm || []
      };

      const prompt = `Evaluate this 1-minute binary candle setup and reply ONLY with strict JSON {"verdict":"CONFIRM|CAUTION|SKIP","suggestedSec":60,"confidenceAdj":0,"trapReason":""}: ${JSON.stringify(payload)}`;

      callGeminiRaw(
        {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' }
        },
        ctrl ? ctrl.signal : undefined
      ).then((res) => {
        if (tm) clearTimeout(tm);
        if (!res.ok) {
          window.__aihApiOk = false;
          window.__aihLastApiErr = res.errCode || 'ERR';
          if (window.__aihPre) {
            window.__aihPre.blocked = true;
            window.__aihPre.ready = false;
          }
          syncAiBtn();
          if (isPre) showTradeToast(`⛔ GEMINI ${window.__aihLastApiErr}`, '#EF4444', '#F87171');
          return;
        }
        const parsed = extractGeminiJson(res.json);
        if (!applyAiGateData(parsed, isPre)) {
          window.__aihApiOk = false;
          window.__aihLastApiErr = 'PARSE';
          if (window.__aihPre) {
            window.__aihPre.blocked = true;
            window.__aihPre.ready = false;
          }
          syncAiBtn();
          if (isPre) showTradeToast('⛔ 1m BLOCKED · GEMINI PARSE ERROR', '#EF4444', '#F87171');
        }
      });
    } catch (e) {}
  }

  function showProjection(fromAuto) {
    if (window.__aihTimer) clearTimeout(window.__aihTimer);
    if (window.__aihWaitTimer) clearTimeout(window.__aihWaitTimer);
    window.__aihPred = null;
    window.__aihDom = null;
    if (fromAuto) window.__aihGlCache = null;
    sampleChart(false);
  }

  function startScanAndAnalyze(fromUserClick) {
    if (window.__aihTimer) clearTimeout(window.__aihTimer);
    if (window.__aihWaitTimer) clearTimeout(window.__aihWaitTimer);
    if (window.__aihScanTimer) clearTimeout(window.__aihScanTimer);

    if ((window.__aihUserTime || 0) === 60 && (!window.__aihAiGate || !GEMINI_API_KEY || window.__aihApiOk === false)) {
      clearOverlay();
      window.__aihPendingTrade = false;
      const errTag = window.__aihLastApiErr ? ` (${window.__aihLastApiErr})` : '';
      showTradeToast(`⛔ 1m BLOCKED · GEMINI API ERROR${errTag}`, '#EF4444', '#F87171');
      checkApiStatus(true);
      return;
    }

    clearOverlay();
    window.__aihScanning = true;
    window.__aihPendingTrade = !!fromUserClick;
    window.__aihNeedGl = true;

    if ((window.__aihUserTime || 0) === 60 && window.__aihAiGate && GEMINI_API_KEY) {
      const qSnap = grabQuickSnap();
      if (qSnap) requestAiGate(analyzeSnap(qSnap, null), 'MANUAL_CLICK');
    }

    const res = getCanvasesAndFrames();
    const sr = findFallbackChartRect(res.cvs, res.iframes);

    const bolt = document.getElementById('aih-bolt');
    const r1 = document.getElementById('aih-r1');
    const sub = document.getElementById('aih-sub');
    if (bolt) {
      bolt.style.opacity = '0.98';
      bolt.style.fill = '#22D3EE';
      bolt.style.transform = 'scale(1.18)';
    }
    if (r1) r1.style.animationDuration = '0.52s';
    if (sub) {
      sub.style.display = 'block';
      sub.style.color = '#67E8F9';
      sub.textContent = 'SCAN...';
    }

    const box = document.createElement('div');
    box.style.cssText = `position:fixed;left:${Math.round(sr.left)}px;top:${Math.round(sr.top)}px;width:${Math.round(sr.width)}px;height:${Math.round(sr.height)}px;overflow:hidden;border:1px solid rgba(34,211,238,0.28);background:radial-gradient(circle at center,rgba(34,211,238,0.06),transparent 72%);`;

    const beam = document.createElement('div');
    beam.style.cssText = 'position:absolute;top:0;bottom:0;width:3px;background:linear-gradient(to bottom,transparent,#22D3EE 25%,#10B981 75%,transparent);box-shadow:0 0 18px #22D3EE,0 0 34px rgba(16,185,129,0.55);animation:aihScanX 0.65s ease-in-out infinite alternate;';
    box.appendChild(beam);

    const hud = document.createElement('div');
    const hudSub = ((window.__aihUserTime || 0) === 60 && window.__aihAiGate && GEMINI_API_KEY)
      ? 'WS · MTF · SWEEP · STOCH · DIRECT GEMINI'
      : 'WS · MTF · SWEEP · STOCH · QUANT';
    hud.style.cssText = 'position:absolute;left:50%;top:18%;transform:translateX(-50%);background:rgba(9,14,24,0.94);border:1px solid #22D3EE;border-radius:8px;padding:7px 14px;box-shadow:0 6px 24px rgba(0,0,0,0.65);min-width:190px;text-align:center;';
    hud.innerHTML = `<div style="font-size:10.5px;font-weight:800;color:#67E8F9;letter-spacing:0.6px;">⚡ ANALYZING MARKET...</div><div style="font-size:8.5px;font-weight:700;color:#94A3B8;margin-top:2px;">${hudSub}</div><div style="margin-top:6px;height:3px;width:100%;background:rgba(148,163,184,0.2);border-radius:99px;overflow:hidden;"><div style="height:100%;width:100%;background:linear-gradient(90deg,#22D3EE,#10B981);transform-origin:left;animation:aihScanFill 0.82s linear forwards;"></div></div>`;
    box.appendChild(hud);
    overlay.appendChild(box);

    window.__aihScanTimer = setTimeout(() => {
      window.__aihScanTimer = null;
      showProjection(false);
    }, 820);
  }

  let lastAutoMin = -1;
  window.__aihTick = setInterval(() => {
    const d = new Date();
    const sec = d.getSeconds();
    const curMin = d.getHours() * 60 + d.getMinutes();
    const tInfo = readQuotexTimer();
    const rem = tInfo.remSec;
    const is1m = (window.__aihUserTime || 0) === 60;

    if (window.__aihPre.min !== curMin) {
      window.__aihPre = {
        min: curMin,
        sampling: false,
        samples: [],
        sentAi: false,
        ready: false,
        blocked: false,
        notified12: false
      };
    }

    if (AUTO_NEW && rem <= 12 && rem > 7) {
      if (is1m && (!window.__aihAiGate || !GEMINI_API_KEY || window.__aihApiOk === false)) {
        if (!window.__aihPre.notified12) {
          window.__aihPre.notified12 = true;
          window.__aihPre.blocked = true;
          showTradeToast('⛔ 1m BLOCKED · GEMINI API NOT CONNECTED', '#EF4444', '#F87171');
        }
      } else {
        window.__aihPre.sampling = true;
        if (!window.__aihPre.notified12) {
          window.__aihPre.notified12 = true;
          showTradeToast('⚡ 12s->7s ANALYZING MARKET...', '#06B6D4', '#67E8F9');
        }
        const r1 = document.getElementById('aih-r1');
        const subEl = document.getElementById('aih-sub');
        if (r1) r1.style.animationDuration = '0.55s';
        if (subEl) {
          subEl.style.display = 'block';
          subEl.style.color = '#67E8F9';
          subEl.textContent = `SCAN ${rem}s`;
        }
        const ps = grabQuickSnap();
        if (ps) {
          const pEv = analyzeSnap(ps, null);
          if (window.__aihPre.samples.length < 18) {
            window.__aihPre.samples.push({ isUp: pEv.isUp, eval: pEv });
          }
        }
      }
    }

    if (AUTO_NEW && rem <= 7 && rem >= 2 && !window.__aihPre.sentAi) {
      window.__aihPre.sentAi = true;
      window.__aihPre.sampling = false;
      const snap7 = grabQuickSnap();
      const samps = window.__aihPre.samples;
      const finalP = snap7 ? analyzeSnap(snap7, null) : (samps.length ? samps[samps.length - 1].eval : null);
      if (finalP && samps.length >= 2) {
        let upV = 0, dnV = 0;
        for (let si = 0; si < samps.length; si++) {
          if (samps[si].isUp) upV++;
          else dnV++;
        }
        if (upV !== dnV) finalP.isUp = upV > dnV;
      }
      if (is1m) {
        if (!window.__aihAiGate || !GEMINI_API_KEY || window.__aihApiOk === false) {
          window.__aihPre.blocked = true;
          showTradeToast('⛔ 1m BLOCKED · GEMINI API NOT CONNECTED', '#EF4444', '#F87171');
        } else if (finalP) {
          window.__aihAiLast = null;
          const sub7 = document.getElementById('aih-sub');
          if (sub7) {
            sub7.style.display = 'block';
            sub7.style.color = '#67E8F9';
            sub7.textContent = 'AI...';
          }
          showTradeToast('🤖 7s LEFT · SENT TO DIRECT GEMINI...', '#06B6D4', '#67E8F9');
          requestAiGate(finalP, 'PRESCAN_53');
        }
      } else if (finalP) {
        window.__aihPre.ready = true;
        const subL = document.getElementById('aih-sub');
        if (subL) {
          subL.style.display = 'block';
          subL.style.color = '#34D399';
          subL.textContent = 'LOCK';
        }
        showTradeToast(`⚡ LOCAL READY · ${finalP.isUp ? '▲ BUY' : '▼ SELL'} AT :00`, '#10B981', '#34D399');
      }
    }

    if (AUTO_NEW && sec <= 2 && curMin !== lastAutoMin) {
      lastAutoMin = curMin;
      window.__aihGlCache = null;
      if (is1m) {
        const ok1m = window.__aihAiGate && GEMINI_API_KEY && window.__aihApiOk === true && window.__aihAiLast && (Date.now() - window.__aihAiLast.ts < 18000);
        if (!ok1m) {
          clearOverlay();
          window.__aihPendingTrade = false;
          showTradeToast('⛔ 1m BLOCKED · NO GEMINI AI RESULT', '#EF4444', '#F87171');
        } else {
          if (window.__aihAutoTrade) window.__aihPendingTrade = true;
          setTimeout(() => showProjection(true), 220);
        }
      } else {
        if (window.__aihAutoTrade) window.__aihPendingTrade = true;
        setTimeout(() => showProjection(true), 220);
      }
    }

    if (DURATION === 0 && sec === 59 && window.__aihActive) {
      clearOverlay();
      window.__aihGlCache = null;
    }
  }, 350);

  let drag = false, moved = false, sx = 0, sy = 0, ol = 18, ot = 240;
  orb.onpointerdown = (e) => {
    drag = true;
    moved = false;
    sx = e.clientX;
    sy = e.clientY;
    const r = root.getBoundingClientRect();
    ol = r.left;
    ot = r.top;
    root.style.bottom = 'auto';
    root.style.top = `${ot}px`;
    try {
      orb.setPointerCapture(e.pointerId);
    } catch (err) {}
    orb.style.cursor = 'grabbing';
  };

  orb.onpointermove = (e) => {
    if (!drag) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) moved = true;
    root.style.left = `${Math.max(6, Math.min(window.innerWidth - 90, ol + dx))}px`;
    root.style.top = `${Math.max(36, Math.min(window.innerHeight - 110, ot + dy))}px`;
  };

  orb.onpointerup = (e) => {
    if (!drag) return;
    drag = false;
    orb.style.cursor = 'pointer';
    try {
      orb.releasePointerCapture(e.pointerId);
    } catch (err) {}
    if (!moved) startScanAndAnalyze(true);
  };
})();
