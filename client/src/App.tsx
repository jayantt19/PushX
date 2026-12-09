
import { useEffect, useRef, useState } from "react";
import { usePoseDetection } from "./hooks/usePoseDetection";

type Point2D = {
  x: number;
  y: number;
};

function calculateBodyAngle(
  shoulder: Point2D,
  hip: Point2D,
  ankle: Point2D
): number {
  return calculateAngle(shoulder, hip, ankle);
} 

function calculateAngle(
  shoulder: Point2D,
  elbow: Point2D,
  wrist: Point2D
): number {
  const radians =
    Math.atan2(wrist.y - elbow.y, wrist.x - elbow.x) -
    Math.atan2(shoulder.y - elbow.y, shoulder.x - elbow.x);

  const angle = Math.abs((radians * 180) / Math.PI);

  return angle > 180 ? 360 - angle : angle;
}


function playTone(frequency: number, duration: number) {
  const audioContext = new AudioContext();
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();

  oscillator.type = "sine";
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.15, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(
    0.001,
    audioContext.currentTime + duration
  );

  oscillator.connect(gain);
  gain.connect(audioContext.destination);

  oscillator.start();
  oscillator.stop(audioContext.currentTime + duration);

  oscillator.onended = () => {
    void audioContext.close();
  };
}

function playCorrectRepSound() {
  playTone(880, 0.15);
}

function playWrongFormSound() {
  playTone(330, 0.15);

  window.setTimeout(() => {
    playTone(330, 0.15);
  }, 220);
}


function App() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [repCount, setRepCount] = useState(0);

const [pushUpPhase, setPushUpPhase] = useState<
  "up" | "down"
>("up");

const [formMessage, setFormMessage] = useState(
  "Get into the starting position"
);
  const [elbowAngle, setElbowAngle] = useState<number | null>(null);

  const [isWorkoutStarted, setIsWorkoutStarted] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [isBodyDetected, setIsBodyDetected] = useState(false);
  const [isReadyPosition, setIsReadyPosition] = useState(false);
  const isReadyPositionRef = useRef(false);

const positionHoldStartRef = useRef<number | null>(null);
const badFormRef = useRef(false);
const lastWarningTimeRef = useRef(0);
const repStartedWithGoodFormRef = useRef(false);
  
const POSE_CONNECTIONS: [number, number][] = [
  [11, 12], // Shoulders
  [11, 13], [13, 15], // Left arm
  [12, 14], [14, 16], // Right arm
  [11, 23], [12, 24], // Torso sides
  [23, 24], // Hips
  [23, 25], [25, 27], // Left leg
  [24, 26], [26, 28], // Right leg
  [15, 17], [15, 19], [15, 21], // Left hand
  [16, 18], [16, 20], [16, 22], // Right hand
  [27, 29], [29, 31], // Left foot
  [28, 30], [30, 32], // Right foot
];

  const { landmarkerRef, isModelReady, poseError } =
  usePoseDetection(videoRef, isWorkoutStarted);
useEffect(() => {
  if (!isWorkoutStarted || !isModelReady) return;

  let animationId: number;
 function drawPose(landmarks: { x: number; y: number; visibility?: number }[]) {
  const canvas = canvasRef.current;
  const video = videoRef.current;

  if (!canvas || !video) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Draw lines connecting the detected joints.
  const connections = POSE_CONNECTIONS;

  ctx.lineWidth = 3;
  ctx.strokeStyle = "#38bdf8";

  for (const [start, end] of connections) {
    const a = landmarks[start];
    const b = landmarks[end];

    if (!a || !b) continue;
    if ((a.visibility ?? 1) < 0.5 || (b.visibility ?? 1) < 0.5) continue;

    ctx.beginPath();
    ctx.moveTo(a.x * canvas.width, a.y * canvas.height);
    ctx.lineTo(b.x * canvas.width, b.y * canvas.height);
    ctx.stroke();
  }

  // Draw a circle at each visible joint.
  ctx.fillStyle = "#ffffff";

  for (const point of landmarks) {
    if ((point.visibility ?? 1) < 0.5) continue;

    ctx.beginPath();
    ctx.arc(
      point.x * canvas.width,
      point.y * canvas.height,
      5,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
}

function detectPose() {
  const video = videoRef.current;
  const landmarker = landmarkerRef.current;

  if (video && landmarker && video.readyState >= 2) {
    const result = landmarker.detectForVideo(
      video,
      performance.now()
    );

   
const landmarks = result.landmarks[0];

setIsBodyDetected(!!landmarks);

if (landmarks) {
  drawPose(landmarks);

  const shoulder = landmarks[11];
  const elbow = landmarks[13];
  const wrist = landmarks[15];
  const hip = landmarks[23];
const ankle = landmarks[27];

const landmarksVisible = [
  shoulder,
  elbow,
  wrist,
  hip,
  ankle,
].every((point) => (point.visibility ?? 0) > 0.5);

if (landmarksVisible) {
  const bodyAngle = calculateBodyAngle(
    shoulder,
    hip,
    ankle
  );

  const elbowAngle = calculateAngle(
    shoulder,
    elbow,
    wrist
  );

  const validStartingPosition =
    bodyAngle > 155 && elbowAngle > 150;

  if (validStartingPosition) {
    if (positionHoldStartRef.current === null) {
      positionHoldStartRef.current = performance.now();
    }

    const heldFor =
      performance.now() - positionHoldStartRef.current;

    if (heldFor >= 1000) {
     isReadyPositionRef.current = true;
setIsReadyPosition(true);
      setFormMessage("READY — Start your push-ups!");
    } else {
   isReadyPositionRef.current = false;
setIsReadyPosition(false);
      setFormMessage("Hold your starting position...");
    }
  } else {
    positionHoldStartRef.current = null;
    setIsReadyPosition(false);
    setFormMessage("Get into a straight-body push-up position");
  }
} else {
  positionHoldStartRef.current = null;
  setIsReadyPosition(false);
  setFormMessage("Keep your shoulder, elbow, wrist, hip and ankle visible");
}

  if (
    (shoulder.visibility ?? 0) > 0.5 &&
    (elbow.visibility ?? 0) > 0.5 &&
    (wrist.visibility ?? 0) > 0.5
  ) {
    const angle = calculateAngle(
      shoulder,
      elbow,
      wrist
    );

    setElbowAngle(Math.round(angle));
    
if (!isReadyPositionRef.current) {
  setPushUpPhase("up");
} else if (angle < 90 && pushUpPhase === "up") {
  setPushUpPhase("down");
  repStartedWithGoodFormRef.current = true;
  setFormMessage("Good! Now push back up.");
} else if (angle > 160 && pushUpPhase === "down") {
  setPushUpPhase("up");

  if (repStartedWithGoodFormRef.current && !badFormRef.current) {
    setRepCount((previousCount) => previousCount + 1);
    playCorrectRepSound();
    setFormMessage("Correct rep completed!");
  } else {
    playWrongFormSound();
    setFormMessage("Incorrect form — rep not counted.");
  }

  repStartedWithGoodFormRef.current = false;
}

  } else {
    setElbowAngle(null);
  }
} else {
  setElbowAngle(null);
}

  }

  animationId = requestAnimationFrame(detectPose);
}

  animationId = requestAnimationFrame(detectPose);

  return () => {
    cancelAnimationFrame(animationId);
  };
}, [isWorkoutStarted, isModelReady, landmarkerRef,pushUpPhase]);

  
async function startWorkout() {
  try {
    setCameraError("");

    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "user",
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    });

    streamRef.current = stream;
    setIsWorkoutStarted(true);

    // Wait for the video element to appear in the screen.
    requestAnimationFrame(() => {
      if (videoRef.current) {
        videoRef.current.srcObject = stream;

        videoRef.current.play().catch((error) => {
          console.error("Video playback failed:", error);
          setCameraError("Video playback failed. Please try again.");
        });
      }
    });
  } catch (error) {
    console.error("Camera error:", error);
    setCameraError(
      "Camera access failed. Check browser permission and close other apps using your camera."
    );
  }
}




  function stopWorkout() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsWorkoutStarted(false);
  }
  function resetCount() {
  setRepCount(0);
  setPushUpPhase("up");
  setFormMessage("Get into the starting position");
}

  

return (
  <main className="app">
    <header className="header">
      <div className="logo">
        PUSH <span>X</span>
      </div>
      <div className="status">AI PUSH-UP COACH</div>
    </header>

    {!isWorkoutStarted ? (
      <section className="hero">
        <h1>
          Train Harder.
          <br />
          <span>Push Further.</span>
        </h1>

        <p>
          AI-powered push-up tracking that analyzes your form
          and counts only correct repetitions.
        </p>

        <div className="workout-card">
          <h2 className="card-heading">Ready to train?</h2>
          <p className="card-description">
            Get ready for your workout and let Push X analyze your form.
          </p>

          <div className="workout-actions">
            <button className="start-button" onClick={startWorkout}>
              Start Workout
            </button>
          </div>

          {cameraError && (
            <p className="error-message">{cameraError}</p>
          )}
        </div>
      </section>
    ) : (
      <section className="camera-screen">
        <h1 className="camera-title">Workout Session</h1>
        <p className="camera-subtitle">
          Position yourself sideways so your full body is visible.
        </p>

          <div className="camera-frame">
  <video ref={videoRef} autoPlay playsInline muted />
  <canvas ref={canvasRef} className="pose-canvas" />
        <div className="camera-label">
  {!isModelReady
    ? poseError || "Loading AI model..."
    : isBodyDetected
      ? "BODY DETECTED"
      : "MOVE INTO CAMERA VIEW"}
</div>
        </div>
        
<div className="angle-display">
  Elbow Angle: {elbowAngle !== null ? `${elbowAngle}°` : "--"}
</div>

<div className="rep-counter">
  <p>COMPLETED REPS</p>
  <h2>{repCount}</h2>
  <p>{formMessage}</p>
</div>

<button className="reset-button" onClick={resetCount}>
  Reset Count
</button>


        {cameraError && (
          <p className="error-message">{cameraError}</p>
        )}

        <div className="workout-actions">
          <button className="stop-button" onClick={stopWorkout}>
            End Workout
          </button>
        </div>
      </section>
    )}

    <footer className="footer">
      BUILT FOR BETTER FORM. DESIGNED FOR PROGRESS.
    </footer>
  </main>
);


}

export default App;
