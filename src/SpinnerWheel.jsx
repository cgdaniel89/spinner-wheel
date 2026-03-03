import { useState, useRef, useCallback, useEffect } from "react";

const COLORS = [
  "#FF6B6B", "#4ECDC4", "#FFE66D", "#6C5CE7",
  "#A8E6CF", "#FF8A5C", "#3DC1D3", "#F8B500",
  "#E056A0", "#00B894", "#FDCB6E", "#6C88C4",
];

const PHASE = { SETUP: "setup", SPINNING: "spinning", RESULT: "result" };

// localStorage 기반 저장
const storage = {
  get(key) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : null; } catch { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  },
};

export default function SpinnerWheel() {
  const [phase, setPhase] = useState(PHASE.SETUP);
  const [count, setCount] = useState(4);
  const [items, setItems] = useState(["", "", "", ""]);
  const [rotation, setRotation] = useState(0);
  const [winner, setWinner] = useState("");
  const [presets, setPresets] = useState([]);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showLoadModal, setShowLoadModal] = useState(false);
  const [presetName, setPresetName] = useState("");
  const canvasRef = useRef(null);
  const animRef = useRef(null);
  const startTimeRef = useRef(null);

  useEffect(() => {
    const saved = storage.get("spinner-presets");
    if (saved) setPresets(saved);
  }, []);

  const savePresetsToStorage = (updated) => {
    setPresets(updated);
    storage.set("spinner-presets", updated);
  };

  const handleCountChange = (newCount) => {
    const n = Math.max(4, Math.min(12, newCount));
    setCount(n);
    setItems((prev) => {
      const next = [...prev];
      while (next.length < n) next.push("");
      return next.slice(0, n);
    });
  };

  const handleItemChange = (i, val) => {
    setItems((prev) => { const next = [...prev]; next[i] = val; return next; });
  };

  const drawWheel = useCallback((rot) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const size = canvas.clientWidth;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);
    const cx = size / 2, cy = size / 2, r = size / 2 - 6;
    const arc = (2 * Math.PI) / count;
    ctx.clearRect(0, 0, size, size);

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.3)"; ctx.shadowBlur = 20; ctx.shadowOffsetY = 6;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI); ctx.fillStyle = "#fff"; ctx.fill();
    ctx.restore();

    const displayItems = items.slice(0, count).map((it, i) => it || `항목 ${i + 1}`);

    for (let i = 0; i < count; i++) {
      const sa = rot + i * arc, ea = sa + arc;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, sa, ea); ctx.closePath();
      ctx.fillStyle = COLORS[i % COLORS.length]; ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = 1.5; ctx.stroke();

      ctx.save(); ctx.translate(cx, cy); ctx.rotate(sa + arc / 2);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const fs = Math.max(10, Math.min(15, 140 / count));
      ctx.font = `700 ${fs}px 'Pretendard','Noto Sans KR',sans-serif`;
      ctx.fillStyle = "#fff"; ctx.shadowColor = "rgba(0,0,0,0.4)"; ctx.shadowBlur = 3;
      const label = displayItems[i].length > 7 ? displayItems[i].slice(0, 6) + "…" : displayItems[i];
      ctx.fillText(label, r * 0.6, 0);
      ctx.restore();
    }

    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, 20);
    grad.addColorStop(0, "#fff"); grad.addColorStop(1, "#ddd");
    ctx.beginPath(); ctx.arc(cx, cy, 18, 0, 2 * Math.PI);
    ctx.fillStyle = grad; ctx.shadowColor = "rgba(0,0,0,0.15)"; ctx.shadowBlur = 5; ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = "#bbb"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI);
    ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 3; ctx.stroke();
  }, [count, items]);

  useEffect(() => { drawWheel(rotation); }, [rotation, drawWheel]);

  const easeOutQuart = (t) => 1 - Math.pow(1 - t, 4);

  const doSpin = (startRot) => {
    const totalSpin = 2160 + Math.random() * 1800;
    const targetRad = ((startRot * 180) / Math.PI + totalSpin) * (Math.PI / 180);
    const duration = 4500 + Math.random() * 1500;
    startTimeRef.current = performance.now();

    const animate = (now) => {
      const t = Math.min((now - startTimeRef.current) / duration, 1);
      const currentRot = startRot + (targetRad - startRot) * easeOutQuart(t);
      setRotation(currentRot);
      if (t < 1) { animRef.current = requestAnimationFrame(animate); }
      else {
        const arc = (2 * Math.PI) / count;
        let norm = (-currentRot) % (2 * Math.PI);
        if (norm < 0) norm += 2 * Math.PI;
        const idx = Math.floor(norm / arc) % count;
        setWinner(items.slice(0, count)[idx]);
        setPhase(PHASE.RESULT);
      }
    };
    animRef.current = requestAnimationFrame(animate);
  };

  const spin = () => {
    if (items.slice(0, count).some((it) => !it.trim())) return;
    setPhase(PHASE.SPINNING); doSpin(rotation);
  };

  const respinOnly = () => { setWinner(""); setPhase(PHASE.SPINNING); doSpin(rotation); };
  const resetToSetup = () => { setPhase(PHASE.SETUP); setWinner(""); };

  const savePreset = () => {
    if (!presetName.trim()) return;
    const updated = [...presets, { id: Date.now(), name: presetName.trim(), items: items.slice(0, count), count }];
    savePresetsToStorage(updated);
    setPresetName(""); setShowSaveModal(false);
  };

  const loadPreset = (p) => { setCount(p.count); setItems([...p.items]); setShowLoadModal(false); };
  const deletePreset = (id) => { savePresetsToStorage(presets.filter((p) => p.id !== id)); };

  const allFilled = items.slice(0, count).every((it) => it.trim());

  const inp = {
    flex: 1, padding: "10px 12px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)",
    background: "rgba(255,255,255,0.06)", color: "#fff", fontSize: 14, outline: "none",
    transition: "border-color 0.2s", WebkitAppearance: "none",
  };

  const overlay = {
    position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", backdropFilter: "blur(8px)",
    display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 100, animation: "fadeIn 0.2s ease",
  };

  const sheet = {
    background: "linear-gradient(160deg, #1a1a2e, #302b63)", borderRadius: "24px 24px 0 0",
    padding: "28px 24px 36px", width: "100%", maxWidth: 420,
    border: "1px solid rgba(255,255,255,0.12)", borderBottom: "none",
    boxShadow: "0 -10px 40px rgba(0,0,0,0.4)", animation: "slideUp 0.3s ease",
    maxHeight: "70vh", overflowY: "auto",
  };

  return (
    <div style={{
      minHeight: "100dvh", background: "linear-gradient(145deg, #0f0c29 0%, #302b63 50%, #24243e 100%)",
      display: "flex", flexDirection: "column", alignItems: "center",
      fontFamily: "'Pretendard','Noto Sans KR',sans-serif", padding: "20px 16px", position: "relative", overflow: "hidden",
    }}>
      <div style={{ position: "absolute", top: -100, right: -100, width: 280, height: 280, borderRadius: "50%", background: "radial-gradient(circle, rgba(78,205,196,0.12) 0%, transparent 70%)", pointerEvents: "none" }} />
      <div style={{ position: "absolute", bottom: -60, left: -60, width: 200, height: 200, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,107,107,0.1) 0%, transparent 70%)", pointerEvents: "none" }} />

      <h1 style={{ color: "#fff", fontSize: 26, fontWeight: 800, margin: "0 0 4px", textShadow: "0 2px 16px rgba(78,205,196,0.3)" }}>🎰 돌림판</h1>
      <p style={{ color: "rgba(255,255,255,0.45)", fontSize: 13, margin: "0 0 16px" }}>항목을 입력하고 운명의 바퀴를 돌려보세요!</p>

      <div style={{ position: "relative", marginBottom: 20 }}>
        <div style={{
          position: "absolute", right: -4, top: "50%", transform: "translateY(-50%)", zIndex: 10,
          width: 0, height: 0, borderTop: "14px solid transparent", borderBottom: "14px solid transparent",
          borderRight: "24px solid #FFE66D", filter: "drop-shadow(-2px 0 6px rgba(255,230,109,0.5))",
        }} />
        <canvas ref={canvasRef} style={{ width: 260, height: 260, borderRadius: "50%" }} />
      </div>

      <div style={{
        background: "rgba(255,255,255,0.06)", backdropFilter: "blur(16px)", borderRadius: 20,
        border: "1px solid rgba(255,255,255,0.1)", padding: "20px 18px", width: "100%", maxWidth: 380,
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ color: "rgba(255,255,255,0.6)", fontSize: 12, fontWeight: 600, letterSpacing: 0.5 }}>항목 수</span>
            <button onClick={() => handleCountChange(count - 1)} disabled={count <= 4 || phase === PHASE.SPINNING}
              style={{ width: 32, height: 32, borderRadius: 8, border: "1px solid rgba(255,255,255,0.12)", background: count <= 4 ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.1)", color: count <= 4 ? "rgba(255,255,255,0.2)" : "#fff", fontSize: 18, fontWeight: 700, cursor: count <= 4 ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>−</button>
            <span style={{ color: "#4ECDC4", fontSize: 22, fontWeight: 800, minWidth: 28, textAlign: "center" }}>{count}</span>
            <button onClick={() => handleCountChange(count + 1)} disabled={count >= 12 || phase === PHASE.SPINNING}
              style={{ width: 32, height: 32, borderRadius: 8, border: "1px solid rgba(255,255,255,0.12)", background: count >= 12 ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.1)", color: count >= 12 ? "rgba(255,255,255,0.2)" : "#fff", fontSize: 18, fontWeight: 700, cursor: count >= 12 ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>+</button>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button onClick={() => setShowLoadModal(true)} disabled={phase === PHASE.SPINNING}
              style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid rgba(78,205,196,0.3)", background: "rgba(78,205,196,0.1)", color: "#4ECDC4", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>📂 불러오기</button>
            <button onClick={() => { setPresetName(""); setShowSaveModal(true); }} disabled={!allFilled || phase === PHASE.SPINNING}
              style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid rgba(255,230,109,0.3)", background: "rgba(255,230,109,0.1)", color: "#FFE66D", fontSize: 12, fontWeight: 700, cursor: allFilled ? "pointer" : "not-allowed", opacity: allFilled ? 1 : 0.4 }}>💾 저장</button>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 220, overflowY: "auto", marginBottom: 16, paddingRight: 4 }}>
          {items.slice(0, count).map((item, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: COLORS[i], flexShrink: 0, boxShadow: `0 0 5px ${COLORS[i]}44` }} />
              <input value={item} onChange={(e) => handleItemChange(i, e.target.value)}
                onFocus={(e) => { e.target.select(); e.target.style.borderColor = COLORS[i]; }}
                onBlur={(e) => { e.target.style.borderColor = "rgba(255,255,255,0.1)"; }}
                disabled={phase === PHASE.SPINNING} placeholder={`항목 ${i + 1}`} style={inp} />
            </div>
          ))}
        </div>

        <button onClick={spin} disabled={!allFilled || phase === PHASE.SPINNING}
          style={{
            width: "100%", padding: "14px", borderRadius: 14, border: "none",
            background: !allFilled || phase === PHASE.SPINNING ? "rgba(255,255,255,0.08)" : "linear-gradient(135deg, #FF6B6B, #6C5CE7)",
            color: !allFilled || phase === PHASE.SPINNING ? "rgba(255,255,255,0.3)" : "#fff",
            fontSize: 17, fontWeight: 800, cursor: !allFilled || phase === PHASE.SPINNING ? "not-allowed" : "pointer",
            letterSpacing: 1, boxShadow: allFilled && phase !== PHASE.SPINNING ? "0 4px 20px rgba(108,92,231,0.4)" : "none",
          }}>
          {phase === PHASE.SPINNING ? "돌리는 중..." : "🎲 돌리기!"}
        </button>
      </div>

      {phase === PHASE.RESULT && (
        <div style={overlay} onClick={(e) => e.target === e.currentTarget && resetToSetup()}>
          <div style={sheet}>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 44, marginBottom: 8 }}>🎉</div>
              <p style={{ color: "rgba(255,255,255,0.5)", fontSize: 13, margin: "0 0 4px" }}>결과는...</p>
              <h2 style={{ color: "#FFE66D", fontSize: 32, fontWeight: 900, margin: "8px 0 28px", textShadow: "0 0 24px rgba(255,230,109,0.3)", wordBreak: "break-word" }}>{winner}</h2>
              <div style={{ display: "flex", gap: 10 }}>
                <button onClick={respinOnly} style={{ flex: 1, padding: "13px 0", borderRadius: 12, border: "1px solid rgba(78,205,196,0.4)", background: "rgba(78,205,196,0.12)", color: "#4ECDC4", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>🔄 다시 돌리기</button>
                <button onClick={resetToSetup} style={{ flex: 1, padding: "13px 0", borderRadius: 12, border: "1px solid rgba(255,255,255,0.15)", background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.8)", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>✏️ 항목 수정</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showSaveModal && (
        <div style={overlay} onClick={(e) => e.target === e.currentTarget && setShowSaveModal(false)}>
          <div style={sheet}>
            <h3 style={{ color: "#fff", fontSize: 18, fontWeight: 800, margin: "0 0 6px" }}>💾 항목 저장</h3>
            <p style={{ color: "rgba(255,255,255,0.45)", fontSize: 13, margin: "0 0 18px" }}>현재 항목에 이름을 지어주세요</p>
            <input value={presetName} onChange={(e) => setPresetName(e.target.value)} placeholder="예: 점심 메뉴, 벌칙 게임..."
              autoFocus onKeyDown={(e) => e.key === "Enter" && savePreset()}
              style={{ ...inp, width: "100%", padding: "12px 14px", fontSize: 15, marginBottom: 10, flex: "unset" }} />
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 18 }}>
              {items.slice(0, count).filter(Boolean).map((it, i) => (
                <span key={i} style={{ padding: "4px 10px", borderRadius: 20, background: COLORS[i] + "33", color: COLORS[i], fontSize: 12, fontWeight: 600 }}>{it}</span>
              ))}
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={() => setShowSaveModal(false)} style={{ flex: 1, padding: "13px 0", borderRadius: 12, border: "1px solid rgba(255,255,255,0.12)", background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.6)", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>취소</button>
              <button onClick={savePreset} disabled={!presetName.trim()}
                style={{ flex: 1, padding: "13px 0", borderRadius: 12, border: "none", background: presetName.trim() ? "linear-gradient(135deg, #FFE66D, #F8B500)" : "rgba(255,255,255,0.08)", color: presetName.trim() ? "#1a1a2e" : "rgba(255,255,255,0.3)", fontSize: 15, fontWeight: 800, cursor: presetName.trim() ? "pointer" : "not-allowed" }}>저장하기</button>
            </div>
          </div>
        </div>
      )}

      {showLoadModal && (
        <div style={overlay} onClick={(e) => e.target === e.currentTarget && setShowLoadModal(false)}>
          <div style={sheet}>
            <h3 style={{ color: "#fff", fontSize: 18, fontWeight: 800, margin: "0 0 6px" }}>📂 저장된 항목</h3>
            <p style={{ color: "rgba(255,255,255,0.45)", fontSize: 13, margin: "0 0 18px" }}>불러올 항목을 선택하세요</p>
            {presets.length === 0 ? (
              <div style={{ textAlign: "center", padding: "32px 0", color: "rgba(255,255,255,0.3)", fontSize: 14 }}>저장된 항목이 없습니다</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 320, overflowY: "auto" }}>
                {presets.map((p) => (
                  <div key={p.id} style={{ background: "rgba(255,255,255,0.05)", borderRadius: 14, padding: "14px 16px", border: "1px solid rgba(255,255,255,0.08)", display: "flex", alignItems: "center", gap: 12 }}>
                    <div style={{ flex: 1, cursor: "pointer" }} onClick={() => loadPreset(p)}>
                      <div style={{ color: "#fff", fontSize: 15, fontWeight: 700, marginBottom: 4 }}>{p.name}</div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 3 }}>
                        {p.items.map((it, i) => (
                          <span key={i} style={{ padding: "2px 8px", borderRadius: 12, background: COLORS[i] + "28", color: COLORS[i], fontSize: 11, fontWeight: 600 }}>{it}</span>
                        ))}
                      </div>
                    </div>
                    <button onClick={() => deletePreset(p.id)}
                      style={{ width: 32, height: 32, borderRadius: 8, border: "1px solid rgba(255,107,107,0.25)", background: "rgba(255,107,107,0.1)", color: "#FF6B6B", fontSize: 14, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>✕</button>
                  </div>
                ))}
              </div>
            )}
            <button onClick={() => setShowLoadModal(false)}
              style={{ width: "100%", padding: "13px 0", borderRadius: 12, border: "1px solid rgba(255,255,255,0.12)", background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.6)", fontSize: 15, fontWeight: 700, cursor: "pointer", marginTop: 14 }}>닫기</button>
          </div>
        </div>
      )}

      <style>{`
        @import url('https://cdn.jsdelivr.net/gh/orioncactus/pretendard/dist/web/static/pretendard.css');
        @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(100%) } to { opacity: 1; transform: translateY(0) } }
        input::placeholder { color: rgba(255,255,255,0.25) }
        ::-webkit-scrollbar { width: 3px }
        ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.15); border-radius: 3px }
        * { box-sizing: border-box; -webkit-tap-highlight-color: transparent }
      `}</style>
    </div>
  );
}
