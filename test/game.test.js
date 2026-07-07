import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderApp } from './setup.js';
import game from '../game.js';

const {
  PHOTO_COUNT,
  TILE_COUNT,
  SECRET_PASSWORD,
  state,
  initializeGameData,
  showNotification,
  validateAndStart,
  loadPuzzle,
  rotateTile,
  checkPuzzleSolved,
  nextPuzzle,
  sendProposalEmail,
} = game;

function resetGame() {
  state.currentPuzzleIndex = 0;
  state.tileRotations = [];
  state.recipientName = '';
  state.recipientEmail = '';
  initializeGameData();
}

function setInputs({ code = '', name = '', email = '' }) {
  document.getElementById('secret-code').value = code;
  document.getElementById('recipient-name').value = name;
  document.getElementById('recipient-email').value = email;
}

beforeEach(() => {
  renderApp();
  resetGame();
});

describe('initializeGameData', () => {
  it('builds one entry per preloaded image, all unsolved', () => {
    initializeGameData();
    expect(state.gameData).toHaveLength(PHOTO_COUNT);
    state.gameData.forEach((entry, i) => {
      expect(entry).toMatchObject({ id: i, solved: false });
      expect(typeof entry.url).toBe('string');
    });
  });
});

describe('showNotification', () => {
  afterEach(() => vi.useRealTimers());

  it('displays the message with the given background class', () => {
    showNotification('Hello', 'bg-green-500');
    const bar = document.getElementById('notification-bar');
    expect(bar.textContent).toBe('Hello');
    expect(bar.className).toContain('bg-green-500');
    expect(bar.style.display).toBe('block');
  });

  it('defaults to the red background class', () => {
    showNotification('Oops');
    expect(document.getElementById('notification-bar').className).toContain('bg-red-500');
  });

  it('auto-hides after 3 seconds', () => {
    vi.useFakeTimers();
    showNotification('Temp');
    const bar = document.getElementById('notification-bar');
    expect(bar.style.display).toBe('block');
    vi.advanceTimersByTime(3000);
    expect(bar.style.display).toBe('none');
  });
});

describe('validateAndStart', () => {
  it('rejects an incorrect secret code and stays on the input stage', () => {
    setInputs({ code: 'wrong', name: 'Sarah', email: 'a@b.com' });
    validateAndStart();
    expect(document.getElementById('notification-bar').textContent).toBe('Incorrect code!');
    expect(document.getElementById('input-stage').classList.contains('hidden')).toBe(false);
    expect(document.getElementById('game-stage').classList.contains('hidden')).toBe(true);
  });

  it('accepts the code case-insensitively', () => {
    setInputs({ code: SECRET_PASSWORD.toLowerCase(), name: 'sarah', email: 'a@b.com' });
    validateAndStart();
    expect(document.getElementById('game-stage').classList.contains('hidden')).toBe(false);
  });

  it('requires a name', () => {
    setInputs({ code: SECRET_PASSWORD, name: '   ', email: 'a@b.com' });
    validateAndStart();
    expect(document.getElementById('notification-bar').textContent).toBe('Enter a name!');
  });

  it('requires an email containing @', () => {
    setInputs({ code: SECRET_PASSWORD, name: 'Sarah', email: 'invalid' });
    validateAndStart();
    expect(document.getElementById('notification-bar').textContent).toBe('Enter a valid email!');
  });

  it('normalizes the name and starts the first puzzle on valid input', () => {
    setInputs({ code: SECRET_PASSWORD, name: 'sARAH', email: 'sarah@example.com' });
    validateAndStart();
    expect(state.recipientName).toBe('Sarah');
    expect(state.recipientEmail).toBe('sarah@example.com');
    expect(document.getElementById('input-stage').classList.contains('hidden')).toBe(true);
    expect(document.getElementById('game-stage').classList.contains('hidden')).toBe(false);
    expect(document.getElementById('puzzle-title').textContent).toBe(`Puzzle 1 of ${PHOTO_COUNT}`);
  });
});

describe('loadPuzzle', () => {
  it('renders TILE_COUNT tiles and disables the next button', () => {
    loadPuzzle(0);
    const tiles = document.querySelectorAll('#puzzle-view .puzzle-tile');
    expect(tiles).toHaveLength(TILE_COUNT);
    expect(state.tileRotations).toHaveLength(TILE_COUNT);
    const nextButton = document.getElementById('next-puzzle-button');
    expect(nextButton.disabled).toBe(true);
    expect(nextButton.classList.contains('opacity-50')).toBe(true);
  });

  it('never starts already solved (not every rotation is 0)', () => {
    const spy = vi.spyOn(Math, 'random').mockReturnValue(0); // all rotations would be 0
    loadPuzzle(0);
    spy.mockRestore();
    expect(state.tileRotations.every((r) => r === 0)).toBe(false);
    expect(state.tileRotations[0]).toBe(1);
  });

  it('sets the puzzle title to the given index', () => {
    loadPuzzle(1);
    expect(document.getElementById('puzzle-title').textContent).toBe(`Puzzle 2 of ${PHOTO_COUNT}`);
  });
});

describe('rotateTile', () => {
  beforeEach(() => loadPuzzle(0));

  it('advances a tile rotation modulo 4', () => {
    state.tileRotations[2] = 3;
    rotateTile(2);
    expect(state.tileRotations[2]).toBe(0);
  });

  it('updates the tile transform in the DOM', () => {
    state.tileRotations[0] = 0;
    rotateTile(0);
    const tile = document.querySelector('[data-tile-id="0"]');
    expect(tile.style.transform).toBe('rotate(90deg)');
  });

  it('does nothing once the current puzzle is solved', () => {
    state.gameData[state.currentPuzzleIndex].solved = true;
    state.tileRotations[0] = 1;
    rotateTile(0);
    expect(state.tileRotations[0]).toBe(1);
  });

  it('rotates the tile when its click handler fires', () => {
    state.tileRotations[0] = 0;
    document.querySelector('[data-tile-id="0"]').onclick();
    expect(state.tileRotations[0]).toBe(1);
  });
});

describe('checkPuzzleSolved', () => {
  beforeEach(() => loadPuzzle(0));

  it('marks the puzzle solved and enables the next button when all tiles are upright', () => {
    state.tileRotations = Array(TILE_COUNT).fill(0);
    checkPuzzleSolved();
    expect(state.gameData[0].solved).toBe(true);
    const nextButton = document.getElementById('next-puzzle-button');
    expect(nextButton.disabled).toBe(false);
    expect(nextButton.classList.contains('opacity-50')).toBe(false);
    expect(document.getElementById('notification-bar').textContent).toBe('Puzzle 1 solved!');
  });

  it('does not solve when a tile is still rotated', () => {
    state.tileRotations = Array(TILE_COUNT).fill(0);
    state.tileRotations[4] = 2;
    checkPuzzleSolved();
    expect(state.gameData[0].solved).toBe(false);
  });
});

describe('nextPuzzle', () => {
  it('warns when the current puzzle is not solved', () => {
    nextPuzzle();
    expect(document.getElementById('notification-bar').textContent).toBe('Solve the puzzle first!');
    expect(state.currentPuzzleIndex).toBe(0);
  });

  it('advances to the next puzzle when solved', () => {
    state.gameData[0].solved = true;
    nextPuzzle();
    expect(state.currentPuzzleIndex).toBe(1);
    expect(document.getElementById('puzzle-title').textContent).toBe(`Puzzle 2 of ${PHOTO_COUNT}`);
  });

  it('shows the final stage after the last puzzle is solved', () => {
    state.currentPuzzleIndex = PHOTO_COUNT - 1;
    state.gameData[state.currentPuzzleIndex].solved = true;
    nextPuzzle();
    expect(document.getElementById('game-stage').classList.contains('hidden')).toBe(true);
    expect(document.getElementById('final-stage').classList.contains('hidden')).toBe(false);
  });
});

describe('sendProposalEmail', () => {
  let originalLocation;

  beforeEach(() => {
    originalLocation = window.location;
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: { href: '' },
    });
  });

  afterEach(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: originalLocation,
    });
  });

  it('builds a mailto link with the encoded proposal question', () => {
    state.recipientName = 'Sarah';
    state.recipientEmail = 'sarah@example.com';
    sendProposalEmail();
    expect(window.location.href).toBe(
      `mailto:sarah@example.com?subject=Special Question&body=${encodeURIComponent('May I be your boyfriend Sarah?')}`,
    );
    expect(document.getElementById('notification-bar').textContent).toBe(
      'Email link generated for Sarah!',
    );
  });
});
