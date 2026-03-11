import { useState, useCallback, useRef, useEffect } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import Character from "./Character";
import "./App.css";

interface ChatResponsePayload {
  id: number;
  text: string;
  done: boolean;
}

function detectMood(text: string): "happy" | "sad" | "thinking" | "idle" {
  const lower = text.toLowerCase();
  if (/😢|😭|😞|😔|💔|抱歉|对不起|sorry|unfortunately|遗憾|失败|错误|⚠️|出错|不好意思|难过|伤心/.test(lower)) return "sad";
  if (/😊|😄|🎉|🥳|✅|👍|❤️|💪|🌟|⭐|太好了|完成|成功|棒|开心|恭喜|nice|great|awesome|done|happy|congratulat|哈哈|嘻嘻|好的|没问题|搞定/.test(lower)) return "happy";
  if (/🤔|💭|嗯|让我想想|思考|分析|研究|maybe|perhaps|consider|可能|也许|不确定|或者/.test(lower)) return "thinking";
  return "happy";
}

type GameType = "none" | "dodge" | "whack" | "feed";

interface WhackHole {
  id: number;
  x: number;
  y: number;
  visible: boolean;
  hit: boolean;
}

const FOODS = [
  { emoji: "🍕", reaction: "好吃！😋", mood: "happy" as const, score: 1 },
  { emoji: "🍔", reaction: "汉堡！🤤", mood: "happy" as const, score: 1 },
  { emoji: "🍣", reaction: "寿司赞！😍", mood: "happy" as const, score: 2 },
  { emoji: "🥦", reaction: "不要西兰花 🤢", mood: "sad" as const, score: -1 },
  { emoji: "🌶️", reaction: "辣死了！🔥", mood: "sad" as const, score: 0 }, // triggers fire
  { emoji: "🍦", reaction: "冰淇淋！🥳", mood: "happy" as const, score: 2 },
  { emoji: "🍺", reaction: "干杯！🍻", mood: "happy" as const, score: 1 },
  { emoji: "🥬", reaction: "又是青菜… 😩", mood: "sad" as const, score: -1 },
  { emoji: "🧁", reaction: "甜甜的！💕", mood: "happy" as const, score: 2 },
  { emoji: "💊", reaction: "这是什么！😱", mood: "sad" as const, score: -2 },
];

function App() {
  const messagesRef = useRef<{ role: string; text: string }[]>([]);
  const [input, setInput] = useState("");
  const [showInput, setShowInput] = useState(false);
  const [showBubble, setShowBubble] = useState(false);
  const [bubbleText, setBubbleText] = useState("");
  const [mood, setMood] = useState<"idle" | "happy" | "thinking" | "sad">("idle");
  const [isStreaming, setIsStreaming] = useState(false);
  const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeStreamRef = useRef<number | null>(null);
  const bubbleTextRef = useRef<HTMLDivElement>(null);
  const typewriterRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Game state
  const [gameType, setGameType] = useState<GameType>("none");
  const [showGameMenu, setShowGameMenu] = useState(false);
  const [menuPos, setMenuPos] = useState({ x: 0, y: 0 });
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const gameTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Dodge game state
  const [charPos, setCharPos] = useState({ x: 90, y: 120 });
  const dodgeAnimRef = useRef<number | null>(null);
  const mouseRef = useRef({ x: 150, y: 200 });

  // Whack-a-mole state
  const [holes, setHoles] = useState<WhackHole[]>([]);
  const whackTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const whackSpeedRef = useRef(1200);

  // Feed game state
  const [feedItems, setFeedItems] = useState<{ emoji: string; x: number; id: number }[]>([]);
  const [feedReaction, setFeedReaction] = useState("");
  const feedIdRef = useRef(0);

  // ============ GAME MENU ============
  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    if (gameType !== "none") return;
    // Clamp menu position so it doesn't get clipped (menu is ~160px tall, ~140px wide)
    const x = Math.min(e.clientX, 160);
    const y = Math.min(e.clientY, 240);
    setMenuPos({ x, y });
    setShowGameMenu(true);
  }, [gameType]);

  const closeMenu = useCallback(() => setShowGameMenu(false), []);

  const endGame = useCallback(() => {
    if (gameTimerRef.current) clearInterval(gameTimerRef.current);
    if (dodgeAnimRef.current) cancelAnimationFrame(dodgeAnimRef.current);
    if (whackTimerRef.current) clearInterval(whackTimerRef.current);
    setGameType("none");
    setHoles([]);
    setFeedItems([]);
    setCharPos({ x: 90, y: 120 });
  }, []);

  const startTimer = useCallback((duration: number, onEnd: (finalScore: number) => void) => {
    setTimeLeft(duration);
    setScore(0);
    let t = duration;
    let s = 0;
    gameTimerRef.current = setInterval(() => {
      t--;
      setTimeLeft(t);
      if (t <= 0) {
        if (gameTimerRef.current) clearInterval(gameTimerRef.current);
        setScore(prev => { s = prev; return prev; });
        setTimeout(() => onEnd(s), 100);
      }
    }, 1000);
    // Return a way to read current score
    return () => s;
  }, []);

  // ============ DODGE GAME ============
  const startDodge = useCallback(() => {
    setShowGameMenu(false);
    setShowInput(false);
    setBubbleText("来抓我呀！🏃‍♂️");
    setShowBubble(true);
    setMood("happy");
    setGameType("dodge");
    setCharPos({ x: 90, y: 120 });

    startTimer(30, () => {
      if (dodgeAnimRef.current) cancelAnimationFrame(dodgeAnimRef.current);
      setScore(prev => {
        setBubbleText(`游戏结束！你抓了我 ${prev} 次 🎯`);
        setMood(prev >= 5 ? "sad" : "happy");
        return prev;
      });
      setShowBubble(true);
      setTimeout(endGame, 3000);
    });

    const dodgeLoop = () => {
      setCharPos(prev => {
        const mx = mouseRef.current.x;
        const my = mouseRef.current.y;
        const dx = prev.x + 60 - mx;
        const dy = prev.y + 60 - my;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 120) {
          const speed = Math.max(3, 12 - dist * 0.05);
          const angle = Math.atan2(dy, dx);
          const jitter = (Math.random() - 0.5) * 1.5;
          return {
            x: Math.max(0, Math.min(180, prev.x + Math.cos(angle + jitter) * speed)),
            y: Math.max(40, Math.min(240, prev.y + Math.sin(angle + jitter) * speed)),
          };
        }
        return {
          x: Math.max(0, Math.min(180, prev.x + (Math.random() - 0.5) * 2)),
          y: Math.max(40, Math.min(240, prev.y + (Math.random() - 0.5) * 2)),
        };
      });
      dodgeAnimRef.current = requestAnimationFrame(dodgeLoop);
    };
    dodgeAnimRef.current = requestAnimationFrame(dodgeLoop);
  }, [startTimer, endGame]);

  const handleDodgeCatch = useCallback(() => {
    if (gameType !== "dodge") return;
    setScore(prev => prev + 1);
    setCharPos({ x: Math.random() * 180, y: 40 + Math.random() * 200 });
    setBubbleText("啊！😱");
    setMood("sad");
    setTimeout(() => { setBubbleText("再来呀！🏃"); setMood("happy"); }, 500);
  }, [gameType]);

  // ============ WHACK-A-MOLE ============
  const startWhack = useCallback(() => {
    setShowGameMenu(false);
    setShowInput(false);
    setBubbleText("打地鼠！🔨");
    setShowBubble(true);
    setMood("happy");
    setGameType("whack");
    whackSpeedRef.current = 1200;

    // Auto-hide bubble after 1.5s so it doesn't block holes
    setTimeout(() => setShowBubble(false), 1500);

    const holePositions = [
      { x: 20, y: 50 }, { x: 140, y: 50 },
      { x: 20, y: 170 }, { x: 140, y: 170 },
      { x: 80, y: 110 },
    ];
    setHoles(holePositions.map((p, i) => ({ id: i, ...p, visible: false, hit: false })));

    startTimer(30, () => {
      if (whackTimerRef.current) clearInterval(whackTimerRef.current);
      setScore(prev => {
        setBubbleText(`打了 ${prev} 下！${prev >= 15 ? "好疼 😭" : prev >= 8 ? "还行 😤" : "就这？😏"}`);
        setMood(prev >= 15 ? "sad" : "happy");
        return prev;
      });
      setShowBubble(true);
      setTimeout(endGame, 3000);
    });

    const popMole = () => {
      setHoles(prev => {
        const hidden = prev.filter(h => !h.visible);
        if (hidden.length === 0) return prev;
        const pick = hidden[Math.floor(Math.random() * hidden.length)];
        return prev.map(h => h.id === pick.id ? { ...h, visible: true, hit: false } : h);
      });
      // Hide after a while
      setTimeout(() => {
        setHoles(prev => prev.map(h => ({ ...h, visible: false, hit: false })));
      }, whackSpeedRef.current * 0.7);
    };

    popMole();
    whackTimerRef.current = setInterval(() => {
      popMole();
      // Speed up over time
      if (whackSpeedRef.current > 500) whackSpeedRef.current -= 30;
    }, whackSpeedRef.current);

    // Re-set interval with new speed periodically
    const speedUp = setInterval(() => {
      if (whackTimerRef.current) clearInterval(whackTimerRef.current);
      whackTimerRef.current = setInterval(popMole, whackSpeedRef.current);
    }, 5000);
    // Store for cleanup
    const origEnd = gameTimerRef.current;
    return () => { clearInterval(speedUp); if (origEnd) clearInterval(origEnd); };
  }, [startTimer, endGame]);

  const handleWhack = useCallback((holeId: number) => {
    setHoles(prev => prev.map(h =>
      h.id === holeId && h.visible && !h.hit ? { ...h, hit: true, visible: false } : h
    ));
    setScore(prev => prev + 1);
    setMood("sad");
    setTimeout(() => setMood("happy"), 300);
  }, []);

  // ============ FEED GAME ============
  const startFeed = useCallback(() => {
    setShowGameMenu(false);
    setShowInput(false);
    setBubbleText("喂我吃东西！🍽️");
    setShowBubble(true);
    setMood("happy");
    setGameType("feed");
    setFeedItems([]);
    setFeedReaction("");

    startTimer(30, () => {
      setScore(prev => {
        setBubbleText(`吃了 ${prev} 分的食物！${prev >= 10 ? "撑死了 🤤" : prev >= 5 ? "刚刚好 😋" : "没吃饱 😤"}`);
        setMood(prev >= 5 ? "happy" : "sad");
        return prev;
      });
      setShowBubble(true);
      setTimeout(endGame, 3000);
    });

    // Spawn food items periodically
    const spawnFood = setInterval(() => {
      const food = FOODS[Math.floor(Math.random() * FOODS.length)];
      const id = feedIdRef.current++;
      setFeedItems(prev => [...prev.slice(-4), { emoji: food.emoji, x: 20 + Math.random() * 200, id }]);
    }, 1500);

    // Cleanup on unmount
    const cleanup = () => clearInterval(spawnFood);
    // Store cleanup ref
    const origTimer = gameTimerRef.current;
    return () => { cleanup(); if (origTimer) clearInterval(origTimer); };
  }, [startTimer, endGame]);

  const handleFeedDrop = useCallback((foodEmoji: string, foodId: number) => {
    const food = FOODS.find(f => f.emoji === foodEmoji);
    if (!food) return;
    setFeedItems(prev => prev.filter(f => f.id !== foodId));
    setScore(prev => prev + food.score);
    setFeedReaction(food.reaction);
    setBubbleText(food.reaction);
    setShowBubble(true);
    setMood(food.mood);

    // Special: chili triggers fire animation
    if (foodEmoji === "🌶️") {
      // We'll set mood briefly to trigger visual effect
      setTimeout(() => setMood("happy"), 1500);
    }
    setTimeout(() => setFeedReaction(""), 1000);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (gameTimerRef.current) clearInterval(gameTimerRef.current);
      if (dodgeAnimRef.current) cancelAnimationFrame(dodgeAnimRef.current);
      if (whackTimerRef.current) clearInterval(whackTimerRef.current);
    };
  }, []);

  // Listen for external notifications
  useEffect(() => {
    const unlisten = listen<{ text: string; ntype: string }>("notification", (event) => {
      const { text, ntype } = event.payload;
      setBubbleText(text);
      setShowBubble(true);
      // Different mood based on notification type
      if (ntype === "alert") {
        setMood("sad");
      } else if (ntype === "nudge") {
        setMood("thinking");
      } else {
        setMood("happy");
      }
      // Auto-fade after 10s
      if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = setTimeout(() => {
        setShowBubble(false);
        setMood("idle");
      }, 10000);
    });
    return () => { unlisten.then(fn => fn()); };
  }, []);

  // ============ CHAT ============
  const startFadeTimer = useCallback(() => {
    if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
    fadeTimerRef.current = setTimeout(() => setShowBubble(false), 8000);
  }, []);

  useEffect(() => {
    const unlisten = listen<ChatResponsePayload>("chat-response", (event) => {
      const { id, text, done } = event.payload;
      if (activeStreamRef.current !== id) return;
      if (!done) {
        setBubbleText("💭 思考中...");
        setShowBubble(true);
      } else {
        if (!text) return;
        messagesRef.current.push({ role: "assistant", text });
        const detectedMood = detectMood(text);
        if (typewriterRef.current) clearInterval(typewriterRef.current);
        let charIndex = 0;
        const chars = [...text];
        setBubbleText("");
        setShowBubble(true);
        setMood(detectedMood);
        typewriterRef.current = setInterval(() => {
          charIndex++;
          if (charIndex >= chars.length) {
            setBubbleText(text);
            if (bubbleTextRef.current) {
              bubbleTextRef.current.scrollTop = bubbleTextRef.current.scrollHeight;
            }
            if (typewriterRef.current) clearInterval(typewriterRef.current);
            typewriterRef.current = null;
            setIsStreaming(false);
            setTimeout(() => setMood("idle"), 5000);
            startFadeTimer();
          } else {
            setBubbleText(chars.slice(0, charIndex).join(""));
            // Auto-scroll bubble to bottom
            if (bubbleTextRef.current) {
              bubbleTextRef.current.scrollTop = bubbleTextRef.current.scrollHeight;
            }
          }
        }, 30);
      }
    });
    return () => { unlisten.then(fn => fn()); if (typewriterRef.current) clearInterval(typewriterRef.current); };
  }, [startFadeTimer]);

  const handleMouseDown = useCallback(async (e: React.MouseEvent) => {
    if (gameType !== "none") return;
    if (e.button !== 0) return;
    const tag = (e.target as HTMLElement).tagName.toLowerCase();
    if (tag === "input" || tag === "button" || tag === "textarea") return;
    if ((e.target as HTMLElement).closest(".chat-input-float")) return;
    if ((e.target as HTMLElement).closest(".chat-bubble")) return;
    if ((e.target as HTMLElement).closest(".game-menu")) return;
    try { await getCurrentWindow().startDragging(); } catch {}
  }, [gameType]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    mouseRef.current = { x: e.clientX, y: e.clientY };
  }, []);

  const handleCharacterDoubleClick = useCallback(() => {
    if (gameType !== "none") return;
    setShowInput(prev => !prev);
  }, [gameType]);

  const sendMessage = async () => {
    if (!input.trim() || isStreaming) return;
    const userMsg = input.trim();
    setInput("");
    messagesRef.current.push({ role: "user", text: userMsg });
    setMood("thinking");
    setIsStreaming(true);
    setBubbleText("...");
    setShowBubble(true);
    if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
    try {
      const streamId = await invoke<number>("chat", { message: userMsg });
      activeStreamRef.current = streamId;
    } catch (err: unknown) {
      const errText = `⚠️ ${err instanceof Error ? err.message : String(err)}`;
      messagesRef.current.push({ role: "assistant", text: errText });
      setBubbleText(errText);
      setIsStreaming(false);
      setMood("sad");
      setTimeout(() => setMood("idle"), 3000);
      startFadeTimer();
    }
  };

  const isGame = gameType !== "none";

  return (
    <div
      className="container"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onContextMenu={handleContextMenu}
      onClick={showGameMenu ? closeMenu : undefined}
    >
      {/* Game HUD */}
      {isGame && (
        <div className="game-hud">
          <span className="game-score">🎯 {score}</span>
          <span className="game-timer">⏱️ {timeLeft}s</span>
          <button className="game-quit" onClick={endGame}>✕</button>
        </div>
      )}

      {/* Right-click game menu */}
      {showGameMenu && (
        <div className="game-menu" style={{ left: menuPos.x, top: menuPos.y }}>
          <div className="game-menu-title">🎮 小游戏</div>
          <div className="game-menu-item" onClick={startDodge}>🏃 躲鼠标</div>
          <div className="game-menu-item" onClick={startWhack}>🔨 打地鼠</div>
          <div className="game-menu-item" onClick={startFeed}>🍽️ 喂食</div>
        </div>
      )}

      {/* Whack-a-mole holes */}
      {gameType === "whack" && holes.map(hole => (
        <div
          key={hole.id}
          className={`whack-hole ${hole.visible ? "mole-up" : ""} ${hole.hit ? "mole-hit" : ""}`}
          style={{ left: hole.x, top: hole.y }}
          onClick={() => hole.visible && !hole.hit && handleWhack(hole.id)}
        >
          <div className="hole-bg">🕳️</div>
          {hole.visible && (
            <div className="mole">
              <img src="/character.jpg" alt="mole" className="mole-img" />
            </div>
          )}
          {hole.hit && <span className="hit-star">⭐</span>}
        </div>
      ))}

      {/* Feed items */}
      {gameType === "feed" && feedItems.map(item => (
        <div
          key={item.id}
          className="feed-item"
          style={{ left: item.x, top: 40 + Math.sin(item.id) * 60 + 80 }}
          onClick={() => handleFeedDrop(item.emoji, item.id)}
        >
          {item.emoji}
        </div>
      ))}

      {/* Feed reaction */}
      {feedReaction && (
        <div className="feed-reaction">{feedReaction}</div>
      )}

      {/* Speech bubble */}
      {showBubble && bubbleText && (
        <div
          className="chat-bubble"
          style={gameType === "dodge" ? {
            position: "absolute",
            left: `${charPos.x}px`,
            top: `${charPos.y - 50}px`,
            transition: "left 0.1s, top 0.1s",
          } : undefined}
        >
          <div className="chat-bubble-text" ref={bubbleTextRef}>{bubbleText}</div>
          <div className="chat-bubble-arrow" />
        </div>
      )}

      {/* Character */}
      <div
        className={`character-wrapper ${isGame ? "game-mode" : ""}`}
        style={gameType === "dodge" ? {
          position: "absolute",
          left: `${charPos.x}px`,
          top: `${charPos.y}px`,
          transition: "left 0.08s ease-out, top 0.08s ease-out",
        } : undefined}
        onDoubleClick={handleCharacterDoubleClick}
        onClick={gameType === "dodge" ? handleDodgeCatch : undefined}
      >
        <Character mood={mood} />
      </div>

      {/* Floating input */}
      {showInput && !isGame && (
        <div className="chat-input-float">
          <input
            className="chat-input"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === "Enter" && sendMessage()}
            placeholder="说点什么..."
            autoFocus
            disabled={isStreaming}
          />
          <button className="chat-send" onClick={sendMessage} disabled={isStreaming}>
            {isStreaming ? "⏳" : "↑"}
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
