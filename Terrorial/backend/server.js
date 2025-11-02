/**
 * Territorial.io Clone - Backend Server
 * Handles multiplayer game logic, real-time communication via Socket.io
 */

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const cors = require('cors');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

// Game Configuration
const CONFIG = {
    MAP_WIDTH: 100,
    MAP_HEIGHT: 60,
    TICK_RATE: 100, // ms between game updates
    EXPANSION_RATE: 0.5, // cells per tick
    MAX_PLAYERS: 20,
    COLORS: [
        '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7',
        '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9',
        '#F8B500', '#00CED1', '#FF69B4', '#32CD32', '#FF4500',
        '#9370DB', '#20B2AA', '#FFD700', '#FF6347', '#7B68EE'
    ]
};

// Game State
let gameState = {
    map: [],
    players: {},
    gameStarted: false,
    tickInterval: null
};

// Initialize the map
function initializeMap() {
    gameState.map = [];
    for (let y = 0; y < CONFIG.MAP_HEIGHT; y++) {
        gameState.map[y] = [];
        for (let x = 0; x < CONFIG.MAP_WIDTH; x++) {
            gameState.map[y][x] = {
                owner: null,
                troops: 1,
                terrain: Math.random() > 0.85 ? 'mountain' : 'land'
            };
        }
    }
}

// Get a random spawn position
function getSpawnPosition() {
    const margin = 5;
    let attempts = 0;
    while (attempts < 100) {
        const x = margin + Math.floor(Math.random() * (CONFIG.MAP_WIDTH - margin * 2));
        const y = margin + Math.floor(Math.random() * (CONFIG.MAP_HEIGHT - margin * 2));
        
        // Check if area is clear
        let clear = true;
        for (let dy = -3; dy <= 3 && clear; dy++) {
            for (let dx = -3; dx <= 3 && clear; dx++) {
                const nx = x + dx;
                const ny = y + dy;
                if (nx >= 0 && nx < CONFIG.MAP_WIDTH && ny >= 0 && ny < CONFIG.MAP_HEIGHT) {
                    if (gameState.map[ny][nx].owner !== null || gameState.map[ny][nx].terrain === 'mountain') {
                        clear = false;
                    }
                }
            }
        }
        
        if (clear) return { x, y };
        attempts++;
    }
    return { x: Math.floor(CONFIG.MAP_WIDTH / 2), y: Math.floor(CONFIG.MAP_HEIGHT / 2) };
}

// Get available color
function getAvailableColor() {
    const usedColors = Object.values(gameState.players).map(p => p.color);
    for (const color of CONFIG.COLORS) {
        if (!usedColors.includes(color)) return color;
    }
    return CONFIG.COLORS[Math.floor(Math.random() * CONFIG.COLORS.length)];
}

// Spawn player on map
function spawnPlayer(playerId) {
    const player = gameState.players[playerId];
    if (!player) return;
    
    const spawn = getSpawnPosition();
    
    // Create initial territory (3x3)
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            const nx = spawn.x + dx;
            const ny = spawn.y + dy;
            if (nx >= 0 && nx < CONFIG.MAP_WIDTH && ny >= 0 && ny < CONFIG.MAP_HEIGHT) {
                if (gameState.map[ny][nx].terrain !== 'mountain') {
                    gameState.map[ny][nx].owner = playerId;
                    gameState.map[ny][nx].troops = 10;
                }
            }
        }
    }
    
    player.spawnX = spawn.x;
    player.spawnY = spawn.y;
    player.territory = 9;
    player.totalTroops = 90;
}

// Calculate player statistics
function calculatePlayerStats() {
    // Reset stats
    for (const playerId in gameState.players) {
        gameState.players[playerId].territory = 0;
        gameState.players[playerId].totalTroops = 0;
    }
    
    // Count from map
    for (let y = 0; y < CONFIG.MAP_HEIGHT; y++) {
        for (let x = 0; x < CONFIG.MAP_WIDTH; x++) {
            const cell = gameState.map[y][x];
            if (cell.owner && gameState.players[cell.owner]) {
                gameState.players[cell.owner].territory++;
                gameState.players[cell.owner].totalTroops += cell.troops;
            }
        }
    }
}

// Game tick - process expansions
function gameTick() {
    const expansions = [];
    
    // For each player, expand from their territory
    for (const playerId in gameState.players) {
        const player = gameState.players[playerId];
        if (!player.targetX || !player.targetY) continue;
        
        // Find cells on the border of player's territory
        const borderCells = [];
        for (let y = 0; y < CONFIG.MAP_HEIGHT; y++) {
            for (let x = 0; x < CONFIG.MAP_WIDTH; x++) {
                if (gameState.map[y][x].owner === playerId) {
                    // Check if this cell is on the border
                    const neighbors = getNeighbors(x, y);
                    for (const neighbor of neighbors) {
                        if (gameState.map[neighbor.y][neighbor.x].owner !== playerId &&
                            gameState.map[neighbor.y][neighbor.x].terrain !== 'mountain') {
                            borderCells.push({ x, y, neighbor });
                        }
                    }
                }
            }
        }
        
        // Sort border cells by distance to target
        borderCells.sort((a, b) => {
            const distA = Math.hypot(a.neighbor.x - player.targetX, a.neighbor.y - player.targetY);
            const distB = Math.hypot(b.neighbor.x - player.targetX, b.neighbor.y - player.targetY);
            return distA - distB;
        });
        
        // Expand to closest cells towards target
        const expansionCount = Math.min(Math.ceil(player.territory * 0.1), 5);
        const expandedThisTick = new Set();
        
        for (let i = 0; i < Math.min(expansionCount, borderCells.length); i++) {
            const borderCell = borderCells[i];
            const targetCell = gameState.map[borderCell.neighbor.y][borderCell.neighbor.x];
            const sourceCell = gameState.map[borderCell.y][borderCell.x];
            
            const key = `${borderCell.neighbor.x},${borderCell.neighbor.y}`;
            if (expandedThisTick.has(key)) continue;
            expandedThisTick.add(key);
            
            if (sourceCell.troops > 2) {
                const attackPower = Math.floor(sourceCell.troops * 0.5);
                sourceCell.troops -= attackPower;
                
                if (targetCell.owner === null) {
                    // Capture neutral cell
                    targetCell.owner = playerId;
                    targetCell.troops = attackPower;
                    expansions.push({
                        x: borderCell.neighbor.x,
                        y: borderCell.neighbor.y,
                        owner: playerId
                    });
                } else if (targetCell.owner !== playerId) {
                    // Attack enemy cell
                    targetCell.troops -= attackPower;
                    if (targetCell.troops <= 0) {
                        const oldOwner = targetCell.owner;
                        targetCell.owner = playerId;
                        targetCell.troops = Math.abs(targetCell.troops) + 1;
                        expansions.push({
                            x: borderCell.neighbor.x,
                            y: borderCell.neighbor.y,
                            owner: playerId,
                            oldOwner
                        });
                    }
                }
            }
        }
    }
    
    // Generate troops for all cells
    for (let y = 0; y < CONFIG.MAP_HEIGHT; y++) {
        for (let x = 0; x < CONFIG.MAP_WIDTH; x++) {
            const cell = gameState.map[y][x];
            if (cell.owner && cell.troops < 100) {
                cell.troops += 0.1;
            }
        }
    }
    
    // Calculate stats
    calculatePlayerStats();
    
    // Check for eliminated players
    for (const playerId in gameState.players) {
        if (gameState.players[playerId].territory === 0) {
            // Player eliminated - respawn or remove
            io.to(playerId).emit('eliminated');
        }
    }
    
    // Broadcast game state
    io.emit('gameState', getPublicGameState());
}

// Get neighbors of a cell
function getNeighbors(x, y) {
    const neighbors = [];
    const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    
    for (const [dx, dy] of directions) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < CONFIG.MAP_WIDTH && ny >= 0 && ny < CONFIG.MAP_HEIGHT) {
            neighbors.push({ x: nx, y: ny });
        }
    }
    
    return neighbors;
}

// Get public game state (optimized for network)
function getPublicGameState() {
    const mapData = [];
    for (let y = 0; y < CONFIG.MAP_HEIGHT; y++) {
        mapData[y] = [];
        for (let x = 0; x < CONFIG.MAP_WIDTH; x++) {
            const cell = gameState.map[y][x];
            mapData[y][x] = {
                o: cell.owner,
                t: Math.floor(cell.troops),
                r: cell.terrain === 'mountain' ? 1 : 0
            };
        }
    }
    
    const players = {};
    for (const playerId in gameState.players) {
        const p = gameState.players[playerId];
        players[playerId] = {
            name: p.name,
            color: p.color,
            territory: p.territory,
            troops: Math.floor(p.totalTroops)
        };
    }
    
    return {
        map: mapData,
        players,
        config: {
            width: CONFIG.MAP_WIDTH,
            height: CONFIG.MAP_HEIGHT
        }
    };
}

// Start game loop
function startGameLoop() {
    if (gameState.tickInterval) return;
    
    gameState.tickInterval = setInterval(() => {
        gameTick();
    }, CONFIG.TICK_RATE);
    
    gameState.gameStarted = true;
    console.log('Game loop started');
}

// Stop game loop
function stopGameLoop() {
    if (gameState.tickInterval) {
        clearInterval(gameState.tickInterval);
        gameState.tickInterval = null;
    }
    gameState.gameStarted = false;
}

// Socket.io connection handling
io.on('connection', (socket) => {
    console.log(`Player connected: ${socket.id}`);
    
    // Send current game state
    socket.emit('gameState', getPublicGameState());
    socket.emit('config', CONFIG);
    
    // Player joins the game
    socket.on('join', (data) => {
        const playerName = data.name?.substring(0, 20) || `Player ${Object.keys(gameState.players).length + 1}`;
        
        if (Object.keys(gameState.players).length >= CONFIG.MAX_PLAYERS) {
            socket.emit('error', { message: 'Game is full' });
            return;
        }
        
        // Create player
        gameState.players[socket.id] = {
            id: socket.id,
            name: playerName,
            color: getAvailableColor(),
            territory: 0,
            totalTroops: 0,
            targetX: null,
            targetY: null,
            joinedAt: Date.now()
        };
        
        // Spawn player on map
        spawnPlayer(socket.id);
        
        // Notify player
        socket.emit('joined', {
            playerId: socket.id,
            player: gameState.players[socket.id]
        });
        
        // Notify all players
        io.emit('playerJoined', {
            playerId: socket.id,
            player: gameState.players[socket.id]
        });
        
        // Start game if first player
        if (!gameState.gameStarted) {
            startGameLoop();
        }
        
        console.log(`Player joined: ${playerName} (${socket.id})`);
    });
    
    // Player sets target for expansion
    socket.on('setTarget', (data) => {
        const player = gameState.players[socket.id];
        if (!player) return;
        
        const x = Math.max(0, Math.min(CONFIG.MAP_WIDTH - 1, Math.floor(data.x)));
        const y = Math.max(0, Math.min(CONFIG.MAP_HEIGHT - 1, Math.floor(data.y)));
        
        player.targetX = x;
        player.targetY = y;
    });
    
    // Player requests respawn
    socket.on('respawn', () => {
        const player = gameState.players[socket.id];
        if (!player) return;
        
        // Clear old territory
        for (let y = 0; y < CONFIG.MAP_HEIGHT; y++) {
            for (let x = 0; x < CONFIG.MAP_WIDTH; x++) {
                if (gameState.map[y][x].owner === socket.id) {
                    gameState.map[y][x].owner = null;
                    gameState.map[y][x].troops = 1;
                }
            }
        }
        
        // Respawn
        spawnPlayer(socket.id);
        
        socket.emit('respawned', {
            player: gameState.players[socket.id]
        });
    });
    
    // Player disconnects
    socket.on('disconnect', () => {
        const player = gameState.players[socket.id];
        if (player) {
            // Clear player's territory
            for (let y = 0; y < CONFIG.MAP_HEIGHT; y++) {
                for (let x = 0; x < CONFIG.MAP_WIDTH; x++) {
                    if (gameState.map[y][x].owner === socket.id) {
                        gameState.map[y][x].owner = null;
                        gameState.map[y][x].troops = 1;
                    }
                }
            }
            
            delete gameState.players[socket.id];
            
            io.emit('playerLeft', { playerId: socket.id });
            
            console.log(`Player disconnected: ${player.name} (${socket.id})`);
        }
        
        // Stop game if no players
        if (Object.keys(gameState.players).length === 0) {
            stopGameLoop();
            initializeMap(); // Reset map
        }
    });
    
    // Chat message
    socket.on('chat', (data) => {
        const player = gameState.players[socket.id];
        if (!player) return;
        
        const message = data.message?.substring(0, 200);
        if (!message) return;
        
        io.emit('chat', {
            playerId: socket.id,
            playerName: player.name,
            message
        });
    });
});

// API Routes
app.get('/api/status', (req, res) => {
    res.json({
        players: Object.keys(gameState.players).length,
        maxPlayers: CONFIG.MAX_PLAYERS,
        gameStarted: gameState.gameStarted
    });
});

app.get('/api/leaderboard', (req, res) => {
    const leaderboard = Object.values(gameState.players)
        .map(p => ({
            name: p.name,
            territory: p.territory,
            troops: Math.floor(p.totalTroops)
        }))
        .sort((a, b) => b.territory - a.territory);
    
    res.json(leaderboard);
});

// Initialize and start server
initializeMap();

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`
╔═══════════════════════════════════════════════════════════╗
║                    TERRITORIAL.IO CLONE                    ║
║                                                           ║
║   Server running on http://localhost:${PORT}                  ║
║   Ready for players!                                      ║
╚═══════════════════════════════════════════════════════════╝
    `);
});

module.exports = { app, server, io };
