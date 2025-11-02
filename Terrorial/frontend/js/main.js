/**
 * Main Entry Point
 */

// Initialize game when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    const game = new Game();
    game.init();
    
    // Menu UI handlers
    const playButton = document.getElementById('playButton');
    const playerNameInput = document.getElementById('playerName');
    const respawnButton = document.getElementById('respawnButton');
    const backToMenuButton = document.getElementById('backToMenuButton');
    
    // Play button click
    playButton.addEventListener('click', () => {
        const name = playerNameInput.value.trim() || 'Anonymous';
        game.joinGame(name);
    });
    
    // Enter key to play
    playerNameInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            playButton.click();
        }
    });
    
    // Respawn button
    respawnButton.addEventListener('click', () => {
        game.respawn();
    });
    
    // Back to menu button
    backToMenuButton.addEventListener('click', () => {
        game.hideEliminatedModal();
        game.showMenu();
        // Disconnect and reconnect
        if (game.socket) {
            game.socket.disconnect();
            game.socket.connect();
        }
    });
    
    // Focus input on load
    playerNameInput.focus();
    
    // Make game globally accessible for debugging
    window.game = game;
});
