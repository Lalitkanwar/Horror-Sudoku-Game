// --- Web Audio API Context ---
let audioCtx;
let droneOsc;
let noiseNode;

function initAudio() {
  if (audioCtx) return;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  audioCtx = new AudioContext();

  // Background Drone
  droneOsc = audioCtx.createOscillator();
  droneOsc.type = 'sine';
  droneOsc.frequency.setValueAtTime(50, audioCtx.currentTime); // Low eerie rumble
  
  const droneGain = audioCtx.createGain();
  droneGain.gain.setValueAtTime(0.1, audioCtx.currentTime);
  
  droneOsc.connect(droneGain);
  droneGain.connect(audioCtx.destination);
  droneOsc.start();

  // Noise Generator for whispers/glitches
  const bufferSize = audioCtx.sampleRate * 2; 
  const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    output[i] = Math.random() * 2 - 1;
  }
  
  noiseNode = audioCtx.createBufferSource();
  noiseNode.buffer = noiseBuffer;
  noiseNode.loop = true;

  // Filter for whisper effect
  const whisperFilter = audioCtx.createBiquadFilter();
  whisperFilter.type = 'bandpass';
  whisperFilter.frequency.value = 1000;
  
  const noiseGain = audioCtx.createGain();
  noiseGain.gain.value = 0; // Starts silent

  noiseNode.connect(whisperFilter);
  whisperFilter.connect(noiseGain);
  noiseGain.connect(audioCtx.destination);
  noiseNode.start();

  // Store globally to modulate later
  window.whisperVolume = noiseGain.gain;
}

function playJumpScareSound() {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(100, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(800, audioCtx.currentTime + 0.1);
  
  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(1, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 1.5);
  
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + 1.5);
}

function playMistakeSound() {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  osc.type = 'square';
  osc.frequency.setValueAtTime(150, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(40, audioCtx.currentTime + 0.3);
  
  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(0.5, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
  
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.3);
}

// --- Sudoku Logic ---
let solutionBoard = [];
let puzzleBoard = [];
let selectedCellIndex = -1;
let mistakes = 0;
let hints = 3;
let timerSeconds = 0;
let timerInterval = null;

function generateSudoku(difficulty) {
  // 1. Create a valid filled board
  solutionBoard = Array(81).fill(0);
  fillBoard(solutionBoard);

  // 2. Remove numbers based on difficulty
  puzzleBoard = [...solutionBoard];
  let cellsToRemove = 40; // easy
  if (difficulty === 'medium') cellsToRemove = 50;
  if (difficulty === 'hard') cellsToRemove = 60;

  while (cellsToRemove > 0) {
    let index = Math.floor(Math.random() * 81);
    if (puzzleBoard[index] !== 0) {
      puzzleBoard[index] = 0;
      cellsToRemove--;
    }
  }
}

function fillBoard(board) {
  const emptyIndex = board.indexOf(0);
  if (emptyIndex === -1) return true; // Filled
  
  const row = Math.floor(emptyIndex / 9);
  const col = emptyIndex % 9;
  
  const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  
  for (let num of nums) {
    if (isValid(board, row, col, num)) {
      board[emptyIndex] = num;
      if (fillBoard(board)) return true;
      board[emptyIndex] = 0;
    }
  }
  return false;
}

function isValid(board, row, col, num) {
  // Row
  for (let c = 0; c < 9; c++) if (board[row * 9 + c] === num) return false;
  // Col
  for (let r = 0; r < 9; r++) if (board[r * 9 + col] === num) return false;
  // 3x3 Box
  const startRow = Math.floor(row / 3) * 3;
  const startCol = Math.floor(col / 3) * 3;
  for (let r = startRow; r < startRow + 3; r++) {
    for (let c = startCol; c < startCol + 3; c++) {
      if (board[r * 9 + c] === num) return false;
    }
  }
  return true;
}

function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

// --- UI & Interactions ---
const boardEl = document.getElementById('sudoku-board');
const mistakesEl = document.getElementById('mistakes');
const hintsEl = document.getElementById('hints');
const timerEl = document.getElementById('timer');

function renderBoard() {
  boardEl.innerHTML = '';
  for (let i = 0; i < 81; i++) {
    const cell = document.createElement('div');
    cell.classList.add('cell');
    cell.dataset.index = i;
    
    if (puzzleBoard[i] !== 0) {
      cell.textContent = puzzleBoard[i];
      cell.classList.add('fixed');
    } else {
      // Chance to be cursed tile
      if (Math.random() < 0.1) {
        cell.classList.add('cursed');
      }
    }
    
    cell.addEventListener('click', () => selectCell(i));
    boardEl.appendChild(cell);
  }
}

function selectCell(index) {
  if (puzzleBoard[index] !== 0) return; // Cannot select fixed or already filled cells
  
  // Remove prev selection
  if (selectedCellIndex !== -1) {
    boardEl.children[selectedCellIndex].classList.remove('selected');
  }
  
  selectedCellIndex = index;
  const cell = boardEl.children[index];
  cell.classList.add('selected');
  
  // Trigger cursed effect
  if (cell.classList.contains('cursed')) {
    document.body.classList.add('glitch-anim');
    setTimeout(() => {
      document.body.classList.remove('glitch-anim');
      cell.classList.remove('cursed');
    }, 1000);
  }
}

function handleInput(num) {
  if (selectedCellIndex === -1) return;
  const index = selectedCellIndex;
  
  if (solutionBoard[index] === num) {
    // Correct
    puzzleBoard[index] = num;
    boardEl.children[index].textContent = num;
    boardEl.children[index].classList.remove('selected');
    boardEl.children[index].classList.add('fixed');
    selectedCellIndex = -1;
    checkWin();
  } else {
    // Mistake
    playMistakeSound();
    mistakes++;
    mistakesEl.textContent = `${mistakes} / 3`;
    const cell = boardEl.children[index];
    cell.classList.add('error');
    cell.textContent = num;
    setTimeout(() => {
      cell.classList.remove('error');
      cell.textContent = '';
    }, 500);
    
    if (mistakes >= 3) {
      triggerJumpScare();
    }
  }
}

function handleHint() {
  if (hints > 0 && selectedCellIndex !== -1) {
    hints--;
    hintsEl.textContent = hints;
    const num = solutionBoard[selectedCellIndex];
    handleInput(num);
  }
}

function handleErase() {
  // Not strictly needed since mistakes clear themselves, but good for UX if they want to deselect
  if (selectedCellIndex !== -1) {
    boardEl.children[selectedCellIndex].classList.remove('selected');
    selectedCellIndex = -1;
  }
}

function checkWin() {
  if (!puzzleBoard.includes(0)) {
    clearInterval(timerInterval);
    showScreen('victory-screen');
  }
}

function triggerJumpScare() {
  clearInterval(timerInterval);
  playJumpScareSound();
  const overlay = document.getElementById('jumpscare-overlay');
  overlay.style.display = 'block';
  overlay.classList.add('flash');
  
  setTimeout(() => {
    overlay.style.display = 'none';
    overlay.classList.remove('flash');
    showScreen('game-over-screen');
  }, 1500);
}

// --- Timer & Atmosphere ---
function formatTime(seconds) {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function startTimer() {
  timerSeconds = 0;
  timerEl.textContent = formatTime(0);
  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    timerSeconds++;
    timerEl.textContent = formatTime(timerSeconds);
    
    // Increase whispers volume slowly over time
    if (window.whisperVolume) {
      // Max volume at 5 minutes (300 seconds)
      const vol = Math.min(timerSeconds / 300 * 0.5, 0.5);
      window.whisperVolume.value = vol;
    }
  }, 1000);
}

// --- Screen Management ---
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

function startGame(difficulty) {
  initAudio(); // Requires user gesture
  mistakes = 0;
  hints = 3;
  mistakesEl.textContent = `0 / 3`;
  hintsEl.textContent = hints;
  
  if (window.whisperVolume) window.whisperVolume.value = 0;

  generateSudoku(difficulty);
  renderBoard();
  startTimer();
  showScreen('game-screen');
}

// --- Event Listeners ---
document.querySelectorAll('.difficulty-selector .btn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    startGame(e.target.dataset.difficulty);
  });
});

document.querySelectorAll('.num-btn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    handleInput(parseInt(e.target.textContent));
  });
});

document.getElementById('btn-hint').addEventListener('click', handleHint);
document.getElementById('btn-erase').addEventListener('click', handleErase);

document.getElementById('btn-restart').addEventListener('click', () => {
  showScreen('start-screen');
});

document.getElementById('btn-home').addEventListener('click', () => {
  showScreen('start-screen');
});

// Keyboard Support
document.addEventListener('keydown', (e) => {
  if (document.getElementById('game-screen').classList.contains('active')) {
    if (e.key >= '1' && e.key <= '9') {
      handleInput(parseInt(e.key));
    }
  }
});
