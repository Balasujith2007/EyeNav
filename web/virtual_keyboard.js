// EyeNav Phase 3 — Virtual Keyboard Controller & Input Logic
import { getPredictions } from "./dictionary.js";

// DOM references
let textarea = null;
let keyboardGrid = null;
let suggestionsContainer = null;
let typingStatus = null;

// State management
let isShiftActive = false;
let isCapsActive = false;
let isActive = false; // Indicates if head tracking is active

// Keyboard layout representation
const layout = [
  ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"],
  ["K", "L", "M", "N", "O", "P", "Q", "R", "S", "T"],
  ["U", "V", "W", "X", "Y", "Z", "Shift", "Caps", "Backspace", "Clear"],
  ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"],
  ["Space", "Enter"]
];

/**
 * Initializes the virtual keyboard interface.
 * Exposes key methods and sets up DOM event handlers.
 */
export function initVirtualKeyboard() {
  textarea = document.getElementById("keyboard-text");
  keyboardGrid = document.getElementById("keyboard-grid");
  suggestionsContainer = document.getElementById("suggestions-container");
  typingStatus = document.getElementById("typing-status");

  if (!textarea || !keyboardGrid || !suggestionsContainer) {
    console.error("[Keyboard] Required keyboard DOM elements not found!");
    return;
  }

  // Set up click handlers on suggestion slots
  setupSuggestions();

  // Draw the initial keyboard keys
  renderKeyboard();

  // Watch for manual selection changes inside the text area to update suggestions
  textarea.addEventListener("click", updatePredictions);
  textarea.addEventListener("keyup", updatePredictions);
  
  // Set default typing status
  updateStatus("Disconnected");
}

/**
 * Updates the keyboard state when tracking is started or stopped.
 * @param {boolean} trackingActive - Whether tracking is running.
 */
export function setKeyboardTrackingState(trackingActive) {
  isActive = trackingActive;
  if (isActive) {
    updateStatus("Ready (Blink to type)");
    textarea.placeholder = "Look at keys and blink to type. Click in textarea to place caret.";
  } else {
    updateStatus("Disconnected");
    textarea.placeholder = "Click 'Start' to begin head-tracking and activate the keyboard.";
  }
}

/**
 * Updates the visual typing status label.
 * @param {string} msg - Status message.
 */
function updateStatus(msg) {
  if (typingStatus) {
    typingStatus.textContent = `Status: ${msg}`;
  }
}

/**
 * Generates the virtual keyboard HTML elements dynamically.
 */
function renderKeyboard() {
  keyboardGrid.innerHTML = "";

  layout.forEach(row => {
    const rowDiv = document.createElement("div");
    rowDiv.className = "keyboard-row";

    row.forEach(keyVal => {
      const button = document.createElement("button");
      button.className = "keyboard-key";
      button.dataset.key = keyVal;
      
      // Add custom labels for special keys
      button.innerHTML = getKeyDisplayLabel(keyVal);

      // Handle key click / simulated blink action
      button.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!isActive) return; // Only allow typing when tracking is active
        
        handleKeyPress(keyVal, button);
      });

      rowDiv.appendChild(button);
    });

    keyboardGrid.appendChild(rowDiv);
  });
  
  updateKeyLabelsCase();
}

/**
 * Translates key value to graphical label representation.
 */
function getKeyDisplayLabel(key) {
  switch (key) {
    case "Space": return "Space ␣";
    case "Enter": return "⏎ Enter";
    case "Backspace": return "⌫ Back";
    case "Clear": return "⎚ Clear";
    case "Shift": return "⇧ Shift";
    case "Caps": return "⇪ Caps";
    default: return key;
  }
}

/**
 * Handles processing of a physical key press or simulated blink selection.
 * @param {string} keyVal - Key identifier.
 * @param {HTMLElement} element - The DOM element of the key.
 */
function handleKeyPress(keyVal, element) {
  animateKeyPress(element);

  // Status visual feedback
  updateStatus(`Typed "${keyVal}"`);
  setTimeout(() => {
    if (isActive) updateStatus("Ready (Blink to type)");
  }, 800);

  if (keyVal === "Space") {
    insertTextAtCaret(" ");
  } else if (keyVal === "Enter") {
    insertTextAtCaret("\n");
  } else if (keyVal === "Backspace") {
    handleBackspace();
  } else if (keyVal === "Clear") {
    textarea.value = "";
    textarea.focus();
    updatePredictions();
  } else if (keyVal === "Shift") {
    isShiftActive = !isShiftActive;
    element.classList.toggle("shift-active", isShiftActive);
    updateKeyLabelsCase();
  } else if (keyVal === "Caps") {
    isCapsActive = !isCapsActive;
    element.classList.toggle("caps-active", isCapsActive);
    updateKeyLabelsCase();
  } else {
    // Alphanumeric keys
    const isUppercase = isShiftActive || isCapsActive;
    const char = isUppercase ? keyVal.toUpperCase() : keyVal.toLowerCase();
    insertTextAtCaret(char);

    // Auto-disable Shift after typing a character
    if (isShiftActive) {
      isShiftActive = false;
      const shiftBtn = document.querySelector('.keyboard-key[data-key="Shift"]');
      if (shiftBtn) shiftBtn.classList.remove("shift-active");
      updateKeyLabelsCase();
    }
  }
}

/**
 * Animates key press with scale transition.
 */
function animateKeyPress(el) {
  if (!el) return;
  el.classList.add("key-pressed-anim");
  setTimeout(() => el.classList.remove("key-pressed-anim"), 150);
}

/**
 * Updates letter casing on key buttons dynamically.
 */
function updateKeyLabelsCase() {
  const isUppercase = isShiftActive || isCapsActive;
  const keys = document.querySelectorAll(".keyboard-key");
  keys.forEach(k => {
    const keyVal = k.dataset.key;
    if (keyVal.length === 1 && /[A-Z]/i.test(keyVal)) {
      k.textContent = isUppercase ? keyVal.toUpperCase() : keyVal.toLowerCase();
    }
  });
}

/**
 * Inserts a string at the current cursor (selection) position inside the text area.
 * @param {string} val - Characters to insert.
 */
function insertTextAtCaret(val) {
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const oldText = textarea.value;

  textarea.value = oldText.substring(0, start) + val + oldText.substring(end);
  
  // Set the caret position immediately after the inserted text
  textarea.selectionStart = textarea.selectionEnd = start + val.length;
  textarea.focus();

  updatePredictions();
}

/**
 * Deletes characters before caret position.
 */
function handleBackspace() {
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const oldText = textarea.value;

  if (start === end) {
    if (start > 0) {
      textarea.value = oldText.substring(0, start - 1) + oldText.substring(end);
      textarea.selectionStart = textarea.selectionEnd = start - 1;
    }
  } else {
    textarea.value = oldText.substring(0, start) + oldText.substring(end);
    textarea.selectionStart = textarea.selectionEnd = start;
  }
  textarea.focus();
  updatePredictions();
}

/**
 * Helper to identify the current word bounds and characters surrounding the caret.
 */
function getCurrentWordBounds() {
  const text = textarea.value;
  const cursor = textarea.selectionStart;

  // Search backward for word boundaries (spaces, newlines, etc.)
  let start = cursor;
  while (start > 0 && /\S/.test(text[start - 1])) {
    start--;
  }

  // Search forward
  let end = cursor;
  while (end < text.length && /\S/.test(text[end])) {
    end++;
  }

  return {
    word: text.substring(start, end),
    start,
    end
  };
}

/**
 * Updates word predictions bar on typing.
 */
export function updatePredictions() {
  const { word } = getCurrentWordBounds();
  const suggestions = getPredictions(word, 3);
  
  const buttons = suggestionsContainer.querySelectorAll(".suggestion-btn");
  buttons.forEach((btn, idx) => {
    const sugWord = suggestions[idx] || "";
    btn.textContent = sugWord;
    btn.dataset.word = sugWord;
    
    // Hide slots if empty
    if (sugWord === "") {
      btn.style.visibility = "hidden";
    } else {
      btn.style.visibility = "visible";
    }
  });
}

/**
 * Sets up clicking events on suggestion slots.
 */
function setupSuggestions() {
  const buttons = suggestionsContainer.querySelectorAll(".suggestion-btn");
  buttons.forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!isActive) return;

      const word = btn.dataset.word;
      if (!word) return;

      // Animate click
      btn.classList.add("key-pressed-anim");
      setTimeout(() => btn.classList.remove("key-pressed-anim"), 150);

      const { start, end } = getCurrentWordBounds();
      const oldText = textarea.value;

      // Replace word being typed and insert a space for rapid writing
      const before = oldText.substring(0, start);
      const after = oldText.substring(end);
      const replacement = word + " ";
      textarea.value = before + replacement + after;

      textarea.selectionStart = textarea.selectionEnd = start + replacement.length;
      textarea.focus();
      
      updatePredictions();
    });
  });
}
