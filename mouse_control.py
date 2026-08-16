import collections
import time
import pyautogui

class MouseController:
    """Handles cursor movement and blink click actions.

    Attributes
    ----------
    step : int
        Number of pixels to move per command.
    buffer_len : int
        Length of the direction history used for smoothing.
    """

    def __init__(self, step: int = 15, buffer_len: int = 5, ear_threshold: float = 0.20):
        pyautogui.FAILSAFE = False
        self.step = step
        self.buffer_len = buffer_len
        self.history = collections.deque(maxlen=buffer_len)
        
        # Blink detection configurations & states
        self.left_threshold = ear_threshold
        self.right_threshold = ear_threshold
        self.left_closed = False
        self.left_close_time = 0.0
        self.right_closed = False
        self.right_close_time = 0.0
        self.last_click_time = 0.0
        self.blink_count = 0
        self.last_action = "None"
        
        # Blink duration limits (seconds)
        self.min_blink_duration = 0.08
        self.max_blink_duration = 0.40
        self.debounce_duration = 0.40

    def _smooth_direction(self, direction: str) -> str:
        """Return the most frequent recent direction.

        This simple majority‑vote smoothing reduces flicker when the nose hovers near the dead‑zone.
        """
        self.history.append(direction)
        counts = {d: self.history.count(d) for d in set(self.history)}
        max_count = max(counts.values())
        candidates = [d for d, c in counts.items() if c == max_count]
        if len(candidates) == 1:
            return candidates[0]
        # Tie – return the latest direction among candidates
        for recent in reversed(self.history):
            if recent in candidates:
                return recent
        return direction

    def move(self, direction: str):
        """Move cursor based on *direction* after smoothing.

        Parameters
        ----------
        direction : str
            Expected values: ``LEFT``, ``RIGHT``, ``UP``, ``DOWN``, ``CENTER``.
        """
        smoothed = self._smooth_direction(direction)
        if smoothed == "LEFT":
            pyautogui.moveRel(-self.step, 0)
        elif smoothed == "RIGHT":
            pyautogui.moveRel(self.step, 0)
        elif smoothed == "UP":
            pyautogui.moveRel(0, -self.step)
        elif smoothed == "DOWN":
            pyautogui.moveRel(0, self.step)
        # ``CENTER`` results in no movement.

    def process_blinks(self, left_ear: float | None, right_ear: float | None) -> str | None:
        """Detect brief eye closures and trigger left/right mouse clicks."""
        if left_ear is None or right_ear is None:
            return None

        current_time = time.time()
        triggered_action = None
        
        # Process left eye
        if left_ear < self.left_threshold:
            if not self.left_closed:
                self.left_closed = True
                self.left_close_time = current_time
        else:
            if self.left_closed:
                self.left_closed = False
                duration = current_time - self.left_close_time
                if self.min_blink_duration <= duration <= self.max_blink_duration:
                    if current_time - self.last_click_time >= self.debounce_duration:
                        # Trigger left click
                        pyautogui.click()
                        self.blink_count += 1
                        self.last_action = "Left Click"
                        triggered_action = "Left Click"
                        self.last_click_time = current_time
                        print(f"[MouseController] Left Click Triggered (EAR: {left_ear:.3f}, Duration: {duration:.3f}s)")
                        
        # Process right eye
        if right_ear < self.right_threshold:
            if not self.right_closed:
                self.right_closed = True
                self.right_close_time = current_time
        else:
            if self.right_closed:
                self.right_closed = False
                duration = current_time - self.right_close_time
                if self.min_blink_duration <= duration <= self.max_blink_duration:
                    if current_time - self.last_click_time >= self.debounce_duration:
                        # Trigger right click
                        pyautogui.rightClick()
                        self.blink_count += 1
                        self.last_action = "Right Click"
                        triggered_action = "Right Click"
                        self.last_click_time = current_time
                        print(f"[MouseController] Right Click Triggered (EAR: {right_ear:.3f}, Duration: {duration:.3f}s)")

        return triggered_action
