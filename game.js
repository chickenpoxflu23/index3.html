/*
 * Sarah's Secret Puzzle - game logic.
 *
 * This file contains the game logic that was previously inlined in index.html.
 * It works as a classic browser script (exposing the handler functions on the
 * global object so the inline `onclick` attributes keep working) and can also
 * be imported in Node for unit testing.
 */
(function (global) {
    'use strict';

    const SECRET_PASSWORD = 'Tannedmalay';
    const PRELOADED_IMAGE_URLS = [
        'https://i.imgur.com/0pqzwyN.jpeg',
        'https://i.imgur.com/QqfdiBg.jpeg', // Puzzle 2
        'https://i.imgur.com/p5GZUkT.jpeg', // Puzzle 3
        'https://i.imgur.com/4pM5yVq.jpeg', // Puzzle 4 (last one)
    ];

    const PHOTO_COUNT = PRELOADED_IMAGE_URLS.length;
    const GRID_SIZE = 3;
    const TILE_COUNT = GRID_SIZE * GRID_SIZE;

    // Mutable game state kept together so tests can inspect/reset it.
    const state = {
        gameData: [],
        currentPuzzleIndex: 0,
        tileRotations: [],
        recipientName: '',
        recipientEmail: '',
    };

    function byId(id) {
        return document.getElementById(id);
    }

    function showNotification(msg, bg = 'bg-red-500') {
        const notificationBar = byId('notification-bar');
        notificationBar.textContent = msg;
        notificationBar.className = `fixed bottom-0 left-0 right-0 p-4 text-white font-semibold transition-all duration-300 ${bg}`;
        notificationBar.style.display = 'block';
        setTimeout(() => (notificationBar.style.display = 'none'), 3000);
    }

    function initializeGameData() {
        state.gameData = PRELOADED_IMAGE_URLS.map((url, i) => ({ id: i, url, solved: false }));
    }

    function validateAndStart() {
        const entered = byId('secret-code').value.trim().toUpperCase();
        state.recipientName = byId('recipient-name').value.trim();
        state.recipientEmail = byId('recipient-email').value.trim();

        if (entered !== SECRET_PASSWORD.toUpperCase()) { showNotification('Incorrect code!'); return; }
        if (!state.recipientName) { showNotification('Enter a name!'); return; }
        if (!state.recipientEmail.includes('@')) { showNotification('Enter a valid email!'); return; }

        state.recipientName = state.recipientName.charAt(0).toUpperCase() + state.recipientName.slice(1).toLowerCase();

        byId('input-stage').classList.add('hidden');
        byId('game-stage').classList.remove('hidden');
        state.currentPuzzleIndex = 0;
        loadPuzzle(state.currentPuzzleIndex);
    }

    function loadPuzzle(index) {
        const puzzleView = byId('puzzle-view');
        byId('puzzle-title').textContent = `Puzzle ${index + 1} of ${PHOTO_COUNT}`;
        const url = state.gameData[index].url;
        state.tileRotations = Array(TILE_COUNT).fill(0).map(() => Math.floor(Math.random() * 4));
        if (state.tileRotations.every((r) => r === 0)) state.tileRotations[0] = 1;

        puzzleView.innerHTML = '';
        const step = 100 / (GRID_SIZE - 1);

        for (let i = 0; i < TILE_COUNT; i++) {
            const tile = document.createElement('div');
            tile.className = 'puzzle-tile';
            tile.dataset.tileId = i;
            tile.onclick = () => rotateTile(i);
            const col = i % GRID_SIZE, row = Math.floor(i / GRID_SIZE);
            tile.style.backgroundImage = `url('${url}')`;
            tile.style.setProperty('--bg-pos-x', `${col * step}%`);
            tile.style.setProperty('--bg-pos-y', `${row * step}%`);
            tile.style.transform = `rotate(${state.tileRotations[i] * 90}deg)`;
            puzzleView.appendChild(tile);
        }

        const nextButton = byId('next-puzzle-button');
        nextButton.disabled = true;
        nextButton.classList.add('opacity-50', 'cursor-not-allowed');
    }

    function rotateTile(id) {
        if (state.gameData[state.currentPuzzleIndex].solved) return;
        state.tileRotations[id] = (state.tileRotations[id] + 1) % 4;
        byId('puzzle-view').querySelector(`[data-tile-id="${id}"]`).style.transform = `rotate(${state.tileRotations[id] * 90}deg)`;
        checkPuzzleSolved();
    }

    function checkPuzzleSolved() {
        if (state.tileRotations.every((r) => r === 0) && !state.gameData[state.currentPuzzleIndex].solved) {
            state.gameData[state.currentPuzzleIndex].solved = true;
            showNotification(`Puzzle ${state.currentPuzzleIndex + 1} solved!`, 'bg-green-500');
            const nextButton = byId('next-puzzle-button');
            nextButton.disabled = false;
            nextButton.classList.remove('opacity-50', 'cursor-not-allowed');
        }
    }

    function nextPuzzle() {
        if (!state.gameData[state.currentPuzzleIndex].solved) { showNotification('Solve the puzzle first!'); return; }
        state.currentPuzzleIndex++;
        if (state.currentPuzzleIndex < PHOTO_COUNT) loadPuzzle(state.currentPuzzleIndex);
        else {
            byId('game-stage').classList.add('hidden');
            byId('final-stage').classList.remove('hidden');
        }
    }

    function sendProposalEmail() {
        const question = `May I be your boyfriend ${state.recipientName}?`;
        const mailto = `mailto:${state.recipientEmail}?subject=Special Question&body=${encodeURIComponent(question)}`;
        window.location.href = mailto;
        showNotification(`Email link generated for ${state.recipientName}!`, 'bg-pink-500');
        const sendButton = byId('send-email-button');
        if (sendButton) sendButton.disabled = true;
    }

    const api = {
        SECRET_PASSWORD,
        PRELOADED_IMAGE_URLS,
        PHOTO_COUNT,
        GRID_SIZE,
        TILE_COUNT,
        state,
        showNotification,
        initializeGameData,
        validateAndStart,
        loadPuzzle,
        rotateTile,
        checkPuzzleSolved,
        nextPuzzle,
        sendProposalEmail,
    };

    // Expose handlers globally so inline `onclick` attributes keep working.
    global.validateAndStart = validateAndStart;
    global.nextPuzzle = nextPuzzle;
    global.sendProposalEmail = sendProposalEmail;
    global.rotateTile = rotateTile;
    global.PuzzleGame = api;

    // Kick off initial state when running in the browser.
    if (typeof document !== 'undefined') {
        initializeGameData();
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
})(typeof window !== 'undefined' ? window : globalThis);
