/**
 * Storage Manager for MTG Pod Randomizer
 * Manages local persistence for players, custom playgroups, and session histories.
 */

const STORAGE_KEYS = {
  PLAYERS: 'mtg_pod_players',
  GROUPS: 'mtg_pod_groups',
  HISTORY: 'mtg_pod_history',
  SETTINGS: 'mtg_pod_settings'
};

export const StorageManager = {
  // --- SETTINGS STORAGE ---
  getSettings() {
    try {
      const defaultSettings = { targetSize: 4 };
      const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      return raw ? { ...defaultSettings, ...JSON.parse(raw) } : defaultSettings;
    } catch (e) {
      console.error('Failed to read settings from storage', e);
      return { targetSize: 4 };
    }
  },

  saveSettings(settings) {
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    } catch (e) {
      console.error('Failed to save settings to storage', e);
    }
  },

  // --- PLAYERS (MASTER POOL) STORAGE ---
  getPlayers() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.PLAYERS);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      console.error('Failed to read players from storage', e);
      return [];
    }
  },

  savePlayers(players) {
    try {
      localStorage.setItem(STORAGE_KEYS.PLAYERS, JSON.stringify(players));
    } catch (e) {
      console.error('Failed to save players to storage', e);
    }
  },

  addPlayer(name) {
    const trimmed = name.trim();
    if (!trimmed) return null;

    const players = this.getPlayers();
    
    // Prevent exact duplicates in the roster
    const exists = players.some(p => p.name.toLowerCase() === trimmed.toLowerCase());
    if (exists) return null;

    const newPlayer = {
      id: 'player_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
      name: trimmed,
      active: true // Active by default when added
    };

    players.push(newPlayer);
    this.savePlayers(players);
    return newPlayer;
  },

  addBulkPlayers(namesArray) {
    const players = this.getPlayers();
    const added = [];

    namesArray.forEach(name => {
      const trimmed = name.trim();
      if (!trimmed) return;

      const exists = players.some(p => p.name.toLowerCase() === trimmed.toLowerCase());
      if (!exists) {
        const newPlayer = {
          id: 'player_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
          name: trimmed,
          active: true
        };
        players.push(newPlayer);
        added.push(newPlayer);
      }
    });

    this.savePlayers(players);
    return added;
  },

  togglePlayerActive(id) {
    const players = this.getPlayers();
    const player = players.find(p => p.id === id);
    if (player) {
      player.active = !player.active;
      this.savePlayers(players);
    }
    return players;
  },

  setAllPlayersActive(activeState) {
    const players = this.getPlayers();
    players.forEach(p => p.active = activeState);
    this.savePlayers(players);
    return players;
  },

  deletePlayer(id) {
    const players = this.getPlayers();
    const filtered = players.filter(p => p.id !== id);
    this.savePlayers(filtered);
    return filtered;
  },

  clearAllPlayers() {
    this.savePlayers([]);
    return [];
  },

  // --- GROUPS (CUSTOM BUNDLES) STORAGE ---
  getGroups() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.GROUPS);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      console.error('Failed to read groups from storage', e);
      return [];
    }
  },

  saveGroups(groups) {
    try {
      localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(groups));
    } catch (e) {
      console.error('Failed to save groups to storage', e);
    }
  },

  saveGroup(groupName, playerNames) {
    const trimmedName = groupName.trim();
    if (!trimmedName || !playerNames.length) return null;

    const groups = this.getGroups();
    
    // Remove group if it already exists to overwrite
    const filteredGroups = groups.filter(g => g.name.toLowerCase() !== trimmedName.toLowerCase());
    
    const newGroup = {
      id: 'group_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
      name: trimmedName,
      players: playerNames.map(name => name.trim()).filter(Boolean)
    };

    filteredGroups.push(newGroup);
    this.saveGroups(filteredGroups);
    return newGroup;
  },

  deleteGroup(id) {
    const groups = this.getGroups();
    const filtered = groups.filter(g => g.id !== id);
    this.saveGroups(filtered);
    return filtered;
  },

  // --- SESSION HISTORY STORAGE ---
  getHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.HISTORY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      console.error('Failed to read session history from storage', e);
      return [];
    }
  },

  saveHistory(history) {
    try {
      localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(history));
    } catch (e) {
      console.error('Failed to save session history to storage', e);
    }
  },

  addHistorySession(pods, targetSize) {
    if (!pods || !pods.length) return null;

    const history = this.getHistory();
    
    const totalPlayers = pods.reduce((acc, pod) => acc + pod.length, 0);
    
    const newSession = {
      id: 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
      timestamp: new Date().toISOString(),
      targetSize,
      totalPlayers,
      pods: pods.map(pod => pod.map(p => ({ id: p.id, name: p.name })))
    };

    // Prepend to show latest first
    history.unshift(newSession);
    this.saveHistory(history);
    return newSession;
  },

  deleteHistorySession(id) {
    const history = this.getHistory();
    const filtered = history.filter(h => h.id !== id);
    this.saveHistory(filtered);
    return filtered;
  },

  clearHistory() {
    this.saveHistory([]);
    return [];
  }
};
