/**
 * Game Class - Main game logic
 */
class Game {
    constructor() {
        this.socket = null;
        this.renderer = null;
        this.gameState = null;
        this.players = {};
        this.myPlayerId = null;
        this.myPlayer = null;
        
        // Input state
        this.targetX = null;
        this.targetY = null;
        this.keys = {};
        this.isDragging = false;
        this.lastMousePos = { x: 0, y: 0 };
        
        // Game loop
        this.lastUpdate = 0;
        this.isRunning = false;
    }
    
    // Initialize the game
    init() {
        // Get canvas elements
        const canvas = document.getElementById('gameCanvas');
        const miniMapCanvas = document.getElementById('miniMap');
        
        this.renderer = new Renderer(canvas, miniMapCanvas);
        
        // Setup input handlers
        this.setupInputHandlers();
        
        // Connect to server
        this.connect();
    }
    
    // Connect to game server
    connect() {
        this.showLoading(true);
        
        this.socket = io(CONFIG.SERVER_URL, {
            transports: ['websocket', 'polling']
        });
        
        // Connection events
        this.socket.on('connect', () => {
            console.log('Connected to server');
            this.updateServerStatus(true);
            this.showLoading(false);
        });
        
        this.socket.on('disconnect', () => {
            console.log('Disconnected from server');
            this.updateServerStatus(false);
        });
        
        this.socket.on('connect_error', (error) => {
            console.error('Connection error:', error);
            this.updateServerStatus(false);
            this.showLoading(false);
        });
        
        // Game events
        this.socket.on('config', (config) => {
            if (config.MAP_WIDTH && config.MAP_HEIGHT) {
                this.renderer.setMapSize(config.MAP_WIDTH, config.MAP_HEIGHT);
            }
        });
        
        this.socket.on('gameState', (state) => {
            this.handleGameState(state);
        });
        
        this.socket.on('joined', (data) => {
            this.myPlayerId = data.playerId;
            this.myPlayer = data.player;
            this.showGame();
            
            // Center camera on spawn
            if (this.myPlayer.spawnX && this.myPlayer.spawnY) {
                this.renderer.centerOn(this.myPlayer.spawnX, this.myPlayer.spawnY);
            }
            
            // Update UI
            this.updatePlayerInfo();
        });
        
        this.socket.on('playerJoined', (data) => {
            this.players[data.playerId] = data.player;
            this.addChatMessage(`${data.player.name} joined the game`, 'system');
        });
        
        this.socket.on('playerLeft', (data) => {
            const player = this.players[data.playerId];
            if (player) {
                this.addChatMessage(`${player.name} left the game`, 'system');
                delete this.players[data.playerId];
            }
        });
        
        this.socket.on('eliminated', () => {
            this.showEliminatedModal();
        });
        
        this.socket.on('respawned', (data) => {
            this.myPlayer = data.player;
            this.hideEliminatedModal();
            
            if (this.myPlayer.spawnX && this.myPlayer.spawnY) {
                this.renderer.centerOn(this.myPlayer.spawnX, this.myPlayer.spawnY);
            }
        });
        
        this.socket.on('chat', (data) => {
            this.addChatMessage(`${data.playerName}: ${data.message}`, 'player', data.playerId);
        });
        
        this.socket.on('error', (data) => {
            alert(data.message);
        });
    }
    
    // Handle incoming game state
    handleGameState(state) {
        const prevState = this.gameState;
        this.gameState = state;
        
        if (state.players) {
            this.players = state.players;
        }
        
        if (state.config) {
            this.renderer.setMapSize(state.config.width, state.config.height);
        }
        
        // Update my player reference
        if (this.myPlayerId && this.players[this.myPlayerId]) {
            this.myPlayer = this.players[this.myPlayerId];
            this.updatePlayerInfo();
        }
        
        // Update leaderboard
        this.updateLeaderboard();
        
        // Detect cell changes for animation
        if (prevState && prevState.map) {
            for (let y = 0; y < state.map.length; y++) {
                for (let x = 0; x < state.map[y].length; x++) {
                    const oldCell = prevState.map[y]?.[x];
                    const newCell = state.map[y][x];
                    
                    if (oldCell && oldCell.o !== newCell.o) {
                        let fromColor = CONFIG.COLORS.NEUTRAL;
                        if (oldCell.o && this.players[oldCell.o]) {
                            fromColor = this.players[oldCell.o].color;
                        }
                        this.renderer.animateCell(x, y, fromColor);
                    }
                }
            }
        }
    }
    
    // Join the game
    joinGame(playerName) {
        if (!this.socket || !this.socket.connected) {
            alert('Not connected to server. Please wait...');
            return;
        }
        
        this.socket.emit('join', { name: playerName || 'Anonymous' });
    }
    
    // Set expansion target
    setTarget(x, y) {
        if (!this.gameState || !this.gameState.map) return;
        if (x < 0 || x >= this.renderer.mapWidth || y < 0 || y >= this.renderer.mapHeight) return;
        
        this.targetX = x;
        this.targetY = y;
        
        this.socket.emit('setTarget', { x, y });
    }
    
    // Request respawn
    respawn() {
        this.socket.emit('respawn');
    }
    
    // Send chat message
    sendChat(message) {
        if (!message.trim()) return;
        this.socket.emit('chat', { message });
    }
    
    // Setup input handlers
    setupInputHandlers() {
        const canvas = this.renderer.canvas;
        
        // Mouse/Touch events
        canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        canvas.addEventListener('mouseup', (e) => this.handleMouseUp(e));
        canvas.addEventListener('wheel', (e) => this.handleWheel(e));
        canvas.addEventListener('contextmenu', (e) => e.preventDefault());
        
        // Touch events
        canvas.addEventListener('touchstart', (e) => this.handleTouchStart(e));
        canvas.addEventListener('touchmove', (e) => this.handleTouchMove(e));
        canvas.addEventListener('touchend', (e) => this.handleTouchEnd(e));
        
        // Keyboard events
        document.addEventListener('keydown', (e) => this.handleKeyDown(e));
        document.addEventListener('keyup', (e) => this.handleKeyUp(e));
        
        // Mini map click
        document.getElementById('miniMap').addEventListener('click', (e) => {
            const rect = e.target.getBoundingClientRect();
            const x = (e.clientX - rect.left) / CONFIG.MINIMAP_SCALE;
            const y = (e.clientY - rect.top) / CONFIG.MINIMAP_SCALE;
            this.renderer.centerOn(x, y);
        });
        
        // Zoom buttons
        document.getElementById('zoomIn').addEventListener('click', () => {
            this.renderer.zoom(CONFIG.ZOOM_SPEED * 3);
        });
        
        document.getElementById('zoomOut').addEventListener('click', () => {
            this.renderer.zoom(-CONFIG.ZOOM_SPEED * 3);
        });
        
        document.getElementById('centerView').addEventListener('click', () => {
            if (this.myPlayer && this.myPlayer.spawnX) {
                this.renderer.centerOn(this.myPlayer.spawnX, this.myPlayer.spawnY);
            }
        });
        
        // Chat input
        const chatInput = document.getElementById('chatInput');
        chatInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.sendChat(chatInput.value);
                chatInput.value = '';
                chatInput.blur();
            }
        });
    }
    
    handleMouseDown(e) {
        if (e.button === 0) { // Left click
            const mapPos = this.renderer.screenToMap(e.clientX, e.clientY);
            this.setTarget(mapPos.x, mapPos.y);
        } else if (e.button === 2) { // Right click - start drag
            this.isDragging = true;
            this.lastMousePos = { x: e.clientX, y: e.clientY };
        }
    }
    
    handleMouseMove(e) {
        if (this.isDragging) {
            const dx = this.lastMousePos.x - e.clientX;
            const dy = this.lastMousePos.y - e.clientY;
            this.renderer.pan(dx, dy);
            this.lastMousePos = { x: e.clientX, y: e.clientY };
        }
    }
    
    handleMouseUp(e) {
        this.isDragging = false;
    }
    
    handleWheel(e) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -CONFIG.ZOOM_SPEED : CONFIG.ZOOM_SPEED;
        this.renderer.zoom(delta, e.clientX, e.clientY);
    }
    
    handleTouchStart(e) {
        if (e.touches.length === 1) {
            const touch = e.touches[0];
            const mapPos = this.renderer.screenToMap(touch.clientX, touch.clientY);
            this.setTarget(mapPos.x, mapPos.y);
            this.lastMousePos = { x: touch.clientX, y: touch.clientY };
        }
    }
    
    handleTouchMove(e) {
        e.preventDefault();
        if (e.touches.length === 1) {
            const touch = e.touches[0];
            const dx = this.lastMousePos.x - touch.clientX;
            const dy = this.lastMousePos.y - touch.clientY;
            this.renderer.pan(dx * 0.5, dy * 0.5);
            this.lastMousePos = { x: touch.clientX, y: touch.clientY };
        }
    }
    
    handleTouchEnd(e) {
        // Touch end handling
    }
    
    handleKeyDown(e) {
        // Ignore if typing in chat
        if (document.activeElement.id === 'chatInput') return;
        
        this.keys[e.key.toLowerCase()] = true;
        
        // Focus chat on Enter
        if (e.key === 'Enter') {
            document.getElementById('chatInput').focus();
        }
    }
    
    handleKeyUp(e) {
        this.keys[e.key.toLowerCase()] = false;
    }
    
    // Process keyboard input
    processInput() {
        // WASD / Arrow keys for panning
        if (this.keys['w'] || this.keys['arrowup']) {
            this.renderer.pan(0, -CONFIG.PAN_SPEED);
        }
        if (this.keys['s'] || this.keys['arrowdown']) {
            this.renderer.pan(0, CONFIG.PAN_SPEED);
        }
        if (this.keys['a'] || this.keys['arrowleft']) {
            this.renderer.pan(-CONFIG.PAN_SPEED, 0);
        }
        if (this.keys['d'] || this.keys['arrowright']) {
            this.renderer.pan(CONFIG.PAN_SPEED, 0);
        }
        
        // Zoom with +/-
        if (this.keys['+'] || this.keys['=']) {
            this.renderer.zoom(CONFIG.ZOOM_SPEED);
        }
        if (this.keys['-']) {
            this.renderer.zoom(-CONFIG.ZOOM_SPEED);
        }
    }
    
    // Game loop
    gameLoop(timestamp) {
        if (!this.isRunning) return;
        
        // Process input
        this.processInput();
        
        // Render
        this.renderer.render(this.gameState, this.players, this.myPlayerId, this.targetX, this.targetY);
        
        // Continue loop
        requestAnimationFrame((ts) => this.gameLoop(ts));
    }
    
    // Start game loop
    start() {
        this.isRunning = true;
        requestAnimationFrame((ts) => this.gameLoop(ts));
    }
    
    // Stop game loop
    stop() {
        this.isRunning = false;
    }
    
    // UI Methods
    showLoading(show) {
        document.getElementById('loadingOverlay').classList.toggle('hidden', !show);
    }
    
    updateServerStatus(connected) {
        const statusDot = document.querySelector('.status-dot');
        const statusText = document.getElementById('serverStatus');
        
        if (connected) {
            statusDot.classList.add('connected');
            statusText.textContent = 'Server Online';
        } else {
            statusDot.classList.remove('connected');
            statusText.textContent = 'Connecting...';
        }
    }
    
    showGame() {
        document.getElementById('menu').classList.add('hidden');
        document.getElementById('game').classList.remove('hidden');
        this.start();
    }
    
    showMenu() {
        document.getElementById('game').classList.add('hidden');
        document.getElementById('menu').classList.remove('hidden');
        this.stop();
    }
    
    showEliminatedModal() {
        document.getElementById('eliminatedModal').classList.remove('hidden');
    }
    
    hideEliminatedModal() {
        document.getElementById('eliminatedModal').classList.add('hidden');
    }
    
    updatePlayerInfo() {
        if (!this.myPlayer) return;
        
        document.getElementById('myColor').style.backgroundColor = this.myPlayer.color;
        document.getElementById('myName').textContent = this.myPlayer.name;
        document.getElementById('myTerritory').textContent = this.myPlayer.territory || 0;
        document.getElementById('myTroops').textContent = this.myPlayer.troops || 0;
    }
    
    updateLeaderboard() {
        const list = document.getElementById('leaderboardList');
        const sortedPlayers = Object.entries(this.players)
            .map(([id, player]) => ({ id, ...player }))
            .sort((a, b) => (b.territory || 0) - (a.territory || 0))
            .slice(0, 10);
        
        list.innerHTML = sortedPlayers.map((player, index) => `
            <div class="leaderboard-item ${player.id === this.myPlayerId ? 'me' : ''}">
                <span class="leaderboard-rank">${index + 1}</span>
                <div class="leaderboard-color" style="background: ${player.color}"></div>
                <span class="leaderboard-name">${this.escapeHtml(player.name)}</span>
                <span class="leaderboard-score">${player.territory || 0}</span>
            </div>
        `).join('');
    }
    
    addChatMessage(message, type, playerId) {
        const messages = document.getElementById('chatMessages');
        const div = document.createElement('div');
        div.className = 'chat-message';
        
        if (type === 'system') {
            div.innerHTML = `<span style="color: #888">${this.escapeHtml(message)}</span>`;
        } else {
            const player = this.players[playerId];
            const color = player ? player.color : '#fff';
            const parts = message.split(': ');
            div.innerHTML = `<span class="name" style="color: ${color}">${this.escapeHtml(parts[0])}:</span> ${this.escapeHtml(parts.slice(1).join(': '))}`;
        }
        
        messages.appendChild(div);
        messages.scrollTop = messages.scrollHeight;
        
        // Limit messages
        while (messages.children.length > 50) {
            messages.removeChild(messages.firstChild);
        }
    }
    
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// Export for use in main.js
window.Game = Game;
