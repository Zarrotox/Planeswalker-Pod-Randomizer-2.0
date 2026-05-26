import { StorageManager } from './storage.js';
import { generatePods, shuffleArray } from './pod-logic.js';

// --- APPLICATION STATE ---
const State = {
  activePods: [],          // Array of arrays of player objects
  swapCandidate: null,     // { podIndex, playerIndex } when a player is selected to swap
  targetSize: 4           // Current target size for pods
};

// --- DOM ELEMENTS ---
const DOM = {
  // Settings
  size3Btn: document.getElementById('btn-size-3'),
  size4Btn: document.getElementById('btn-size-4'),
  size5Btn: document.getElementById('btn-size-5'),

  // Inputs & Single Add
  singleNameInput: document.getElementById('input-single-name'),
  addSingleBtn: document.getElementById('btn-add-single'),
  bulkNamesInput: document.getElementById('input-bulk-names'),
  importBulkBtn: document.getElementById('btn-import-bulk'),

  // Roster Controls & List
  rosterStats: document.getElementById('roster-stats-display'),
  rosterAllBtn: document.getElementById('btn-roster-all'),
  rosterNoneBtn: document.getElementById('btn-roster-none'),
  rosterClearBtn: document.getElementById('btn-roster-clear'),
  rosterContainer: document.getElementById('roster-list-container'),
  saveGroupTriggerBtn: document.getElementById('btn-trigger-save-group'),

  // Groups
  groupsContainer: document.getElementById('saved-groups-container'),

  // Playground & Randomizer
  activeCountDisplay: document.getElementById('active-players-counter'),
  randomizeBtn: document.getElementById('btn-randomize-pods'),
  saveSessionBtn: document.getElementById('btn-save-session'),
  shuffleOverlay: document.getElementById('shuffle-overlay'),
  podsGridContainer: document.getElementById('pods-grid-container'),
  podsCountIndicator: document.getElementById('pods-count-indicator'),

  // History
  historyClearTriggerBtn: document.getElementById('btn-trigger-clear-history'),
  historyContainer: document.getElementById('history-logs-container'),

  // Dialogs
  clearHistoryDialog: document.getElementById('clear-history-dialog'),
  btnCancelClearHistory: document.getElementById('btn-cancel-clear-history'),
  btnConfirmClearHistory: document.getElementById('btn-confirm-clear-history'),

  clearPlayersDialog: document.getElementById('clear-players-dialog'),
  btnCancelClearPlayers: document.getElementById('btn-cancel-clear-players'),
  btnConfirmClearPlayers: document.getElementById('btn-confirm-clear-players'),

  saveGroupDialog: document.getElementById('save-group-dialog'),
  inputGroupName: document.getElementById('input-group-name'),
  btnCancelSaveGroup: document.getElementById('btn-cancel-save-group'),
  btnConfirmSaveGroup: document.getElementById('btn-confirm-save-group')
};

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
  // 1. Initialize settings from storage
  const settings = StorageManager.getSettings();
  updateTargetSize(settings.targetSize);

  // 2. Initial renders
  renderRoster();
  renderGroups();
  renderHistory();

  // 3. Setup event listeners
  setupEventListeners();

  // 4. Register service worker for installable PWA support
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js')
        .then(reg => console.log('Service Worker registered successfully!', reg.scope))
        .catch(err => console.error('Service Worker registration failed:', err));
    });
  }
});

// --- SETTINGS CONTROLLER ---
function updateTargetSize(size) {
  State.targetSize = size;
  StorageManager.saveSettings({ targetSize: size });

  // Update button active states
  [DOM.size3Btn, DOM.size4Btn, DOM.size5Btn].forEach(btn => {
    if (btn) {
      const btnSize = parseInt(btn.dataset.size, 10);
      if (btnSize === size) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    }
  });

  // Re-calculate active count and descriptions if needed
  updateActiveCount();
}

// --- EVENT BINDINGS ---
function setupEventListeners() {
  // Target sizes
  [DOM.size3Btn, DOM.size4Btn, DOM.size5Btn].forEach(btn => {
    btn.addEventListener('click', () => {
      updateTargetSize(parseInt(btn.dataset.size, 10));
    });
  });

  // Add individual player
  DOM.addSingleBtn.addEventListener('click', handleAddSinglePlayer);
  DOM.singleNameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      handleAddSinglePlayer();
    }
  });

  // Bulk import
  DOM.importBulkBtn.addEventListener('click', handleBulkImport);

  // Roster Bulk actions
  DOM.rosterAllBtn.addEventListener('click', () => {
    StorageManager.setAllPlayersActive(true);
    renderRoster();
  });
  DOM.rosterNoneBtn.addEventListener('click', () => {
    StorageManager.setAllPlayersActive(false);
    renderRoster();
  });
  DOM.rosterClearBtn.addEventListener('click', () => {
    DOM.clearPlayersDialog.showModal();
  });

  // Save Group trigger
  DOM.saveGroupTriggerBtn.addEventListener('click', () => {
    const activePlayers = StorageManager.getPlayers().filter(p => p.active);
    if (activePlayers.length === 0) {
      alert('You must have at least 1 active player selected to save a group!');
      return;
    }
    DOM.inputGroupName.value = '';
    DOM.saveGroupDialog.showModal();
  });

  // Randomizer Actions
  DOM.randomizeBtn.addEventListener('click', triggerRandomizer);
  DOM.saveSessionBtn.addEventListener('click', handleSaveSession);

  // History Clear Trigger
  DOM.historyClearTriggerBtn.addEventListener('click', () => {
    DOM.clearHistoryDialog.showModal();
  });

  // --- DIALOG DISMISSALS & CONFIRMS ---
  // Clear History
  DOM.btnCancelClearHistory.addEventListener('click', () => DOM.clearHistoryDialog.close());
  DOM.btnConfirmClearHistory.addEventListener('click', () => {
    StorageManager.clearHistory();
    renderHistory();
    DOM.clearHistoryDialog.close();
  });

  // Wipe Players Pool
  DOM.btnCancelClearPlayers.addEventListener('click', () => DOM.clearPlayersDialog.close());
  DOM.btnConfirmClearPlayers.addEventListener('click', () => {
    StorageManager.clearAllPlayers();
    renderRoster();
    DOM.clearPlayersDialog.close();
  });

  // Save Group Name Dialog
  DOM.btnCancelSaveGroup.addEventListener('click', () => DOM.saveGroupDialog.close());
  DOM.btnConfirmSaveGroup.addEventListener('click', () => {
    const groupName = DOM.inputGroupName.value.trim();
    if (!groupName) {
      alert('Please enter a valid group name!');
      return;
    }
    
    const activePlayerNames = StorageManager.getPlayers()
      .filter(p => p.active)
      .map(p => p.name);
      
    StorageManager.saveGroup(groupName, activePlayerNames);
    renderGroups();
    DOM.saveGroupDialog.close();
  });
}

// --- PLAYER POOL CONTROLLERS ---
function handleAddSinglePlayer() {
  const name = DOM.singleNameInput.value.trim();
  if (!name) return;

  const added = StorageManager.addPlayer(name);
  if (!added) {
    alert('This player is already in your roster pool!');
    return;
  }

  DOM.singleNameInput.value = '';
  DOM.singleNameInput.focus();
  renderRoster();
}

function handleBulkImport() {
  const rawText = DOM.bulkNamesInput.value.trim();
  if (!rawText) return;

  // Split on newlines, commas, or semicolons
  const names = rawText
    .split(/[\n,;]+/)
    .map(name => name.trim())
    .filter(Boolean);

  if (names.length === 0) return;

  const added = StorageManager.addBulkPlayers(names);
  DOM.bulkNamesInput.value = '';
  
  renderRoster();
  
  if (added.length > 0) {
    // Alert the user how many were successfully loaded (avoiding duplicates)
    console.log(`Successfully imported ${added.length} players!`);
  }
}

function updateActiveCount() {
  const players = StorageManager.getPlayers();
  const total = players.length;
  const active = players.filter(p => p.active).length;

  DOM.rosterStats.textContent = `${active} / ${total} Selected`;
  DOM.activeCountDisplay.textContent = active;

  // Disable/enable randomizer based on count
  DOM.randomizeBtn.disabled = active < 2;
  DOM.saveGroupTriggerBtn.disabled = active === 0;
}

// --- RENDERING VIEWS ---

// 1. Roster List
function renderRoster() {
  const players = StorageManager.getPlayers();
  DOM.rosterContainer.innerHTML = '';

  if (players.length === 0) {
    DOM.rosterContainer.innerHTML = `
      <div class="empty-state">
        <i class="fa-solid fa-users-slash"></i>
        <p>No players added to the pool yet.</p>
      </div>
    `;
    updateActiveCount();
    return;
  }

  players.forEach(player => {
    const item = document.createElement('div');
    item.className = `roster-item ${player.active ? 'active' : ''}`;
    item.dataset.id = player.id;

    // Checkbox toggle area
    const leftArea = document.createElement('div');
    leftArea.className = 'roster-item-left';
    leftArea.innerHTML = `
      <div class="checkbox-custom"></div>
      <span class="player-name">${escapeHtml(player.name)}</span>
    `;
    leftArea.addEventListener('click', () => {
      StorageManager.togglePlayerActive(player.id);
      renderRoster();
    });

    // Delete button
    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn-delete-player';
    deleteBtn.innerHTML = '<i class="fa-solid fa-trash-can"></i>';
    deleteBtn.title = `Delete ${player.name}`;
    deleteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      StorageManager.deletePlayer(player.id);
      renderRoster();
    });

    item.appendChild(leftArea);
    item.appendChild(deleteBtn);
    DOM.rosterContainer.appendChild(item);
  });

  updateActiveCount();
}

// 2. Groups Tags Drawer
function renderGroups() {
  const groups = StorageManager.getGroups();
  DOM.groupsContainer.innerHTML = '';

  if (groups.length === 0) {
    DOM.groupsContainer.innerHTML = `
      <span style="font-size: 0.85rem; color: var(--text-muted);">No saved groups yet.</span>
    `;
    return;
  }

  groups.forEach(group => {
    const tag = document.createElement('span');
    tag.className = 'group-tag';
    tag.innerHTML = `
      <i class="fa-solid fa-bookmark"></i>
      <span>${escapeHtml(group.name)} (${group.players.length})</span>
    `;
    
    // Clicking the tag loads exactly this group of players as active!
    tag.addEventListener('click', () => {
      // Load group logic:
      // 1. Get all players currently in the pool
      const pool = StorageManager.getPlayers();
      
      // 2. Find which group names are NOT in the pool, and auto-add them
      const missingNames = group.players.filter(name => 
        !pool.some(p => p.name.toLowerCase() === name.toLowerCase())
      );
      
      if (missingNames.length > 0) {
        StorageManager.addBulkPlayers(missingNames);
      }
      
      // 3. Refresh pool states
      const updatedPool = StorageManager.getPlayers();
      
      // 4. Turn active state TRUE for pool players who match this group, and FALSE for others
      updatedPool.forEach(p => {
        const isMatched = group.players.some(gName => gName.toLowerCase() === p.name.toLowerCase());
        p.active = isMatched;
      });
      
      StorageManager.savePlayers(updatedPool);
      renderRoster();
    });

    // Small inner delete tag button
    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn-delete-group';
    deleteBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
    deleteBtn.title = `Delete group ${group.name}`;
    deleteBtn.addEventListener('click', (e) => {
      e.stopPropagation(); // Avoid triggering loading event
      StorageManager.deleteGroup(group.id);
      renderGroups();
    });

    tag.appendChild(deleteBtn);
    DOM.groupsContainer.appendChild(tag);
  });
}

// 3. History Session Cards
function renderHistory() {
  const history = StorageManager.getHistory();
  DOM.historyContainer.innerHTML = '';

  if (history.length === 0) {
    DOM.historyContainer.innerHTML = `
      <div class="empty-state">
        <i class="fa-solid fa-database"></i>
        <p>No logged sessions in this browser yet.</p>
      </div>
    `;
    return;
  }

  history.forEach(session => {
    const card = document.createElement('article');
    card.className = 'history-card';
    card.dataset.id = session.id;

    // Time calculations
    const date = new Date(session.timestamp);
    const dateStr = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    const timeStr = date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

    // Pod layout text preview
    let podsHtml = '';
    session.pods.forEach((pod, index) => {
      const names = pod.map(p => escapeHtml(p.name)).join(', ');
      podsHtml += `
        <div class="history-pod-row">
          <span class="history-pod-num">Pod ${index + 1} (${pod.length}):</span>
          <span class="history-pod-names">${names}</span>
        </div>
      `;
    });

    card.innerHTML = `
      <div class="history-header">
        <div class="history-meta">
          <span class="history-date">${dateStr} - ${timeStr}</span>
          <span class="history-details">${session.totalPlayers} Players • Target Pod Size: ${session.targetSize}</span>
        </div>
        <button type="button" class="btn-delete-player btn-pod-action" style="opacity:1;" title="Delete log" data-action="delete-log">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </div>
      <div class="history-pods-preview">
        ${podsHtml}
      </div>
      <div class="history-actions">
        <button type="button" class="btn btn-secondary btn-sm" style="padding: 0.4rem 0.75rem; font-size: 0.8rem;" data-action="reload-roster">
          <i class="fa-solid fa-rotate"></i> Reload Roster
        </button>
      </div>
    `;

    // Bind reload button
    card.querySelector('[data-action="reload-roster"]').addEventListener('click', () => {
      // Collect names in history session
      const namesToLoad = [];
      session.pods.forEach(pod => {
        pod.forEach(p => namesToLoad.push(p.name));
      });

      // Roster Loading:
      // Ensure everyone is in the master pool, then activate exactly them
      const pool = StorageManager.getPlayers();
      const missing = namesToLoad.filter(name => 
        !pool.some(p => p.name.toLowerCase() === name.toLowerCase())
      );

      if (missing.length > 0) {
        StorageManager.addBulkPlayers(missing);
      }

      const updatedPool = StorageManager.getPlayers();
      updatedPool.forEach(p => {
        const isInSession = namesToLoad.some(name => name.toLowerCase() === p.name.toLowerCase());
        p.active = isInSession;
      });

      StorageManager.savePlayers(updatedPool);
      updateTargetSize(session.targetSize);
      renderRoster();
      
      // Auto scroll to controls so the user can easily hit randomize
      document.getElementById('randomizer-controls').scrollIntoView({ behavior: 'smooth' });
    });

    // Bind delete button
    card.querySelector('[data-action="delete-log"]').addEventListener('click', () => {
      StorageManager.deleteHistorySession(session.id);
      renderHistory();
    });

    DOM.historyContainer.appendChild(card);
  });
}

// --- RANDOMIZER & SHUFFLING PROCESS ---
function triggerRandomizer() {
  const activePlayers = StorageManager.getPlayers().filter(p => p.active);
  if (activePlayers.length < 2) return;

  // Clear swap states
  State.swapCandidate = null;

  // 1. Show shuffling loading overlay
  DOM.shuffleOverlay.style.display = 'flex';

  // 2. Perform shuffles after timer (simulate high-fidelity mathematical calculation)
  setTimeout(() => {
    // Generate pods
    State.activePods = generatePods(activePlayers, State.targetSize);
    
    // Hide overlay
    DOM.shuffleOverlay.style.display = 'none';
    
    // Render the grid
    renderActivePods();
    
    // Enable "Save Session"
    DOM.saveSessionBtn.disabled = false;
    DOM.saveSessionBtn.innerHTML = '<i class="fa-floppy-disk fa-solid"></i> Log Session';
  }, 1000);
}

function handleSaveSession() {
  if (!State.activePods || State.activePods.length === 0) return;

  const session = StorageManager.addHistorySession(State.activePods, State.targetSize);
  if (session) {
    renderHistory();
    DOM.saveSessionBtn.disabled = true;
    DOM.saveSessionBtn.innerHTML = '<i class="fa-solid fa-circle-check"></i> Session Logged';
  }
}

// 4. Generated Active Pods Dashboard Grid
function renderActivePods() {
  DOM.podsGridContainer.innerHTML = '';
  
  const totalPods = State.activePods.length;
  DOM.podsCountIndicator.textContent = `${totalPods} Tables Formed`;

  if (totalPods === 0) {
    DOM.podsGridContainer.innerHTML = `
      <div class="empty-state" style="padding: 4rem 1rem;">
        <i class="fa-solid fa-dice"></i>
        <p style="font-size: 1.1rem; font-weight: 500; margin-top: 0.5rem;">Select active players and hit "Randomize Pods" to begin.</p>
        <p style="font-size: 0.85rem; color: var(--text-muted); margin-top: 0.25rem;">We will automatically balance size splits (e.g. 9 players splits into 3 ideal tables of 3).</p>
      </div>
    `;
    DOM.podsCountIndicator.textContent = '';
    return;
  }

  // Mana colors for table card aesthetics (W, U, B, R, G)
  const themes = ['w-theme', 'u-theme', 'b-theme', 'r-theme', 'g-theme'];

  State.activePods.forEach((pod, podIndex) => {
    const card = document.createElement('div');
    const theme = themes[podIndex % themes.length];
    card.className = `pod-card ${theme}`;
    card.dataset.index = podIndex;

    const header = document.createElement('div');
    header.className = 'pod-header';
    header.innerHTML = `
      <h3 class="pod-number"><i class="fa-solid fa-circle"></i> Table ${podIndex + 1}</h3>
      <span class="pod-size-tag">${pod.length} Players</span>
    `;

    const playersList = document.createElement('div');
    playersList.className = 'pod-players-list';

    pod.forEach((player, playerIndex) => {
      const playerItem = document.createElement('div');
      playerItem.className = 'pod-player-item';
      
      // Highlight if candidate for swapping
      const isCandidate = State.swapCandidate && 
                          State.swapCandidate.podIndex === podIndex && 
                          State.swapCandidate.playerIndex === playerIndex;
                          
      if (isCandidate) {
        playerItem.classList.add('swap-candidate');
      }

      playerItem.innerHTML = `
        <div class="pod-player-item-name">
          <i class="fa-solid fa-shield-halved"></i>
          <span>${escapeHtml(player.name)}</span>
        </div>
      `;

      // Click to Swap Logic
      playerItem.addEventListener('click', () => {
        handlePlayerSwapTrigger(podIndex, playerIndex);
      });

      // Seat Order controls inside player line
      const controls = document.createElement('div');
      controls.className = 'pod-player-controls';
      
      // Small trigger to seat order swap manually
      controls.innerHTML = `
        <button type="button" class="btn-pod-action" title="Click to swap seats"><i class="fa-solid fa-right-left"></i></button>
      `;

      playerItem.appendChild(controls);
      playersList.appendChild(playerItem);
    });

    const footer = document.createElement('div');
    footer.className = 'pod-footer-controls';
    
    const rerollBtn = document.createElement('button');
    rerollBtn.type = 'button';
    rerollBtn.className = 'btn-pod-reroll';
    rerollBtn.innerHTML = '<i class="fa-solid fa-shuffle"></i> Roll Turn Order';
    rerollBtn.addEventListener('click', () => {
      // Shuffle seating turn order for exactly this pod card
      State.activePods[podIndex] = shuffleArray(State.activePods[podIndex]);
      renderActivePods();
      
      // Enable Save Session (since layout modified manually)
      DOM.saveSessionBtn.disabled = false;
      DOM.saveSessionBtn.innerHTML = '<i class="fa-floppy-disk fa-solid"></i> Log Session';
    });

    footer.appendChild(rerollBtn);

    card.appendChild(header);
    card.appendChild(playersList);
    card.appendChild(footer);
    DOM.podsGridContainer.appendChild(card);
  });
}

// --- CLICK TO SWAP CONTROLLER ---
function handlePlayerSwapTrigger(podIndex, playerIndex) {
  if (!State.swapCandidate) {
    // 1. First selection: store as swap candidate
    State.swapCandidate = { podIndex, playerIndex };
    renderActivePods(); // Re-render to show highlighting
  } else {
    // 2. Second selection
    const first = State.swapCandidate;
    
    // If clicking same player, deselect them
    if (first.podIndex === podIndex && first.playerIndex === playerIndex) {
      State.swapCandidate = null;
      renderActivePods();
      return;
    }

    // Otherwise, perform swap
    const playerA = State.activePods[first.podIndex][first.playerIndex];
    const playerB = State.activePods[podIndex][playerIndex];

    // Swap in array
    State.activePods[first.podIndex][first.playerIndex] = playerB;
    State.activePods[podIndex][playerIndex] = playerA;

    // Reset selection
    State.swapCandidate = null;
    
    // Re-render
    renderActivePods();

    // Re-enable save button because pods have changed!
    DOM.saveSessionBtn.disabled = false;
    DOM.saveSessionBtn.innerHTML = '<i class="fa-floppy-disk fa-solid"></i> Log Session';
  }
}

// --- UTILITY HELPER FUNCTIONS ---
function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
