import cv2

HAS_MEDIAPIPE = False
mp_face_mesh = None

try:
    import mediapipe as mp
    if hasattr(mp, "solutions") and hasattr(mp.solutions, "face_mesh"):
        mp_face_mesh = mp.solutions.face_mesh
        HAS_MEDIAPIPE = True
    else:
        try:
            from mediapipe.solutions import face_mesh as mp_face_mesh  # type: ignore
            HAS_MEDIAPIPE = True
        except Exception:
            HAS_MEDIAPIPE = False
except Exception:
    HAS_MEDIAPIPE = False

class FaceTracker:
    """Detect a single face and track the nose landmark using MediaPipe or OpenCV fallback.

    Parameters
    ----------
    frame_width : int
        Width of the video frame (pixels).
    frame_height : int
        Height of the video frame (pixels).
    """

    def __init__(self, frame_width: int, frame_height: int):
        self.width = frame_width
        self.height = frame_height
        self.margin = 50  # dead‑zone margin in pixels
        self.calib_cx = frame_width // 2
        self.calib_cy = frame_height // 2
        
        if HAS_MEDIAPIPE:
            try:
                self.face_mesh = mp_face_mesh.FaceMesh(
                    max_num_faces=1,
                    refine_landmarks=True,
                    min_detection_confidence=0.5,
                    min_tracking_confidence=0.5,
                )
            except Exception:
                self.face_mesh = None
        else:
            self.face_mesh = None

        if self.face_mesh is None:
            print("[FaceTracker] Initializing OpenCV Face & Eye Cascade Classifier fallback...")
            self.face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
            self.eye_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_eye.xml')

        # MediaPipe Face Mesh landmarks for eyes
        self.left_eye_indices = [33, 160, 158, 133, 153, 144]
        # Fixed Right Eye indices (373 and 380 swapped back to match correct vertical pairings)
        self.right_eye_indices = [362, 385, 387, 263, 373, 380]

    def _landmark_to_point(self, lm) -> tuple[int, int]:
        """Convert a normalized landmark to pixel coordinates."""
        x = int(lm.x * self.width)
        y = int(lm.y * self.height)
        return x, y

    def _draw_eye_landmarks(self, frame, landmarks):
        """Draw the contours and highlight the landmarks used for EAR calculation."""
        # Draw Left Eye contours and highlight points
        left_pts = [self._landmark_to_point(landmarks.landmark[idx]) for idx in self.left_eye_indices]
        for i in range(len(left_pts)):
            cv2.line(frame, left_pts[i], left_pts[(i + 1) % len(left_pts)], (255, 255, 0), 1)
            cv2.circle(frame, left_pts[i], 3, (0, 0, 255), -1)

        # Draw Right Eye contours and highlight points
        right_pts = [self._landmark_to_point(landmarks.landmark[idx]) for idx in self.right_eye_indices]
        for i in range(len(right_pts)):
            cv2.line(frame, right_pts[i], right_pts[(i + 1) % len(right_pts)], (255, 255, 0), 1)
            cv2.circle(frame, right_pts[i], 3, (0, 0, 255), -1)

    def _calculate_ear(self, landmarks, eye_indices) -> float:
        """Calculate the Eye Aspect Ratio (EAR) using 3D Euclidean distances."""
        # eye_indices: [p1_idx, p2_idx, p3_idx, p4_idx, p5_idx, p6_idx]
        p1 = landmarks.landmark[eye_indices[0]]
        p2 = landmarks.landmark[eye_indices[1]]
        p3 = landmarks.landmark[eye_indices[2]]
        p4 = landmarks.landmark[eye_indices[3]]
        p5 = landmarks.landmark[eye_indices[4]]
        p6 = landmarks.landmark[eye_indices[5]]

        def dist(a, b):
            return ((a.x - b.x)**2 + (a.y - b.y)**2 + (a.z - b.z)**2)**0.5

        d1 = dist(p2, p6)
        d2 = dist(p3, p5)
        d3 = dist(p1, p4)

        if d3 < 1e-6:
            return 0.0
        return (d1 + d2) / (2.0 * d3)

    def set_calibration(self, cx: int, cy: int):
        """Update calibration reference center coordinates."""
        self.calib_cx = cx
        self.calib_cy = cy

    def _determine_direction(self, x: int, y: int) -> str:
        cx = self.calib_cx
        cy = self.calib_cy
        if x < cx - self.margin:
            return "LEFT"
        if x > cx + self.margin:
            return "RIGHT"
        if y < cy - self.margin:
            return "UP"
        if y > cy + self.margin:
            return "DOWN"
        return "CENTER"

    def process(self, frame):
        """Detect face, draw nose point, calculate EAR, and return tracking details."""
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        nose_point = None
        direction = "CENTER"
        left_ear = None
        right_ear = None

        if self.face_mesh is not None:
            results = self.face_mesh.process(rgb)
            if results.multi_face_landmarks:
                landmarks = results.multi_face_landmarks[0]
                nose_lm = landmarks.landmark[1]  # nose tip
                nose_point = self._landmark_to_point(nose_lm)
                direction = self._determine_direction(*nose_point)
                cv2.circle(frame, nose_point, 8, (0, 255, 0), -1)

                # Draw highlighted eye landmarks
                self._draw_eye_landmarks(frame, landmarks)

                # Calculate EAR for both eyes
                left_ear = self._calculate_ear(landmarks, self.left_eye_indices)
                right_ear = self._calculate_ear(landmarks, self.right_eye_indices)
        else:
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            faces = self.face_cascade.detectMultiScale(gray, 1.3, 5)
            if len(faces) > 0:
                (fx, fy, fw, fh) = faces[0]
                nose_point = (fx + fw // 2, fy + fh // 2)
                direction = self._determine_direction(*nose_point)
                cv2.circle(frame, nose_point, 8, (0, 255, 0), -1)
                roi_gray = gray[fy:fy+fh, fx:fx+fw]
                eyes = self.eye_cascade.detectMultiScale(roi_gray)
                if len(eyes) >= 2:
                    left_ear = 0.25
                    right_ear = 0.25
                elif len(eyes) == 1:
                    left_ear = 0.15
                    right_ear = 0.25
                else:
                    left_ear = 0.15
                    right_ear = 0.15

        return frame, nose_point, direction, left_ear, right_ear
