import {
  FilesetResolver,
  HandLandmarker,
  DrawingUtils
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";

const startButton = document.getElementById("startButton");
const statusLabel = document.getElementById("statusLabel");
const video = document.getElementById("camera");
const landmarkCanvas = document.getElementById("landmarkCanvas");
const landmarkCtx = landmarkCanvas.getContext("2d");
const particleCanvas = document.getElementById("particleCanvas");
const particleCtx = particleCanvas.getContext("2d");
const stage = particleCanvas.parentElement;

let handLandmarker;
let drawingUtils;
let animationFrameId;
let isCameraRunning = false;
let lastVideoTime = -1;
let smoothedTarget = { x: 0, y: 0 };
let currentTarget = { x: 0, y: 0, visible: false, radius: 24 };
let lastSeenAt = 0;

const particleBall = {
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  radius: 24,
  hue: 195,
  particles: []
};

function initParticles() {
  particleBall.particles = Array.from({ length: 180 }, () => ({
    angle: Math.random() * Math.PI * 2,
    distance: Math.random() * 22,
    speed: 0.008 + Math.random() * 0.04,
    size: 1 + Math.random() * 4,
    alpha: 0.18 + Math.random() * 0.6
  }));
}

function resizeCanvases() {
  const previewRect = video.parentElement.getBoundingClientRect();
  landmarkCanvas.width = previewRect.width;
  landmarkCanvas.height = previewRect.height;

  const dpr = window.devicePixelRatio || 1;
  const stageRect = stage.getBoundingClientRect();
  particleCanvas.width = stageRect.width * dpr;
  particleCanvas.height = stageRect.height * dpr;
  particleCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (!particleBall.x && !particleBall.y) {
    particleBall.x = stageRect.width / 2;
    particleBall.y = stageRect.height / 2;
    smoothedTarget.x = particleBall.x;
    smoothedTarget.y = particleBall.y;
  }
}

async function setupHandLandmarker() {
  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
  );

  handLandmarker = await HandLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath:
        "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task"
    },
    runningMode: "VIDEO",
    numHands: 1
  });

  drawingUtils = new DrawingUtils(landmarkCtx);
}

async function startCamera() {
  startButton.disabled = true;
  statusLabel.textContent = "正在初始化模型...";

  try {
    if (!handLandmarker) {
      await setupHandLandmarker();
    }

    statusLabel.textContent = "正在申请摄像头权限...";
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "user",
        width: { ideal: 1280 },
        height: { ideal: 720 }
      },
      audio: false
    });

    video.srcObject = stream;
    await video.play();
    resizeCanvases();
    isCameraRunning = true;
    statusLabel.textContent = "摄像头已启动，开始识别";
    startButton.textContent = "识别中";
    detectFrame();
  } catch (error) {
    console.error(error);
    statusLabel.textContent = "启动失败，请检查浏览器权限或网络";
    startButton.disabled = false;
  }
}

function getPalmTarget(landmarks) {
  const wrist = landmarks[0];
  const indexBase = landmarks[5];
  const pinkyBase = landmarks[17];
  const middleBase = landmarks[9];

  return {
    x: (wrist.x + indexBase.x + pinkyBase.x + middleBase.x) / 4,
    y: (wrist.y + indexBase.y + pinkyBase.y + middleBase.y) / 4
  };
}

function getHandSize(landmarks) {
  const wrist = landmarks[0];
  const indexBase = landmarks[5];
  const middleTip = landmarks[12];
  const pinkyBase = landmarks[17];

  const palmWidth = Math.hypot(indexBase.x - pinkyBase.x, indexBase.y - pinkyBase.y);
  const palmHeight = Math.hypot(wrist.x - middleTip.x, wrist.y - middleTip.y);
  const normalizedSize = (palmWidth + palmHeight) / 2;

  return Math.max(16, Math.min(56, normalizedSize * 140));
}

function drawLandmarks(landmarks) {
  landmarkCtx.clearRect(0, 0, landmarkCanvas.width, landmarkCanvas.height);

  drawingUtils.drawConnectors(
    landmarks,
    HandLandmarker.HAND_CONNECTIONS,
    { color: "#8ef2ff", lineWidth: 3 }
  );
  drawingUtils.drawLandmarks(landmarks, {
    color: "#ffffff",
    fillColor: "#35c7ff",
    radius: 4
  });
}

function detectFrame() {
  if (!isCameraRunning) {
    return;
  }

  if (video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    const results = handLandmarker.detectForVideo(video, performance.now());

    if (results.landmarks.length > 0) {
      const landmarks = results.landmarks[0];
      drawLandmarks(landmarks);
      const palm = getPalmTarget(landmarks);
      currentTarget.x = 1 - palm.x;
      currentTarget.y = palm.y;
      currentTarget.radius = getHandSize(landmarks);
      currentTarget.visible = true;
      lastSeenAt = performance.now();
    } else {
      landmarkCtx.clearRect(0, 0, landmarkCanvas.width, landmarkCanvas.height);
      currentTarget.visible = false;
    }
  }

  animationFrameId = window.requestAnimationFrame(detectFrame);
}

function animateParticles() {
  const width = particleCanvas.clientWidth;
  const height = particleCanvas.clientHeight;
  particleCtx.clearRect(0, 0, width, height);

  if (currentTarget.visible || performance.now() - lastSeenAt < 140) {
    const targetX = currentTarget.x * width;
    const targetY = currentTarget.y * height;
    smoothedTarget.x += (targetX - smoothedTarget.x) * 0.18;
    smoothedTarget.y += (targetY - smoothedTarget.y) * 0.18;
    particleBall.radius += (currentTarget.radius - particleBall.radius) * 0.16;
  } else {
    smoothedTarget.x += (width / 2 - smoothedTarget.x) * 0.02;
    smoothedTarget.y += (height / 2 - smoothedTarget.y) * 0.02;
    particleBall.radius += (24 - particleBall.radius) * 0.04;
  }

  particleBall.vx += (smoothedTarget.x - particleBall.x) * 0.06;
  particleBall.vy += (smoothedTarget.y - particleBall.y) * 0.06;
  particleBall.vx *= 0.82;
  particleBall.vy *= 0.82;
  particleBall.x += particleBall.vx;
  particleBall.y += particleBall.vy;

  const radial = particleCtx.createRadialGradient(
    particleBall.x,
    particleBall.y,
    0,
    particleBall.x,
    particleBall.y,
    particleBall.radius * 3.8
  );
  radial.addColorStop(0, "rgba(255,255,255,0.95)");
  radial.addColorStop(0.25, "rgba(142,242,255,0.92)");
  radial.addColorStop(1, "rgba(53,199,255,0)");

  particleCtx.fillStyle = radial;
  particleCtx.beginPath();
  particleCtx.arc(particleBall.x, particleBall.y, particleBall.radius * 3.8, 0, Math.PI * 2);
  particleCtx.fill();

  for (const particle of particleBall.particles) {
    particle.angle += particle.speed;
    const orbitRadius = particleBall.radius + particle.distance;
    const px = particleBall.x + Math.cos(particle.angle) * orbitRadius;
    const py = particleBall.y + Math.sin(particle.angle) * orbitRadius;

    particleCtx.fillStyle = `hsla(${particleBall.hue}, 100%, 72%, ${particle.alpha})`;
    particleCtx.beginPath();
    particleCtx.arc(px, py, particle.size, 0, Math.PI * 2);
    particleCtx.fill();
  }

  particleCtx.fillStyle = "rgba(255,255,255,0.95)";
  particleCtx.beginPath();
  particleCtx.arc(particleBall.x, particleBall.y, particleBall.radius, 0, Math.PI * 2);
  particleCtx.fill();

  window.requestAnimationFrame(animateParticles);
}

startButton.addEventListener("click", startCamera);
window.addEventListener("resize", resizeCanvases);

initParticles();
resizeCanvases();
animateParticles();
