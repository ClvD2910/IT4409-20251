/**
 * Game Renderer - Handles all canvas drawing
 */
class Renderer {
    constructor(canvas, miniMapCanvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.miniMapCanvas = miniMapCanvas;
        this.miniMapCtx = miniMapCanvas.getContext('2d');
        
        // View state
        this.camera = {
            x: 0,
            y: 0,
            zoom: 1
        };
        
        // Map dimensions (will be set from server)
        this.mapWidth = 100;
        this.mapHeight = 60;
        
        // Animation
        this.animatedCells = new Map();
        
        // Resize handler
        this.resize();
        window.addEventListener('resize', () => this.resize());
    }
    
    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }
    
    setMapSize(width, height) {
        this.mapWidth = width;
        this.mapHeight = height;
        
        // Update mini map size
        this.miniMapCanvas.width = width * CONFIG.MINIMAP_SCALE;
        this.miniMapCanvas.height = height * CONFIG.MINIMAP_SCALE;
    }
    
    // Convert screen coordinates to map coordinates
    screenToMap(screenX, screenY) {
        const mapX = (screenX - this.canvas.width / 2) / (CONFIG.CELL_SIZE * this.camera.zoom) + this.camera.x;
        const mapY = (screenY - this.canvas.height / 2) / (CONFIG.CELL_SIZE * this.camera.zoom) + this.camera.y;
        return { x: Math.floor(mapX), y: Math.floor(mapY) };
    }
    
    // Convert map coordinates to screen coordinates
    mapToScreen(mapX, mapY) {
        const screenX = (mapX - this.camera.x) * CONFIG.CELL_SIZE * this.camera.zoom + this.canvas.width / 2;
        const screenY = (mapY - this.camera.y) * CONFIG.CELL_SIZE * this.camera.zoom + this.canvas.height / 2;
        return { x: screenX, y: screenY };
    }
    
    // Center camera on position
    centerOn(x, y) {
        this.camera.x = x;
        this.camera.y = y;
    }
    
    // Pan camera
    pan(dx, dy) {
        this.camera.x += dx / this.camera.zoom;
        this.camera.y += dy / this.camera.zoom;
        
        // Clamp to map bounds
        this.camera.x = Math.max(0, Math.min(this.mapWidth, this.camera.x));
        this.camera.y = Math.max(0, Math.min(this.mapHeight, this.camera.y));
    }
    
    // Zoom camera
    zoom(delta, centerX, centerY) {
        const oldZoom = this.camera.zoom;
        this.camera.zoom = Math.max(CONFIG.MIN_ZOOM, Math.min(CONFIG.MAX_ZOOM, this.camera.zoom + delta));
        
        // Zoom towards mouse position
        if (centerX !== undefined && centerY !== undefined) {
            const zoomFactor = this.camera.zoom / oldZoom;
            const mapPos = this.screenToMap(centerX, centerY);
            this.camera.x = mapPos.x - (mapPos.x - this.camera.x) * zoomFactor;
            this.camera.y = mapPos.y - (mapPos.y - this.camera.y) * zoomFactor;
        }
    }
    
    // Main render function
    render(gameState, players, myPlayerId, targetX, targetY) {
        if (!gameState || !gameState.map) return;
        
        const ctx = this.ctx;
        const map = gameState.map;
        
        // Clear canvas
        ctx.fillStyle = '#0d1520';
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Calculate visible cells
        const cellSize = CONFIG.CELL_SIZE * this.camera.zoom;
        const startX = Math.max(0, Math.floor(this.camera.x - this.canvas.width / 2 / cellSize) - 1);
        const startY = Math.max(0, Math.floor(this.camera.y - this.canvas.height / 2 / cellSize) - 1);
        const endX = Math.min(this.mapWidth, Math.ceil(this.camera.x + this.canvas.width / 2 / cellSize) + 1);
        const endY = Math.min(this.mapHeight, Math.ceil(this.camera.y + this.canvas.height / 2 / cellSize) + 1);
        
        // Draw cells
        for (let y = startY; y < endY; y++) {
            for (let x = startX; x < endX; x++) {
                if (!map[y] || !map[y][x]) continue;
                
                const cell = map[y][x];
                const screenPos = this.mapToScreen(x, y);
                
                // Determine cell color
                let color;
                if (cell.r === 1) {
                    color = CONFIG.COLORS.MOUNTAIN;
                } else if (cell.o && players[cell.o]) {
                    color = players[cell.o].color;
                } else {
                    color = CONFIG.COLORS.NEUTRAL;
                }
                
                // Apply animation
                const animKey = `${x},${y}`;
                if (this.animatedCells.has(animKey)) {
                    const anim = this.animatedCells.get(animKey);
                    anim.progress += CONFIG.ANIMATION_SPEED;
                    if (anim.progress >= 1) {
                        this.animatedCells.delete(animKey);
                    } else {
                        // Lerp color
                        color = this.lerpColor(anim.fromColor, color, anim.progress);
                    }
                }
                
                // Draw cell
                ctx.fillStyle = color;
                ctx.fillRect(
                    Math.floor(screenPos.x),
                    Math.floor(screenPos.y),
                    Math.ceil(cellSize) + 1,
                    Math.ceil(cellSize) + 1
                );
                
                // Draw troops count if zoomed in enough
                if (this.camera.zoom > 1.5 && cell.t > 1 && cell.o) {
                    ctx.fillStyle = 'rgba(255,255,255,0.8)';
                    ctx.font = `${Math.floor(cellSize * 0.4)}px Arial`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(
                        Math.floor(cell.t).toString(),
                        screenPos.x + cellSize / 2,
                        screenPos.y + cellSize / 2
                    );
                }
            }
        }
        
        // Draw grid lines if zoomed in
        if (this.camera.zoom > 0.8) {
            ctx.strokeStyle = CONFIG.COLORS.GRID;
            ctx.lineWidth = 1;
            
            for (let x = startX; x <= endX; x++) {
                const screenPos = this.mapToScreen(x, 0);
                ctx.beginPath();
                ctx.moveTo(screenPos.x, 0);
                ctx.lineTo(screenPos.x, this.canvas.height);
                ctx.stroke();
            }
            
            for (let y = startY; y <= endY; y++) {
                const screenPos = this.mapToScreen(0, y);
                ctx.beginPath();
                ctx.moveTo(0, screenPos.y);
                ctx.lineTo(this.canvas.width, screenPos.y);
                ctx.stroke();
            }
        }
        
        // Draw target indicator
        if (targetX !== null && targetY !== null) {
            const targetScreen = this.mapToScreen(targetX, targetY);
            
            // Pulsing circle
            const pulse = Math.sin(Date.now() / 200) * 0.3 + 0.7;
            ctx.strokeStyle = `rgba(255, 255, 255, ${pulse})`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(targetScreen.x + cellSize / 2, targetScreen.y + cellSize / 2, cellSize * 1.5, 0, Math.PI * 2);
            ctx.stroke();
            
            // Crosshair
            ctx.strokeStyle = CONFIG.COLORS.TARGET;
            ctx.lineWidth = 2;
            const crossSize = cellSize * 0.8;
            ctx.beginPath();
            ctx.moveTo(targetScreen.x + cellSize / 2 - crossSize, targetScreen.y + cellSize / 2);
            ctx.lineTo(targetScreen.x + cellSize / 2 + crossSize, targetScreen.y + cellSize / 2);
            ctx.moveTo(targetScreen.x + cellSize / 2, targetScreen.y + cellSize / 2 - crossSize);
            ctx.lineTo(targetScreen.x + cellSize / 2, targetScreen.y + cellSize / 2 + crossSize);
            ctx.stroke();
        }
        
        // Render mini map
        this.renderMiniMap(gameState, players, myPlayerId);
    }
    
    // Render mini map
    renderMiniMap(gameState, players, myPlayerId) {
        const ctx = this.miniMapCtx;
        const map = gameState.map;
        const scale = CONFIG.MINIMAP_SCALE;
        
        // Clear
        ctx.fillStyle = '#0d1520';
        ctx.fillRect(0, 0, this.miniMapCanvas.width, this.miniMapCanvas.height);
        
        // Draw cells
        for (let y = 0; y < this.mapHeight; y++) {
            for (let x = 0; x < this.mapWidth; x++) {
                if (!map[y] || !map[y][x]) continue;
                
                const cell = map[y][x];
                
                if (cell.r === 1) {
                    ctx.fillStyle = CONFIG.COLORS.MOUNTAIN;
                } else if (cell.o && players[cell.o]) {
                    ctx.fillStyle = players[cell.o].color;
                } else {
                    continue; // Don't draw neutral cells for performance
                }
                
                ctx.fillRect(x * scale, y * scale, scale, scale);
            }
        }
        
        // Draw viewport rectangle
        const viewWidth = this.canvas.width / (CONFIG.CELL_SIZE * this.camera.zoom);
        const viewHeight = this.canvas.height / (CONFIG.CELL_SIZE * this.camera.zoom);
        
        ctx.strokeStyle = 'white';
        ctx.lineWidth = 2;
        ctx.strokeRect(
            (this.camera.x - viewWidth / 2) * scale,
            (this.camera.y - viewHeight / 2) * scale,
            viewWidth * scale,
            viewHeight * scale
        );
    }
    
    // Add cell animation
    animateCell(x, y, fromColor) {
        this.animatedCells.set(`${x},${y}`, {
            fromColor,
            progress: 0
        });
    }
    
    // Linear interpolate between two colors
    lerpColor(color1, color2, t) {
        const c1 = this.hexToRgb(color1);
        const c2 = this.hexToRgb(color2);
        
        const r = Math.round(c1.r + (c2.r - c1.r) * t);
        const g = Math.round(c1.g + (c2.g - c1.g) * t);
        const b = Math.round(c1.b + (c2.b - c1.b) * t);
        
        return `rgb(${r},${g},${b})`;
    }
    
    // Convert hex color to RGB
    hexToRgb(hex) {
        if (hex.startsWith('rgb')) {
            const match = hex.match(/\d+/g);
            return { r: parseInt(match[0]), g: parseInt(match[1]), b: parseInt(match[2]) };
        }
        
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : { r: 0, g: 0, b: 0 };
    }
}
