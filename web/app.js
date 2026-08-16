// ============================================================
// EyeNav — Browser-based Head & Eye Tracking Engine
// ============================================================

import { FaceLandmarker, FilesetResolver, DrawingUtils } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/vision_bundle.mjs";
import { initVirtualKeyboard, setKeyboardTrackingState } from "./virtual_keyboard.js";

// ---- DOM References ----
const webcamEl        = document.getElementById("webcam");
const canvasEl        = document.getElementById("overlay");
const placeholder     = document.getElementById("video-placeholder");
const btnStart        = document.getElementById("btn-start");
const btnStop         = document.getElementById("btn-stop");
const coordX          = document.getElementById("coord-x");
const coordY          = document.getElementById("coord-y");
const statFps         = document.getElementById("stat-fps");
const statFace        = document.getElementById("stat-face");
const sensitivityIn   = document.getElementById("sensitivity");
const deadzoneIn      = document.getElementById("deadzone");
const virtualCursor   = document.getElementById("virtual-cursor");
const toastEl         = document.getElementById("toast");
const dirCells        = document.querySelectorAll(".dir-cell[data-dir]");
const navCameraStatus = document.getElementById("nav-camera-status");
const navFps          = document.getElementById("nav-fps");

// Eye status DOM references
const eyeLeftVal      = document.getElementById("eye-left");
const eyeRightVal     = document.getElementById("eye-right");
const eyeBlinkCount   = document.getElementById("eye-blink-count");
const eyeLastAction   = document.getElementById("eye-last-action");

// Mobile Controller DOM references
const mobileServerStatus = document.getElementById("mobile-server-status");
const mobileIp            = document.getElementById("mobile-ip");
const mobileClients       = document.getElementById("mobile-clients");
const mobileLastCmd       = document.getElementById("mobile-last-cmd");
const mobilePacketsSent   = document.getElementById("mobile-packets-sent");
const mobilePacketsRecv   = document.getElementById("mobile-packets-recv");
const mobileLatency       = document.getElementById("mobile-latency");
const mobileHeartbeat     = document.getElementById("mobile-heartbeat");
const mobileLogsContainer = document.getElementById("mobile-logs");

const webcamImg      = document.getElementById("webcam-stream");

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

function stopCamera() {
  const tracks = webcamEl.srcObject?.getTracks();
  if (tracks) tracks.forEach(t => t.stop());
  webcamEl.srcObject = null;
  placeholder.classList.remove("hidden");
}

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

  const sensitivity = sensitivityIn ? Number(sensitivityIn.value) : 1;
  const deadzone = deadzoneIn ? Number(deadzoneIn.value) : 10;

  if (results.faceLandmarks && results.faceLandmarks.length > 0) {
    const landmarks = results.faceLandmarks[0];
    const drawingUtils = new DrawingUtils(ctx);
    
    // Draw face mesh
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
    const noseX = Math.round(nose.x * canvasEl.width);
    const noseY = Math.round(nose.y * canvasEl.height);
    ctx.beginPath();
    ctx.arc(noseX, noseY, 10, 0, 2 * Math.PI);
    ctx.fillStyle = "#10B981";
    ctx.fill();
    
    if (coordX) coordX.textContent = noseX;
    if (coordY) coordY.textContent = noseY;
    
    const cx = canvasEl.width / 2;
    const cy = canvasEl.height / 2;
    const dx = noseX - cx;
    const dy = noseY - cy;
    let direction = "CENTER";
    if (dx < -deadzone) direction = "RIGHT";   // mirrored
    else if (dx > deadzone) direction = "LEFT"; // mirrored
    else if (dy < -deadzone) direction = "UP";
    else if (dy > deadzone) direction = "DOWN";
    setDirection(direction);

    const speed = sensitivity * 0.003;
    if (direction === "LEFT")  cursorX = Math.max(0, cursorX - speed);
    if (direction === "RIGHT") cursorX = Math.min(1, cursorX + speed);
    if (direction === "UP")    cursorY = Math.max(0, cursorY - speed);
    if (direction === "DOWN")  cursorY = Math.min(1, cursorY + speed);
    if (virtualCursor) {
      virtualCursor.style.left = `${cursorX * 100}vw`;
      virtualCursor.style.top  = `${cursorY * 100}vh`;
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

    // Left Eye Blink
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

    // Right Eye Blink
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
  try {
    const ok = await startCamera();
    if (!ok) {
      btnStart.disabled = false;
      return;
    }
    
    running = true;
    if (btnStop) btnStop.disabled = false;
    if (navCameraStatus) {
      navCameraStatus.textContent = "Connected";
      navCameraStatus.className = "status-val-connected";
    }
    setKeyboardTrackingState(true);
    toast("Tracking active — move your head!", "success");

    if (!faceLandmarker) {
      initFaceLandmarker().catch(err => console.warn("Model load error:", err));
    }

    detectLoop();
  } catch (err) {
    console.error("Start error:", err);
    toast("Camera unavailable. Please check camera permissions or another application using the camera.", "error", 7000);
    btnStart.disabled = false;
  }
});

btnStop.addEventListener("click", () => {
  running = false;
  setKeyboardTrackingState(false);
  cancelAnimationFrame(animFrame);
  stopCamera();
  btnStart.disabled = false;
  btnStop.disabled = true;
  if (navCameraStatus) {
    navCameraStatus.textContent = "Off";
    navCameraStatus.className = "status-value";
  }
  if (navFps) navFps.textContent = "0";
  setDirection("");
  if (coordX) coordX.textContent = "—";
  if (coordY) coordY.textContent = "—";
  if (statFps) statFps.textContent = "0";
  if (statFace) {
    statFace.textContent = "No";
    statFace.className = "stat-value face-no";
  }

  leftClosed = false;
  rightClosed = false;
  blinkCount = 0;
  lastAction = "None";
  if (eyeBlinkCount) eyeBlinkCount.textContent = "0";
  if (eyeLastAction) eyeLastAction.textContent = "—";

  document.querySelectorAll(".key-hovered").forEach(el => el.classList.remove("key-hovered"));
  document.querySelectorAll(".suggestion-hovered").forEach(el => el.classList.remove("suggestion-hovered"));

  cursorX = 0.5;
  cursorY = 0.5;
  if (virtualCursor) {
    virtualCursor.style.left = "50vw";
    virtualCursor.style.top = "50vh";
  }
  toast("Tracking stopped", "info");
});

initVirtualKeyboard();
