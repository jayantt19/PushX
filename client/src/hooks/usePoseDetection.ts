
import { useEffect, useRef, useState } from "react";
import {
  FilesetResolver,
  PoseLandmarker,
} from "@mediapipe/tasks-vision";

export function usePoseDetection(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  isWorkoutStarted: boolean
) {
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const [isModelReady, setIsModelReady] = useState(false);
  const [poseError, setPoseError] = useState("");

  useEffect(() => {
    if (!isWorkoutStarted) return;

    let cancelled = false;

    async function initializePoseLandmarker() {
      try {
        setPoseError("");
        setIsModelReady(false);

        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.1.1/wasm"
        );

        const landmarker = await PoseLandmarker.createFromOptions(
          vision,
          {
            baseOptions: {
              modelAssetPath: "/models/pose_landmarker_lite.task",
              delegate: "GPU",
            },
            runningMode: "VIDEO",
            numPoses: 1,
          }
        );

        if (cancelled) {
          landmarker.close();
          return;
        }

        landmarkerRef.current = landmarker;
        setIsModelReady(true);
      } catch (error) {
        console.error("Pose model initialization failed:", error);
        if (!cancelled) {
          setPoseError(
            "Unable to load the pose model. Check the model file and browser console."
          );
        }
      }
    }

    void initializePoseLandmarker();

    return () => {
      cancelled = true;
      landmarkerRef.current?.close();
      landmarkerRef.current = null;
      setIsModelReady(false);
    };
  }, [isWorkoutStarted]);

  return {
    landmarkerRef,
    isModelReady,
    poseError,
  };
}
