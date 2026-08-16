import cv2
import base64
import logging
from face_tracking import FaceTracker
from mouse_control import MouseController
from mobile_controller import MobileController

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    handlers=[
        logging.FileHandler("eyenav.log", mode="a"),
        logging.StreamHandler()
    ]
)


def main():
    # Open default webcam using DirectShow backend for robust Windows capture
    cap = cv2.VideoCapture(0, cv2.CAP_DSHOW)
    if not cap.isOpened() or not cap.read()[0]:
        if cap.isOpened(): cap.release()
        cap = cv2.VideoCapture(0)
    
    if not cap.isOpened():
        print("Error: Could not open webcam.")
        return

    # Grab a frame to get dimensions
    ret, frame = cap.read()
    if not ret or frame is None:
        print("Error: Unable to read from webcam.")
        cap.release()
        return
    height, width = frame.shape[:2]

    # Initialize tracker and controller
    tracker = FaceTracker(width, height)
    controller = MouseController()
    mobile_controller = MobileController()
    frame_count = 0

    # Calibration state variables
    calib_state = "IDLE"
    calib_frames = 0
    open_left_ears = []
    open_right_ears = []
    closed_left_ears = []
    closed_right_ears = []

    while True:
        ret, frame = cap.read()
        if not ret:
            print("Warning: Frame capture failed, skipping.")
            continue

        annotated_frame, nose_point, direction, left_ear, right_ear = tracker.process(frame)

        # Show coordinates and direction on frame
        if nose_point:
            cv2.putText(
                annotated_frame,
                f"Nose: ({nose_point[0]}, {nose_point[1]})",
                (10, 30),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.7,
                (255, 255, 255),
                2,
                cv2.LINE_AA,
            )
        cv2.putText(
            annotated_frame,
            f"Direction: {direction}",
            (10, 60),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.7,
            (0, 255, 0),
            2,
            cv2.LINE_AA,
        )

        # Draw Eye aspect ratios and states
        left_state = "Closed" if left_ear is not None and left_ear < controller.left_threshold else "Open"
        right_state = "Closed" if right_ear is not None and right_ear < controller.right_threshold else "Open"
        
        left_ear_str = f"{left_ear:.3f}" if left_ear is not None else "N/A"
        right_ear_str = f"{right_ear:.3f}" if right_ear is not None else "N/A"
        
        cv2.putText(
            annotated_frame,
            f"Left Eye (Phys L / Screen R): {left_state} (EAR: {left_ear_str}, Thresh: {controller.left_threshold:.2f})",
            (10, 90),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.55,
            (255, 255, 0) if left_state == "Open" else (0, 0, 255),
            2,
            cv2.LINE_AA,
        )
        cv2.putText(
            annotated_frame,
            f"Right Eye (Phys R / Screen L): {right_state} (EAR: {right_ear_str}, Thresh: {controller.right_threshold:.2f})",
            (10, 120),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.55,
            (255, 255, 0) if right_state == "Open" else (0, 0, 255),
            2,
            cv2.LINE_AA,
        )
        cv2.putText(
            annotated_frame,
            f"Blinks: {controller.blink_count}  Last: {controller.last_action}",
            (10, 150),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.6,
            (0, 165, 255),
            2,
            cv2.LINE_AA,
        )

        # Handle calibration sequence
        if calib_state == "OPEN":
            calib_frames += 1
            if left_ear is not None and right_ear is not None:
                open_left_ears.append(left_ear)
                open_right_ears.append(right_ear)
            cv2.putText(
                annotated_frame,
                f"CALIBRATING OPEN: Keep eyes open! ({calib_frames}/60)",
                (10, 180),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.55,
                (0, 165, 255),
                2,
                cv2.LINE_AA,
            )
            if calib_frames >= 60:
                calib_state = "CLOSED"
                calib_frames = 0
        elif calib_state == "CLOSED":
            calib_frames += 1
            if left_ear is not None and right_ear is not None:
                closed_left_ears.append(left_ear)
                closed_right_ears.append(right_ear)
            cv2.putText(
                annotated_frame,
                f"CALIBRATING CLOSED: Close both eyes! ({calib_frames}/40)",
                (10, 180),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.55,
                (0, 0, 255),
                2,
                cv2.LINE_AA,
            )
            if calib_frames >= 40:
                # Compute thresholds
                if open_left_ears and closed_left_ears:
                    avg_open_l = sum(open_left_ears) / len(open_left_ears)
                    avg_closed_l = sum(closed_left_ears) / len(closed_left_ears)
                    controller.left_threshold = avg_closed_l + 0.35 * (avg_open_l - avg_closed_l)
                if open_right_ears and closed_right_ears:
                    avg_open_r = sum(open_right_ears) / len(open_right_ears)
                    avg_closed_r = sum(closed_right_ears) / len(closed_right_ears)
                    controller.right_threshold = avg_closed_r + 0.35 * (avg_open_r - avg_closed_r)
                
                print(f"[Calibration] Finished. New Thresholds -> Left: {controller.left_threshold:.3f}, Right: {controller.right_threshold:.3f}")
                calib_state = "IDLE"
        else:
            cv2.putText(
                annotated_frame,
                "Press 'C' key to calibrate thresholds",
                (10, 180),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.5,
                (200, 200, 200),
                1,
                cv2.LINE_AA,
            )

        # Move mouse according to direction and detect blinks
        controller.move(direction)
        mobile_controller.handle_direction(direction)
        if left_ear is not None and right_ear is not None:
            blink_action = controller.process_blinks(left_ear, right_ear)
            if blink_action:
                mobile_controller.handle_blink(blink_action)

        # Broadcast video frame & tracking data to web dashboard
        frame_count += 1
        if frame_count % 2 == 0:
            try:
                small_frame = cv2.resize(annotated_frame, (480, 360))
                _, buffer = cv2.imencode('.jpg', small_frame, [int(cv2.IMWRITE_JPEG_QUALITY), 65])
                jpg_as_text = base64.b64encode(buffer).decode('utf-8')
                mobile_controller.send_frame(
                    f"data:image/jpeg;base64,{jpg_as_text}",
                    {
                        "direction": direction,
                        "nose_x": nose_point[0] if nose_point else None,
                        "nose_y": nose_point[1] if nose_point else None,
                        "left_ear": round(left_ear, 3) if left_ear is not None else None,
                        "right_ear": round(right_ear, 3) if right_ear is not None else None,
                        "left_closed": left_state == "Closed",
                        "right_closed": right_state == "Closed",
                        "blink_count": controller.blink_count,
                        "last_action": controller.last_action,
                    }
                )
            except Exception:
                pass

        # Overlay Mobile Controller Server status
        status = mobile_controller.get_status()
        cv2.putText(annotated_frame, f"Mobile Server: {'Running' if status['server_running'] else 'Stopped'}", (10, 210), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0,255,255), 1)
        cv2.putText(annotated_frame, f"IP: {status['ip_address']} Clients: {status['connected_clients']}", (10, 230), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0,255,255), 1)
        cv2.putText(annotated_frame, f"Packets Sent: {status['commands_sent']}", (10, 250), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0,255,255), 1)
        key = cv2.waitKey(1) & 0xFF
        if key == ord('q'):
            break
        elif key == ord('c'):
            calib_state = "OPEN"
            calib_frames = 0
            open_left_ears = []
            open_right_ears = []
            closed_left_ears = []
            closed_right_ears = []

    cap.release()
    cv2.destroyAllWindows()


if __name__ == "__main__":
    main()
