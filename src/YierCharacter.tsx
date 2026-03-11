import { useState, useCallback, useEffect } from "react";
import "./YierCharacter.css";

interface Props {
  mood: "idle" | "happy" | "thinking" | "sad";
  onClick?: () => void;
}

function YierCharacter({ mood, onClick }: Props) {
  const [blinking, setBlinking] = useState(false);
  const [bouncing, setBouncing] = useState(false);

  // Auto blink
  useEffect(() => {
    const blink = () => {
      setBlinking(true);
      setTimeout(() => setBlinking(false), 150);
    };
    const id = setInterval(blink, 3000 + Math.random() * 2000);
    return () => clearInterval(id);
  }, []);

  // Bounce on click
  const handleClick = useCallback(() => {
    setBouncing(true);
    setTimeout(() => setBouncing(false), 600);
    onClick?.();
  }, [onClick]);

  return (
    <div
      className={`yier-container ${mood} ${bouncing ? "bounce" : ""}`}
      onClick={handleClick}
    >
      <svg viewBox="0 0 200 240" width="180" height="220" className="yier-svg">
        {/* Shadow */}
        <ellipse cx="100" cy="232" rx="45" ry="6" fill="rgba(0,0,0,0.1)" className="yier-shadow" />

        {/* Feet */}
        <ellipse cx="78" cy="218" rx="16" ry="10" fill="#1a1a1a" />
        <ellipse cx="122" cy="218" rx="16" ry="10" fill="#1a1a1a" />

        {/* Body */}
        <ellipse cx="100" cy="160" rx="52" ry="60" fill="white" stroke="#e0e0e0" strokeWidth="0.5" />

        {/* Arms */}
        <ellipse cx="50" cy="155" rx="14" ry="10" fill="white" stroke="#e0e0e0" strokeWidth="0.5"
          transform="rotate(-20, 50, 155)" className="yier-arm-left" />
        <ellipse cx="150" cy="155" rx="14" ry="10" fill="white" stroke="#e0e0e0" strokeWidth="0.5"
          transform="rotate(20, 150, 155)" className="yier-arm-right" />

        {/* Head */}
        <circle cx="100" cy="95" r="55" fill="white" stroke="#e0e0e0" strokeWidth="0.5" />

        {/* Ears */}
        <circle cx="62" cy="52" r="18" fill="#1a1a1a" />
        <circle cx="138" cy="52" r="18" fill="#1a1a1a" />

        {/* Eyes */}
        {blinking ? (
          <>
            <line x1="78" y1="92" x2="92" y2="92" stroke="#1a1a1a" strokeWidth="3" strokeLinecap="round" />
            <line x1="108" y1="92" x2="122" y2="92" stroke="#1a1a1a" strokeWidth="3" strokeLinecap="round" />
          </>
        ) : mood === "happy" ? (
          <>
            {/* Happy eyes - upward arcs */}
            <path d="M78 95 Q85 85 92 95" stroke="#1a1a1a" strokeWidth="3" fill="none" strokeLinecap="round" />
            <path d="M108 95 Q115 85 122 95" stroke="#1a1a1a" strokeWidth="3" fill="none" strokeLinecap="round" />
          </>
        ) : mood === "sad" ? (
          <>
            <circle cx="85" cy="92" r="5" fill="#1a1a1a" />
            <circle cx="115" cy="92" r="5" fill="#1a1a1a" />
            {/* Tear */}
            <ellipse cx="123" cy="102" rx="3" ry="4" fill="#87CEEB" className="yier-tear" />
          </>
        ) : (
          <>
            <circle cx="85" cy="92" r="5.5" fill="#1a1a1a" />
            <circle cx="115" cy="92" r="5.5" fill="#1a1a1a" />
            {/* Eye shine */}
            <circle cx="83" cy="90" r="1.5" fill="white" />
            <circle cx="113" cy="90" r="1.5" fill="white" />
          </>
        )}

        {/* Blush */}
        <ellipse cx="70" cy="102" rx="10" ry="6" fill="#FFB6C1" opacity="0.5" />
        <ellipse cx="130" cy="102" rx="10" ry="6" fill="#FFB6C1" opacity="0.5" />

        {/* Mouth */}
        {mood === "happy" ? (
          <path d="M92 108 Q100 118 108 108" stroke="#1a1a1a" strokeWidth="2" fill="none" strokeLinecap="round" />
        ) : mood === "sad" ? (
          <path d="M92 112 Q100 106 108 112" stroke="#1a1a1a" strokeWidth="2" fill="none" strokeLinecap="round" />
        ) : mood === "thinking" ? (
          <ellipse cx="103" cy="110" rx="4" ry="3.5" fill="#1a1a1a" />
        ) : (
          <path d="M95 108 Q100 113 105 108" stroke="#1a1a1a" strokeWidth="2" fill="none" strokeLinecap="round" />
        )}

        {/* Bow tie */}
        <polygon points="90,132 100,138 100,130" fill="#1a1a1a" />
        <polygon points="110,132 100,138 100,130" fill="#1a1a1a" />
        <circle cx="100" cy="134" r="3" fill="#1a1a1a" />

        {/* Thinking bubble */}
        {mood === "thinking" && (
          <g className="yier-thinking">
            <circle cx="148" cy="65" r="4" fill="white" stroke="#ccc" strokeWidth="1" />
            <circle cx="158" cy="52" r="6" fill="white" stroke="#ccc" strokeWidth="1" />
            <ellipse cx="175" cy="35" rx="16" ry="12" fill="white" stroke="#ccc" strokeWidth="1" />
            <text x="175" y="39" textAnchor="middle" fontSize="12" fill="#666">💭</text>
          </g>
        )}

        {/* Happy sparkles */}
        {mood === "happy" && (
          <g className="yier-sparkles">
            <text x="40" y="70" fontSize="14" className="sparkle-1">✨</text>
            <text x="155" y="65" fontSize="12" className="sparkle-2">⭐</text>
            <text x="35" y="110" fontSize="10" className="sparkle-3">✨</text>
          </g>
        )}
      </svg>
    </div>
  );
}

export default YierCharacter;
