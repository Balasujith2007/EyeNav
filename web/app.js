// ============================================================
// EyeNav — Browser-based Head & Eye Tracking Engine
// ============================================================

import { FaceLandmarker, FilesetResolver, DrawingUtils } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/vision_bundle.mjs";
import { initVirtualKeyboard, setKeyboardTrackingState } from "./virtual_keyboard.js";

// ---- DOM References ----
const webcamEl            = document.getElementById("webcam");
const canvasEl            = document.getElementById("overlay");
const placeholder         = document.getElementById("video-placeholder");
const btnStart            = document.getElementById("btn-start");
const btnStop             = document.getElementById("btn-stop");
const btnCalibrate        = document.getElementById("btn-calibrate");
const navCalibStatus      = document.getElementById("nav-calib-status");
const trackingStatusBadge = document.getElementById("tracking-status-badge");
const trackingPausedBadge = document.getElementById("tracking-paused-badge");
const calibOverlay        = document.getElementById("calib-overlay");
const calibCountdown      = document.getElementById("calib-countdown");

const coordX              = document.getElementById("coord-x");
const coordY              = document.getElementById("coord-y");
const statFps             = document.getElementById("stat-fps");
const statFace            = document.getElementById("stat-face");

const sensitivityIn       = document.getElementById("sensitivity");
const smoothingIn         = document.getElementById("smoothing");
const deadzoneIn          = document.getElementById("deadzone");
const valSensitivity      = document.getElementById("val-sensitivity");
const valSmoothing        = document.getElementById("val-smoothing");
const valDeadzone         = document.getElementById("val-deadzone");

const virtualCursor       = document.getElementById("virtual-cursor");
const toastEl             = document.getElementById("toast");
const dirCells            = document.querySelectorAll(".dir-cell[data-dir]");
const navCameraStatus     = document.getElementById("nav-camera-status");
const navFps              = document.getElementById("nav-fps");

// Eye status DOM references
const eyeLeftVal          = document.getElementById("eye-left");
const eyeRightVal         = document.getElementById("eye-right");
const eyeBlinkCount       = document.getElementById("eye-blink-count");
const eyeLastAction       = document.getElementById("eye-last-action");

// Mobile Controller DOM references
const mobileServerStatus  = document.getElementById("mobile-server-status");
const mobileIp            = document.getElementById("mobile-ip");
const mobileClients       = document.getElementById("mobile-clients");
const mobileLastCmd       = document.getElementById("mobile-last-cmd");
const mobilePacketsSent   = document.getElementById("mobile-packets-sent");
const mobilePacketsRecv   = document.getElementById("mobile-packets-recv");
const mobileLatency       = document.getElementById("mobile-latency");
const mobileHeartbeat     = document.getElementById("mobile-heartbeat");
const mobileLogsContainer = document.getElementById("mobile-logs");

const webcamImg           = document.getElementById("webcam-stream");

let socket = null;
let lastPingTime = 0;

function initDashboardSocket() {
  if (typeof io !== 'undefined') {
    try {
      socket = io(window.location.origin, {
        path: "/socket.io",
        transports: ["polling", "websocket"]
      });
      socket.on("connect", () => {
        console.log("Socket.IO Connected to Server, ID:", socket.id);
        if (mobileServerStatus) {
          mobileServerStatus.textContent = "Running";
          mobileServerStatus.className = "stat-val-green";
        }
        startDashboardHeartbeat();
      });
      socket.on("disconnect", () => {
        console.log("Socket.IO Disconnected");
        if (mobileServerStatus) {
          mobileServerStatus.textContent = "Stopped";
          mobileServerStatus.className = "stat-value face-no";
        }
      });
      socket.on("status", (data) => {
        if (mobileIp && data.ip) mobileIp.textContent = data.ip;
        if (mobileClients && data.connected_clients !== undefined) mobileClients.textContent = data.connected_clients;
        if (mobileLastCmd && data.last_command) mobileLastCmd.textContent = data.last_command;
        if (mobilePacketsSent && data.packets_sent !== undefined) mobilePacketsSent.textContent = data.packets_sent;
        if (mobilePacketsRecv && data.packets_received !== undefined) mobilePacketsRecv.textContent = data.packets_received;
        
        if (mobileLogsContainer && data.logs) {
          let logHtml = data.logs.map(log => 
            `<div class="log-line"><span class="log-time">[${log.timestamp}]</span> <span class="log-event">${log.event}</span> ${log.details}</div>`
          ).join("");
          if (data.tv_name && data.tv_status) {
            logHtml = `<div class="log-line" style="color:#2563EB;"><span class="log-time">[TV]</span> <span class="log-event">${data.tv_name} (${data.tv_ip})</span> ${data.tv_status}</div>` + logHtml;
          }
          mobileLogsContainer.innerHTML = logHtml;
        }
      });

      socket.on("command", (data) => {
        if (mobileLastCmd && (data.action || data.command)) {
          mobileLastCmd.textContent = data.action || data.command;
        }
      });
      socket.on("pong_event", () => {
        const latency = Math.round(performance.now() - lastPingTime);
        if (mobileLatency) mobileLatency.textContent = `${latency} ms`;
        if (mobileHeartbeat) {
          mobileHeartbeat.textContent = "Alive";
          mobileHeartbeat.className = "stat-val-green";
        }
      });

      socket.on("video_frame", (data) => {
        if (data.image) {
          if (webcamImg) {
            webcamImg.src = data.image;
            webcamImg.classList.remove("hidden");
          }
          if (placeholder) placeholder.classList.add("hidden");
          if (navCameraStatus) {
            navCameraStatus.textContent = "Connected";
            navCameraStatus.className = "status-val-connected";
          }
          if (trackingStatusBadge) {
            trackingStatusBadge.textContent = "Running";
            trackingStatusBadge.className = "badge badge-success";
          }
          if (data.direction) setDirection(data.direction);
          if (coordX && data.nose_x !== undefined && data.nose_x !== null) coordX.textContent = data.nose_x;
          if (coordY && data.nose_y !== undefined && data.nose_y !== null) coordY.textContent = data.nose_y;
          
          if (eyeLeftVal && data.left_closed !== undefined) {
            const status = data.left_closed ? "Closed" : "Open";
            const cls = data.left_closed ? "eye-closed" : "eye-open";
            const earCls = data.left_closed ? "ear-closed" : "ear-open";
            eyeLeftVal.innerHTML = `Left Eye <span class="${cls}">${status}</span><div class="ear-sub ${earCls}">EAR: ${(data.left_ear ?? 0).toFixed(3)}</div>`;
          }
          if (eyeRightVal && data.right_closed !== undefined) {
            const status = data.right_closed ? "Closed" : "Open";
            const cls = data.right_closed ? "eye-closed" : "eye-open";
            const earCls = data.right_closed ? "ear-closed" : "ear-open";
            eyeRightVal.innerHTML = `Right Eye <span class="${cls}">${status}</span><div class="ear-sub ${earCls}">EAR: ${(data.right_ear ?? 0).toFixed(3)}</div>`;
          }
          if (eyeBlinkCount && data.blink_count !== undefined) eyeBlinkCount.textContent = data.blink_count;
          if (eyeLastAction && data.last_action) eyeLastAction.textContent = data.last_action;
        }
      });
    } catch (err) {
      console.warn("Socket.IO connection failed:", err);
    }
  } else {
    setTimeout(initDashboardSocket, 200);
  }
}

initDashboardSocket();

function startDashboardHeartbeat() {
  setInterval(() => {
    if (socket && socket.connected) {
      lastPingTime = performance.now();
      socket.emit("ping_event", {});
    }
  }, 5000);
}

// ---- State ----
let faceLandmarker = null;
let running = false;
let animFrame = null;
let lastTime = performance.now();
let fpsArr = [];

// Cursor & Tracking Pipeline State
let calibCenterX = 0.5;
let calibCenterY = 0.5;
let isCalibrated = false;
let isCalibrating = false;
let calibSamplesX = [];
let calibSamplesY = [];

let targetCursorX = 0.5;
let targetCursorY = 0.5;
let smoothedCursorX = 0.5;
let smoothedCursorY = 0.5;
let cursorX = 0.5;
let cursorY = 0.5;

// Eye Tracking Configurations & States
let leftThreshold = 0.20;
let rightThreshold = 0.20;
let leftClosed = false;
let leftCloseTime = 0;
let rightClosed = false;
let rightCloseTime = 0;
let lastClickTime = 0;
let blinkCount = 0;
let lastAction = "None";

const minBlinkDuration = 80;  // ms
const maxBlinkDuration = 400; // ms
const debounceDuration = 400; // ms

// MediaPipe landmark indices for eye aspect ratio (EAR)
const leftEyeIndices = [33, 160, 158, 133, 153, 144];
const rightEyeIndices = [362, 385, 387, 263, 373, 380];

// ---- EAR Calculation ----
function calculateEAR(landmarks, eyeIndices) {
  const p1 = landmarks[eyeIndices[0]];
  const p2 = landmarks[eyeIndices[1]];
  const p3 = landmarks[eyeIndices[2]];
  const p4 = landmarks[eyeIndices[3]];
  const p5 = landmarks[eyeIndices[4]];
  const p6 = landmarks[eyeIndices[5]];

  const dist = (a, b) => {
    return Math.sqrt((a.x - b.x)**2 + (a.y - b.y)**2 + (a.z - b.z)**2);
  };

  const d1 = dist(p2, p6);
  const d2 = dist(p3, p5);
  const d3 = dist(p1, p4);

  if (d3 < 1e-6) return 0.0;
  return (d1 + d2) / (2.0 * d3);
}

function simulateVirtualClick(isRightClick = false) {
  if (!virtualCursor) return;
  const cursorRect = virtualCursor.getBoundingClientRect();
  const x = cursorRect.left + cursorRect.width / 2;
  const y = cursorRect.top + cursorRect.height / 2;
  
  const elem = document.elementFromPoint(x, y);
  if (!elem) return;

  if (isRightClick) {
    const event = new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: x,
      clientY: y
    });
    elem.dispatchEvent(event);
  } else {
    const eventDown = new MouseEvent('mousedown', {
      bubbles: true, cancelable: true, view: window, clientX: x, clientY: y
    });
    const eventUp = new MouseEvent('mouseup', {
      bubbles: true, cancelable: true, view: window, clientX: x, clientY: y
    });
    const eventClick = new MouseEvent('click', {
      bubbles: true, cancelable: true, view: window, clientX: x, clientY: y
    });
    elem.dispatchEvent(eventDown);
    elem.dispatchEvent(eventUp);
    elem.dispatchEvent(eventClick);
    if (elem.focus) elem.focus();
  }
}

// ---- Toast ----
function toast(msg, type = "info", ms = 3000) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.className = `toast ${type}`;
  clearTimeout(toastEl._tid);
  toastEl._tid = setTimeout(() => toastEl.classList.add("hidden"), ms);
}

function setDirection(dir) {
  dirCells.forEach(c => c.classList.toggle("active", c.dataset.dir === dir));
}

// ---- MediaPipe Model Initializer ----
async function initFaceLandmarker() {
  console.log('Initializing MediaPipe FaceLandmarker...');
  toast("Loading MediaPipe model…", "info", 8000);
  try {
    const vision = await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm"
    );
    try {
      faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
          delegate: "GPU",
        },
        runningMode: "VIDEO",
        numFaces: 1,
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: false,
      });
    } catch (gpuErr) {
      console.warn('GPU delegate failed, using CPU fallback:', gpuErr);
      faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
          delegate: "CPU",
        },
        runningMode: "VIDEO",
        numFaces: 1,
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: false,
      });
    }
    toast("Model loaded ✓", "success");
    console.log('FaceLandmarker initialized successfully', faceLandmarker);
    return true;
  } catch (e) {
    console.error('Error loading MediaPipe model:', e);
    toast('Model load error: ' + e.message, 'error', 6000);
    return false;
  }
}

// ---- Start Camera ----
async function startCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
      audio: false,
    });
    webcamEl.srcObject = stream;
    await webcamEl.play();
    if (webcamEl.videoWidth && webcamEl.videoHeight) {
      canvasEl.width = webcamEl.videoWidth;
      canvasEl.height = webcamEl.videoHeight;
    } else {
      webcamEl.addEventListener('loadedmetadata', () => {
        canvasEl.width = webcamEl.videoWidth;
        canvasEl.height = webcamEl.videoHeight;
      }, { once: true });
    }
    placeholder.classList.add("hidden");
    return true;
  } catch (err) {
    console.error("Camera access error:", err);
    toast("Camera unavailable. Please check camera permissions or another application using the camera.", "error", 7000);
    return false;
  }
}

["input", "change"].forEach(evt => {
  if (sensitivityIn && valSensitivity) {
    sensitivityIn.addEventListener(evt, () => valSensitivity.textContent = sensitivityIn.value);
  }
  if (smoothingIn && valSmoothing) {
    smoothingIn.addEventListener(evt, () => valSmoothing.textContent = smoothingIn.value);
  }
  if (deadzoneIn && valDeadzone) {
    deadzoneIn.addEventListener(evt, () => valDeadzone.textContent = deadzoneIn.value);
  }
});

// ---- Calibration Handler ----
function startCalibration() {
  if (isCalibrating) return;
  isCalibrating = true;
  calibSamplesX = [];
  calibSamplesY = [];
  if (calibOverlay) calibOverlay.classList.remove("hidden");
  
  let secondsLeft = 3;
  if (calibCountdown) calibCountdown.textContent = `Hold Neutral Position... ${secondsLeft}`;
  
  const interval = setInterval(() => {
    secondsLeft--;
    if (secondsLeft > 0) {
      if (calibCountdown) calibCountdown.textContent = `Hold Neutral Position... ${secondsLeft}`;
    } else {
      clearInterval(interval);
      if (calibSamplesX.length > 0 && calibSamplesY.length > 0) {
        calibCenterX = calibSamplesX.reduce((a, b) => a + b, 0) / calibSamplesX.length;
        calibCenterY = calibSamplesY.reduce((a, b) => a + b, 0) / calibSamplesY.length;
      } else {
        calibCenterX = 0.5;
        calibCenterY = 0.5;
      }
      isCalibrated = true;
      if (navCalibStatus) {
        navCalibStatus.textContent = "Calibrated";
        navCalibStatus.className = "status-val-calibrated";
      }
      toast("Calibration Complete ✓ Reference center set.", "success");
      isCalibrating = false;
      if (calibOverlay) calibOverlay.classList.add("hidden");
    }
  }, 1000);
}

if (btnCalibrate) {
  btnCalibrate.addEventListener("click", startCalibration);
}

window.addEventListener("keydown", (e) => {
  if (e.key === "c" || e.key === "C") {
    if (document.activeElement?.tagName !== "TEXTAREA" && document.activeElement?.tagName !== "INPUT") {
      startCalibration();
    }
  }
});

// ---- Detection Loop ----
function detectLoop() {
  if (!running) return;
  if (!faceLandmarker) {
    requestAnimationFrame(detectLoop);
    return;
  }

  const now = performance.now();
  const dt = now - lastTime;
  lastTime = now;
  fpsArr.push(1000 / dt);
  if (fpsArr.length > 20) fpsArr.shift();
  const fps = Math.round(fpsArr.reduce((a, b) => a + b, 0) / fpsArr.length);
  if (statFps) statFps.textContent = fps;
  if (navFps) navFps.textContent = fps;
  if (trackingStatusBadge) {
    trackingStatusBadge.textContent = "Running";
    trackingStatusBadge.className = "badge badge-success";
  }

  let results;
  try {
    results = faceLandmarker.detectForVideo(webcamEl, now);
  } catch (e) {
    console.error('Detection error:', e);
    requestAnimationFrame(detectLoop);
    return;
  }

  const ctx = canvasEl.getContext('2d');
  ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);

  if (results.faceLandmarks && results.faceLandmarks.length > 0) {
    const landmarks = results.faceLandmarks[0];
    const drawingUtils = new DrawingUtils(ctx);
    
    // Draw face mesh tesselation & face oval
    drawingUtils.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_TESSELATION, { color: "rgba(108, 99, 255, 0.25)", lineWidth: 0.5 });
    drawingUtils.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_FACE_OVAL, { color: "rgba(162, 155, 254, 0.6)", lineWidth: 1 });

    // Draw Left Eye contour
    ctx.strokeStyle = "rgba(37, 99, 235, 0.85)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    leftEyeIndices.forEach((idx, i) => {
      const pt = landmarks[idx];
      const px = pt.x * canvasEl.width;
      const py = pt.y * canvasEl.height;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();

    // Draw Right Eye contour
    ctx.beginPath();
    rightEyeIndices.forEach((idx, i) => {
      const pt = landmarks[idx];
      const px = pt.x * canvasEl.width;
      const py = pt.y * canvasEl.height;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();

    // Draw 12 red dots on eye landmarks
    ctx.fillStyle = "#EF4444";
    leftEyeIndices.concat(rightEyeIndices).forEach(idx => {
      const pt = landmarks[idx];
      const px = pt.x * canvasEl.width;
      const py = pt.y * canvasEl.height;
      ctx.beginPath();
      ctx.arc(px, py, 2.5, 0, 2 * Math.PI);
      ctx.fill();
    });

    // Solid green circle on nose tip
    const nose = landmarks[1];
    const normNoseX = nose.x;
    const normNoseY = nose.y;
    const noseX = Math.round(normNoseX * canvasEl.width);
    const noseY = Math.round(normNoseY * canvasEl.height);
    
    ctx.beginPath();
    ctx.arc(noseX, noseY, 10, 0, 2 * Math.PI);
    ctx.fillStyle = "#10B981";
    ctx.fill();
    
    if (coordX) coordX.textContent = noseX;
    if (coordY) coordY.textContent = noseY;

    // Calibration sampling phase
    if (isCalibrating) {
      calibSamplesX.push(normNoseX);
      calibSamplesY.push(normNoseY);
    } else {
      // Accuracy Pipeline:
      // 1. Reference Center (Calibrated Center or default 0.5)
      const refX = isCalibrated ? calibCenterX : 0.5;
      const refY = isCalibrated ? calibCenterY : 0.5;

      // 2. Normalized Offsets (Webcam is mirrored horizontally)
      const deltaX = refX - normNoseX;  // Physical Left -> normNoseX > refX -> deltaX < 0
      const deltaY = normNoseY - refY;  // Physical Down -> normNoseY > refY -> deltaY > 0

      // 3. Dead Zone Filter
      const deadZoneVal = deadzoneIn ? Number(deadzoneIn.value) : 0.02;
      let effX = 0;
      if (Math.abs(deltaX) > deadZoneVal) {
        effX = Math.sign(deltaX) * (Math.abs(deltaX) - deadZoneVal);
      }
      let effY = 0;
      if (Math.abs(deltaY) > deadZoneVal) {
        effY = Math.sign(deltaY) * (Math.abs(deltaY) - deadZoneVal);
      }

      // 4. Direction Grid Indicator
      let direction = "CENTER";
      if (effX > 0) direction = "LEFT";
      else if (effX < 0) direction = "RIGHT";
      else if (effY < 0) direction = "UP";
      else if (effY > 0) direction = "DOWN";
      setDirection(direction);

      // 5. Sensitivity Scaling
      const sensitivity = sensitivityIn ? Number(sensitivityIn.value) : 2.5;
      targetCursorX = 0.5 + effX * sensitivity;
      targetCursorY = 0.5 + effY * sensitivity;

      // 6. Exponential Smoothing Filter
      const alpha = smoothingIn ? Number(smoothingIn.value) : 0.25;
      smoothedCursorX = smoothedCursorX * (1 - alpha) + targetCursorX * alpha;
      smoothedCursorY = smoothedCursorY * (1 - alpha) + targetCursorY * alpha;

      // 7. Screen Boundary Clamping
      cursorX = Math.max(0, Math.min(1, smoothedCursorX));
      cursorY = Math.max(0, Math.min(1, smoothedCursorY));

      if (virtualCursor) {
        virtualCursor.style.left = `${cursorX * 100}vw`;
        virtualCursor.style.top  = `${cursorY * 100}vh`;
      }
    }

    if (virtualCursor) {
      const cursorRect = virtualCursor.getBoundingClientRect();
      const cursorCenterX = cursorRect.left + cursorRect.width / 2;
      const cursorCenterY = cursorRect.top + cursorRect.height / 2;
      const hoveredEl = document.elementFromPoint(cursorCenterX, cursorCenterY);

      document.querySelectorAll(".key-hovered").forEach(el => el.classList.remove("key-hovered"));
      document.querySelectorAll(".suggestion-hovered").forEach(el => el.classList.remove("suggestion-hovered"));

      if (hoveredEl && running) {
        if (hoveredEl.classList.contains("keyboard-key")) {
          hoveredEl.classList.add("key-hovered");
        } else if (hoveredEl.classList.contains("suggestion-btn")) {
          hoveredEl.classList.add("suggestion-hovered");
        }
      }
    }

    if (statFace) {
      statFace.textContent = "Yes";
      statFace.className = "stat-val-green";
    }

    const leftEar = calculateEAR(landmarks, leftEyeIndices);
    const rightEar = calculateEAR(landmarks, rightEyeIndices);

    // Left Eye Blink Detection
    if (leftEar < leftThreshold) {
      if (!leftClosed) {
        leftClosed = true;
        leftCloseTime = now;
      }
    } else {
      if (leftClosed) {
        leftClosed = false;
        const duration = now - leftCloseTime;
        if (duration >= minBlinkDuration && duration <= maxBlinkDuration) {
          if (now - lastClickTime >= debounceDuration) {
            simulateVirtualClick(false);
            blinkCount++;
            lastAction = "Left Click";
            lastClickTime = now;
          }
        }
      }
    }

    // Right Eye Blink Detection
    if (rightEar < rightThreshold) {
      if (!rightClosed) {
        rightClosed = true;
        rightCloseTime = now;
      }
    } else {
      if (rightClosed) {
        rightClosed = false;
        const duration = now - rightCloseTime;
        if (duration >= minBlinkDuration && duration <= maxBlinkDuration) {
          if (now - lastClickTime >= debounceDuration) {
            simulateVirtualClick(true);
            blinkCount++;
            lastAction = "Right Click";
            lastClickTime = now;
          }
        }
      }
    }

    if (eyeLeftVal) {
      const status = rightClosed ? "Closed" : "Open";
      const cls = rightClosed ? "eye-closed" : "eye-open";
      const earCls = rightClosed ? "ear-closed" : "ear-open";
      eyeLeftVal.innerHTML = `Left Eye <span class="${cls}">${status}</span><div class="ear-sub ${earCls}">EAR: ${rightEar.toFixed(3)} (T: ${rightThreshold.toFixed(2)})</div>`;
    }
    if (eyeRightVal) {
      const status = leftClosed ? "Closed" : "Open";
      const cls = leftClosed ? "eye-closed" : "eye-open";
      const earCls = leftClosed ? "ear-closed" : "ear-open";
      eyeRightVal.innerHTML = `Right Eye <span class="${cls}">${status}</span><div class="ear-sub ${earCls}">EAR: ${leftEar.toFixed(3)} (T: ${leftThreshold.toFixed(2)})</div>`;
    }
    if (eyeBlinkCount) eyeBlinkCount.textContent = blinkCount;
    if (eyeLastAction) eyeLastAction.textContent = lastAction;

  } else {
    // Safe Face Loss Handling: Keep last valid cursor position without random jumps
    setDirection("");
    if (coordX) coordX.textContent = "—";
    if (coordY) coordY.textContent = "—";
    if (statFace) {
      statFace.textContent = "No";
      statFace.className = "stat-value face-no";
    }

    document.querySelectorAll(".key-hovered").forEach(el => el.classList.remove("key-hovered"));
    document.querySelectorAll(".suggestion-hovered").forEach(el => el.classList.remove("suggestion-hovered"));

    leftClosed = false;
    rightClosed = false;
  }

  animFrame = requestAnimationFrame(detectLoop);
}

// ---- Control Handlers ----
btnStart.addEventListener("click", async () => {
  btnStart.disabled = true;
  running = true;
  if (btnStop) btnStop.disabled = false;

  if (placeholder) placeholder.classList.add("hidden");
  if (trackingPausedBadge) trackingPausedBadge.classList.add("hidden");
  if (trackingStatusBadge) {
    trackingStatusBadge.textContent = "Running";
    trackingStatusBadge.className = "badge badge-success";
  }
  if (navCameraStatus) {
    navCameraStatus.textContent = "Connected";
    navCameraStatus.className = "status-val-connected";
  }

  setKeyboardTrackingState(true);
  toast("Tracking active — move your head!", "success");

  try {
    if (webcamEl.srcObject && webcamEl.paused) {
      await webcamEl.play();
    } else {
      await startCamera();
    }
  } catch (err) {
    console.warn("Camera start warning:", err);
  }

  if (!faceLandmarker) {
    initFaceLandmarker().catch(err => console.warn("Model load error:", err));
  }

  detectLoop();
});

btnStop.addEventListener("click", () => {
  running = false;
  setKeyboardTrackingState(false);
  cancelAnimationFrame(animFrame);

  // Freeze Video Stream & Retain Last Canvas Overlay
  if (webcamEl && webcamEl.srcObject) {
    try { webcamEl.pause(); } catch(e) {}
  }
  
  if (trackingPausedBadge) trackingPausedBadge.classList.remove("hidden");
  if (trackingStatusBadge) {
    trackingStatusBadge.textContent = "Paused";
    trackingStatusBadge.className = "badge badge-warning";
  }

  btnStart.disabled = false;
  btnStop.disabled = true;
  
  if (navCameraStatus) {
    navCameraStatus.textContent = "Paused";
    navCameraStatus.className = "status-value";
  }
  if (navFps) navFps.textContent = "0";
  if (statFps) statFps.textContent = "0";
  if (statFace) {
    statFace.textContent = "Paused";
    statFace.className = "stat-value";
  }

  setDirection("");
  leftClosed = false;
  rightClosed = false;

  document.querySelectorAll(".key-hovered").forEach(el => el.classList.remove("key-hovered"));
  document.querySelectorAll(".suggestion-hovered").forEach(el => el.classList.remove("suggestion-hovered"));

  toast("Tracking paused — last face frame frozen", "info");
});

initVirtualKeyboard();
