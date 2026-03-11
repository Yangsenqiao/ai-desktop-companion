import { useEffect, useRef, useCallback } from "react";
import * as PIXI from "pixi.js";
import { Live2DModel } from "pixi-live2d-display";

// Register PIXI to window for pixi-live2d-display
(window as any).PIXI = PIXI;

interface Props {
  mood: "idle" | "happy" | "thinking" | "sad";
  onReady?: () => void;
}

function Live2DCharacter({ mood, onReady }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modelRef = useRef<any>(null);
  const appRef = useRef<PIXI.Application | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;

    const app = new PIXI.Application({
      view: canvasRef.current,
      width: 300,
      height: 350,
      backgroundAlpha: 0,
      antialias: true,
    });
    appRef.current = app;

    Live2DModel.from("/live2d/Hiyori/Hiyori.model3.json").then((model) => {
      modelRef.current = model;

      // Scale and position
      const scale = 0.15;
      model.scale.set(scale);
      model.x = 150 - (model.width * scale) / 2;
      model.y = 350 - model.height * scale + 20;

      // Enable auto interaction (eye tracking)
      model.autoInteract = false;

      app.stage.addChild(model);
      onReady?.();
    });

    // Mouse tracking for eye follow
    const handleMouseMove = (e: MouseEvent) => {
      if (modelRef.current && canvasRef.current) {
        const rect = canvasRef.current.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        modelRef.current.focus(x, y);
      }
    };
    window.addEventListener("mousemove", handleMouseMove);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      app.destroy(true);
    };
  }, []);

  // React to mood changes
  useEffect(() => {
    const model = modelRef.current;
    if (!model) return;

    switch (mood) {
      case "happy":
        model.motion("TapBody");
        break;
      case "thinking":
        // Idle motion works for thinking
        model.motion("Idle");
        break;
      case "sad":
        model.motion("Idle");
        break;
      default:
        break;
    }
  }, [mood]);

  const handleClick = useCallback(() => {
    const model = modelRef.current;
    if (model) {
      model.motion("TapBody");
    }
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={300}
      height={350}
      onClick={handleClick}
      style={{
        cursor: "pointer",
        background: "transparent",
      }}
    />
  );
}

export default Live2DCharacter;
