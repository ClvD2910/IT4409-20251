/**
 * Game Configuration
 */
const CONFIG = {
    // Server settings
    SERVER_URL: window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
        ? `http://localhost:3000`
        : window.location.origin,
    
    // Display settings
    CELL_SIZE: 12,
    MIN_ZOOM: 0.3,
    MAX_ZOOM: 3,
    ZOOM_SPEED: 0.1,
    PAN_SPEED: 15,
    
    // Colors
    COLORS: {
        NEUTRAL: '#2a3441',
        MOUNTAIN: '#1a1a2e',
        GRID: 'rgba(255, 255, 255, 0.05)',
        TARGET: 'rgba(255, 255, 255, 0.5)',
        SELECTION: 'rgba(78, 205, 196, 0.3)'
    },
    
    // Animation
    ANIMATION_SPEED: 0.15,
    
    // Mini map
    MINIMAP_SCALE: 2
};
