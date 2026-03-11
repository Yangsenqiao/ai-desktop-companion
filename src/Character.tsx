import { useState, useCallback, useEffect } from "react";
import "./Character.css";

type Mood = "idle" | "happy" | "thinking" | "sad";

interface Props {
  mood: Mood;
}

const SPECIAL_ANIMS = ["hammer", "fire", "lightning", "spin", "explode", "shrink"] as const;
type SpecialAnim = typeof SPECIAL_ANIMS[number];

function Character({ mood }: Props) {
  const [specialAnim, setSpecialAnim] = useState<SpecialAnim | null>(null);

  // Random special animation on click
  const handleClick = useCallback(() => {
    if (specialAnim) return; // Don't stack
    const anim = SPECIAL_ANIMS[Math.floor(Math.random() * SPECIAL_ANIMS.length)];
    setSpecialAnim(anim);
  }, [specialAnim]);

  // Clear special animation after it plays
  useEffect(() => {
    if (!specialAnim) return;
    const dur = specialAnim === "spin" ? 1500 : specialAnim === "explode" ? 2000 : specialAnim === "shrink" ? 2500 : 1200;
    const timer = setTimeout(() => setSpecialAnim(null), dur);
    return () => clearTimeout(timer);
  }, [specialAnim]);

  // Trigger random special on mood change to happy
  useEffect(() => {
    if (mood === "happy" && Math.random() > 0.5) {
      const anim = SPECIAL_ANIMS[Math.floor(Math.random() * SPECIAL_ANIMS.length)];
      setSpecialAnim(anim);
    }
  }, [mood]);

  return (
    <div
      className={`character-photo ${mood} ${specialAnim ? `special-${specialAnim}` : ""}`}
      onClick={handleClick}
    >
      <img src="/character.jpg" alt="AI Companion" draggable={false} />

      {/* Mood overlays */}
      {mood === "happy" && !specialAnim && (
        <div className="mood-overlay mood-happy">
          <span className="emoji e1">✨</span>
          <span className="emoji e2">🎉</span>
          <span className="emoji e3">⭐</span>
        </div>
      )}
      {mood === "thinking" && (
        <div className="mood-overlay mood-thinking">
          <span className="emoji e1">💭</span>
          <span className="emoji e2">🤔</span>
          <span className="emoji e3">💡</span>
        </div>
      )}
      {mood === "sad" && (
        <div className="mood-overlay mood-sad">
          <span className="emoji e1">😢</span>
        </div>
      )}

      {/* Special animations */}
      {specialAnim === "hammer" && (
        <div className="special-overlay">
          <div className="hammer-arm">
            <span className="hammer-emoji">🔨</span>
          </div>
          <div className="screen-crack">💥</div>
          <div className="shake-screen" />
        </div>
      )}
      {specialAnim === "fire" && (
        <div className="special-overlay">
          <span className="fire f1">🔥</span>
          <span className="fire f2">🔥</span>
          <span className="fire f3">🔥</span>
          <span className="fire f4">🔥</span>
          <span className="fire f5">🔥</span>
        </div>
      )}
      {specialAnim === "lightning" && (
        <div className="special-overlay">
          <span className="lightning l1">⚡</span>
          <span className="lightning l2">⚡</span>
          <span className="lightning l3">⚡</span>
          <div className="flash-overlay" />
        </div>
      )}
      {specialAnim === "spin" && (
        <div className="special-overlay">
          <span className="tornado">🌪️</span>
        </div>
      )}
      {specialAnim === "explode" && (
        <div className="special-overlay">
          <span className="boom b1">💥</span>
          <span className="boom b2">💣</span>
          <span className="boom b3">💥</span>
          <span className="boom b4">🔥</span>
          <span className="boom b5">💥</span>
          <span className="boom b6">⭐</span>
          <span className="boom b7">💫</span>
          <span className="boom b8">✨</span>
        </div>
      )}
      {specialAnim === "shrink" && (
        <div className="special-overlay">
          <span className="shrink-text">缩！</span>
        </div>
      )}
    </div>
  );
}

export default Character;
