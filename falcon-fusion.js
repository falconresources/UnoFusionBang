class FalconFusionGame {
    constructor() {
        this.deck = [];
        this.discardPile = [];
        this.playerHand = [];
        this.cpuHand = [];
        this.currentPlayer = 'player';
        this.playerBangs = 0;
        this.cpuBangs = 0;
        this.gameOver = false;
        this.rouletteActive = false;
        this.skipTurns = 0;
        this.direction = 1; // 1 for normal, -1 for reversed
        this.pendingRouletteResolve = null;
        
        this.colors = ['red', 'blue', 'green', 'yellow'];
        this.numbers = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
        this.specialCards = ['skip', 'reverse', 'draw2'];
        this.wildCards = ['wild', 'wild_draw4'];
        
        this.initializeGame();
        this.setupEventListeners();
    }

    initializeGame() {
        this.createDeck();
        this.shuffleDeck();
        this.dealCards();
        this.startGame();
    }

    createDeck() {
        this.deck = [];
        
        // Create number cards (2 of each except 0)
        this.colors.forEach(color => {
            this.numbers.forEach(number => {
                const count = number === 0 ? 1 : 2;
                for (let i = 0; i < count; i++) {
                    this.deck.push({
                        type: 'number',
                        color: color,
                        value: number,
                        symbol: number.toString()
                    });
                }
            });
        });

        // Create special cards (2 of each per color)
        this.colors.forEach(color => {
            this.specialCards.forEach(special => {
                for (let i = 0; i < 2; i++) {
                    this.deck.push({
                        type: 'special',
                        color: color,
                        value: special,
                        symbol: this.getSpecialSymbol(special)
                    });
                }
            });
        });

        // Create wild cards (4 of each)
        this.wildCards.forEach(wild => {
            for (let i = 0; i < 4; i++) {
                this.deck.push({
                    type: 'wild',
                    color: 'wild',
                    value: wild,
                    symbol: this.getWildSymbol(wild)
                });
            }
        });
    }

    getSpecialSymbol(special) {
        const symbols = {
            'skip': '⏭️',
            'reverse': '🔄',
            'draw2': '+2'
        };
        return symbols[special];
    }

    getWildSymbol(wild) {
        const symbols = {
            'wild': '🌈',
            'wild_draw4': '+4'
        };
        return symbols[wild];
    }

    shuffleDeck() {
        for (let i = this.deck.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]];
        }
    }

    dealCards() {
        // Deal 7 cards to each player
        for (let i = 0; i < 7; i++) {
            this.playerHand.push(this.deck.pop());
            this.cpuHand.push(this.deck.pop());
        }

        // Start with a number card on the discard pile
        let startCard;
        do {
            startCard = this.deck.pop();
        } while (startCard.type !== 'number');
        
        this.discardPile.push(startCard);
    }

    startGame() {
        this.updateDisplay();
        this.logMessage('Game started! Good luck!', 'system');
        this.checkPlayableCards();
    }

    setupEventListeners() {
        document.getElementById('draw-card').addEventListener('click', () => {
            if (this.currentPlayer === 'player' && !this.gameOver && !this.rouletteActive) {
                this.drawCard('player');
            }
        });

        const flipCoinBtn = document.getElementById('flip-coin');
        if (flipCoinBtn) {
            flipCoinBtn.addEventListener('click', () => {
                this.flipCoin();
            });
        }

        document.getElementById('new-game').addEventListener('click', () => {
            this.newGame();
        });

        const playAgainBtn = document.getElementById('play-again');
        if (playAgainBtn) {
            playAgainBtn.addEventListener('click', () => {
                this.newGame();
            });
        }
    }

    drawCard(player, skipEndTurn = false) {
        if (this.deck.length === 0) {
            this.reshuffleDeck();
        }

        if (this.deck.length === 0) {
            this.logMessage('No more cards to draw!', 'system');
            return;
        }

        const card = this.deck.pop();
        
        if (player === 'player') {
            this.playerHand.push(card);
            if (!skipEndTurn) {
                this.logMessage(`You drew a card`, 'player');
            }
        } else {
            this.cpuHand.push(card);
            if (!skipEndTurn) {
                this.logMessage(`CPU drew a card`, 'cpu');
            }
        }

        this.updateDisplay();
        
        if (!skipEndTurn) {
            this.endTurn();
        }
    }

    reshuffleDeck() {
        const topCard = this.discardPile.pop();
        this.deck = [...this.discardPile];
        this.discardPile = [topCard];
        this.shuffleDeck();
        this.logMessage('Deck reshuffled!', 'system');
    }

    playCard(card, player) {
        if (this.gameOver || this.rouletteActive) return false;

        const currentCard = this.getCurrentCard();
        
        if (!this.canPlayCard(card, currentCard)) {
            return false;
        }

        // Remove card from hand
        if (player === 'player') {
            const index = this.playerHand.findIndex(c => 
                c.type === card.type && c.color === card.color && c.value === card.value
            );
            this.playerHand.splice(index, 1);
        } else {
            const index = this.cpuHand.findIndex(c => 
                c.type === card.type && c.color === card.color && c.value === card.value
            );
            this.cpuHand.splice(index, 1);
        }

        // Add to discard pile
        this.discardPile.push(card);

        this.logMessage(`${player === 'player' ? 'You' : 'CPU'} played ${this.getCardName(card)}`, 
                       player === 'player' ? 'player' : 'cpu');

        // Check for win condition
        if ((player === 'player' && this.playerHand.length === 0) ||
            (player === 'cpu' && this.cpuHand.length === 0)) {
            this.endGame(player);
            return true;
        }

        // Handle special card effects
        this.handleSpecialCard(card, player);

        this.updateDisplay();
        return true;
    }

    canPlayCard(card, currentCard) {
        if (card.type === 'wild') return true;
        if (card.color === currentCard.color) return true;
        if (card.type === 'number' && card.value === currentCard.value) return true;
        if (card.type === 'special' && card.value === currentCard.value) return true;
        return false;
    }

    async handleSpecialCard(card, player) {
        if (card.type === 'wild') {
            if (card.value === 'wild_draw4') {
                await this.handleWildDraw4Card(player);
            } else {
                await this.handleWildCard(player);
            }
        } else {
            switch (card.value) {
                case 'skip':
                    await this.handleSkipCard(player);
                    break;
                case 'reverse':
                    await this.handleReverseCard(player);
                    break;
                case 'draw2':
                    await this.handleDraw2Card(player);
                    break;
                default:
                    this.endTurn();
                    break;
            }
        }
    }

    async handleSkipCard(player) {
        this.logMessage(`${player === 'player' ? 'You' : 'CPU'} played Skip - triggering roulette!`, 'roulette');
        const isBang = await this.triggerRoulette(player, 'skip');
        
        if (isBang) {
            // Bang: Player who played skips 2 turns
            if (player === 'player') {
                this.skipTurns = 2;
            }
            this.logMessage(`${player === 'player' ? 'You' : 'CPU'} skip BACKFIRED! Skipping turns!`, 'bang');
        } else {
            // Click: Opponent skips turn
            this.logMessage(`${player === 'player' ? 'CPU' : 'You'} skipped!`, 'roulette');
            this.endTurn(); // Extra turn skip
        }
        this.endTurn();
    }

    async handleReverseCard(player) {
        this.logMessage(`${player === 'player' ? 'You' : 'CPU'} played Reverse - triggering roulette!`, 'roulette');
        const isBang = await this.triggerRoulette(player, 'reverse');
        
        if (isBang) {
            // Bang: Reverse backfires, player draws 2
            this.drawMultipleCards(player, 2);
            this.logMessage(`${player === 'player' ? 'You' : 'CPU'} reverse BACKFIRED! Drew 2 cards!`, 'bang');
        } else {
            // Click: Normal reverse
            this.direction *= -1;
            this.logMessage('Direction reversed!', 'roulette');
        }
        this.endTurn();
    }

    async handleDraw2Card(player) {
        this.logMessage(`${player === 'player' ? 'You' : 'CPU'} played Draw 2 - triggering roulette!`, 'roulette');
        const isBang = await this.triggerRoulette(player, 'draw2');
        
        if (isBang) {
            // Bang: Player draws 4 instead
            this.drawMultipleCards(player, 4);
            this.logMessage(`${player === 'player' ? 'You' : 'CPU'} Draw 2 BACKFIRED! Drew 4 cards!`, 'bang');
        } else {
            // Click: Opponent draws 2
            const opponent = player === 'player' ? 'cpu' : 'player';
            this.drawMultipleCards(opponent, 2);
            this.logMessage(`${opponent === 'player' ? 'You' : 'CPU'} drew 2 cards!`, 'roulette');
        }
        this.endTurn();
    }

    async handleWildCard(player) {
        this.logMessage(`${player === 'player' ? 'You' : 'CPU'} played Wild card!`, player === 'player' ? 'player' : 'cpu');
        
        // Handle color change for wild card
        if (player === 'cpu') {
            // CPU chooses random color
            const newColor = this.colors[Math.floor(Math.random() * this.colors.length)];
            this.getCurrentCard().color = newColor;
            this.logMessage(`CPU chose ${newColor} color!`, 'cpu');
        } else {
            // Player needs to choose color - for now, choose random
            const newColor = this.colors[Math.floor(Math.random() * this.colors.length)];
            this.getCurrentCard().color = newColor;
            this.logMessage(`You chose ${newColor} color!`, 'player');
        }
        
        this.endTurn();
    }

    async handleWildDraw4Card(player) {
        this.logMessage(`${player === 'player' ? 'You' : 'CPU'} played Wild Draw 4 - triggering roulette!`, 'roulette');
        const isBang = await this.triggerRoulette(player, 'wild_draw4');
        
        if (isBang) {
            // Bang: Player draws 6 cards
            this.drawMultipleCards(player, 6);
            this.logMessage(`${player === 'player' ? 'You' : 'CPU'} Wild +4 BACKFIRED! Drew 6 cards!`, 'bang');
        } else {
            // Click: Opponent draws 4 cards
            const opponent = player === 'player' ? 'cpu' : 'player';
            this.drawMultipleCards(opponent, 4);
            this.logMessage(`${opponent === 'player' ? 'You' : 'CPU'} drew 4 cards from Wild +4!`, 'roulette');
        }
        
        // Handle color change for wild card
        if (player === 'cpu') {
            // CPU chooses random color
            const newColor = this.colors[Math.floor(Math.random() * this.colors.length)];
            this.getCurrentCard().color = newColor;
            this.logMessage(`CPU chose ${newColor} color!`, 'cpu');
        } else {
            // Player needs to choose color - for now, choose random
            const newColor = this.colors[Math.floor(Math.random() * this.colors.length)];
            this.getCurrentCard().color = newColor;
            this.logMessage(`You chose ${newColor} color!`, 'player');
        }
        
        this.endTurn();
    }

    triggerRoulette(player, cardType) {
        return new Promise((resolve) => {
            this.rouletteActive = true;
            this.currentRoulettePlayer = player;
            this.currentRouletteCard = cardType;
            this.pendingRouletteResolve = resolve;
            
            const flipButton = document.getElementById('flip-coin');
            const resultElement = document.getElementById('roulette-result');
            
            flipButton.style.display = 'block';
            resultElement.innerHTML = '🎲 Pull the trigger...';
            
            this.logMessage(`${player === 'player' ? 'You' : 'CPU'} must pull the trigger!`, 'roulette');
            
            // Auto-trigger for CPU after a delay
            if (player === 'cpu') {
                setTimeout(() => {
                    this.flipCoin();
                }, 1500);
            }
        });
    }

    flipCoin() {
        if (!this.rouletteActive || !this.pendingRouletteResolve) return;

        const result = Math.random() < 0.5 ? 'click' : 'bang';
        const resultElement = document.getElementById('roulette-result');
        const player = this.currentRoulettePlayer;
        
        if (result === 'click') {
            resultElement.innerHTML = '✅ CLICK! Safe!';
            resultElement.className = 'roulette-result roulette-click';
            this.logMessage(`${player === 'player' ? 'You' : 'CPU'} got CLICK - safe!`, 'roulette');
        } else {
            resultElement.innerHTML = '💥 BANG! You\'re hit!';
            resultElement.className = 'roulette-result roulette-bang';
            
            // Increment bang counter
            if (player === 'player') {
                this.playerBangs++;
                this.logMessage(`You got BANG! (${this.playerBangs}/3)`, 'bang');
            } else {
                this.cpuBangs++;
                this.logMessage(`CPU got BANG! (${this.cpuBangs}/3)`, 'bang');
            }
            
            // Check for instant bust
            if ((player === 'player' && this.playerBangs >= 3) ||
                (player === 'cpu' && this.cpuBangs >= 3)) {
                this.logMessage(`${player === 'player' ? 'You' : 'CPU'} BUSTED from too many bangs!`, 'bang');
                
                setTimeout(() => {
                    this.endGame(player === 'player' ? 'cpu' : 'player');
                }, 1000);
                return;
            }
        }

        document.getElementById('flip-coin').style.display = 'none';
        this.rouletteActive = false;
        
        // Resolve the promise
        const resolve = this.pendingRouletteResolve;
        this.pendingRouletteResolve = null;
        
        setTimeout(() => {
            resultElement.className = 'roulette-result';
            resultElement.innerHTML = '';
            this.updateDisplay();
            resolve(result === 'bang');
        }, 2000);
    }


    drawMultipleCards(player, count) {
        for (let i = 0; i < count; i++) {
            this.drawCard(player, true); // Skip ending turn for multiple draws
        }
        this.logMessage(`${player === 'player' ? 'You' : 'CPU'} drew ${count} cards`, player);
    }

    endTurn() {
        if (this.skipTurns > 0) {
            this.skipTurns--;
            this.logMessage(`Skipping turn (${this.skipTurns} remaining)`, 'system');
        }

        this.currentPlayer = this.currentPlayer === 'player' ? 'cpu' : 'player';
        
        if (this.currentPlayer === 'cpu' && !this.gameOver) {
            setTimeout(() => this.cpuPlay(), 1000);
        }
        
        this.checkPlayableCards();
    }

    cpuPlay() {
        if (this.gameOver || this.rouletteActive) return;

        const currentCard = this.getCurrentCard();
        const playableCards = this.cpuHand.filter(card => this.canPlayCard(card, currentCard));

        if (playableCards.length > 0) {
            // CPU plays a random playable card
            const cardToPlay = playableCards[Math.floor(Math.random() * playableCards.length)];
            this.playCard(cardToPlay, 'cpu');
        } else {
            // CPU draws a card
            this.drawCard('cpu');
        }
    }

    checkPlayableCards() {
        if (this.currentPlayer !== 'player' || this.gameOver || this.rouletteActive) return;

        const currentCard = this.getCurrentCard();
        const playerHandElement = document.getElementById('player-hand');
        
        // Remove all existing event listeners and classes
        const cards = playerHandElement.querySelectorAll('.card');
        cards.forEach(card => {
            card.classList.remove('playable');
            card.onclick = null;
        });

        // Add playable class and click handlers
        this.playerHand.forEach((card, index) => {
            if (this.canPlayCard(card, currentCard)) {
                const cardElement = cards[index];
                cardElement.classList.add('playable');
                cardElement.onclick = () => this.playCard(card, 'player');
            }
        });
    }

    getCurrentCard() {
        return this.discardPile[this.discardPile.length - 1];
    }

    getCardName(card) {
        if (card.type === 'number') {
            return `${card.color} ${card.value}`;
        } else if (card.type === 'special') {
            return `${card.color} ${card.value}`;
        } else {
            return card.value.replace('_', ' ');
        }
    }

    updateDisplay() {
        this.updateHands();
        this.updateCurrentCard();
        this.updateBangCounters();
        this.updateDeckCount();
    }

    updateHands() {
        // Update player hand
        const playerHandElement = document.getElementById('player-hand');
        playerHandElement.innerHTML = '';
        
        this.playerHand.forEach(card => {
            const cardElement = this.createCardElement(card);
            playerHandElement.appendChild(cardElement);
        });

        // Update CPU hand (show back of cards)
        const cpuHandElement = document.getElementById('cpu-hand');
        cpuHandElement.innerHTML = '';
        
        for (let i = 0; i < this.cpuHand.length; i++) {
            const cardElement = document.createElement('div');
            cardElement.className = 'card back';
            cardElement.innerHTML = '🂠';
            cpuHandElement.appendChild(cardElement);
        }
    }

    createCardElement(card) {
        const cardElement = document.createElement('div');
        cardElement.className = `card ${card.color}`;
        
        if (card.type === 'number') {
            cardElement.innerHTML = `
                <div class="number">${card.symbol}</div>
                <div class="color">${card.color}</div>
            `;
        } else if (card.type === 'special') {
            cardElement.innerHTML = `
                <div class="symbol">${card.symbol}</div>
                <div class="color">${card.color}</div>
            `;
        } else {
            cardElement.innerHTML = `
                <div class="symbol">${card.symbol}</div>
                <div class="color">wild</div>
            `;
        }
        
        return cardElement;
    }

    updateCurrentCard() {
        const currentCardElement = document.getElementById('current-card-display');
        const currentCard = this.getCurrentCard();
        
        if (currentCard) {
            currentCardElement.innerHTML = '';
            currentCardElement.appendChild(this.createCardElement(currentCard));
        }
    }

    updateBangCounters() {
        document.getElementById('player-bangs').textContent = this.playerBangs;
        document.getElementById('cpu-bangs').textContent = this.cpuBangs;
    }

    updateDeckCount() {
        document.getElementById('deck-count').textContent = this.deck.length;
    }

    logMessage(message, type = 'system') {
        const logContent = document.getElementById('log-content');
        const logEntry = document.createElement('div');
        logEntry.className = `log-entry ${type}`;
        logEntry.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
        
        logContent.appendChild(logEntry);
        logContent.scrollTop = logContent.scrollHeight;
    }

    endGame(winner) {
        this.gameOver = true;
        
        const modal = document.getElementById('game-over-modal');
        const title = document.getElementById('game-over-title');
        const message = document.getElementById('game-over-message');
        
        if (winner === 'player') {
            title.textContent = '🎉 You Win!';
            message.textContent = 'Congratulations! You won Falcon Fusion!';
        } else {
            title.textContent = '💥 You Lose!';
            message.textContent = 'The CPU won this round. Better luck next time!';
        }
        
        modal.style.display = 'flex';
        this.logMessage(`Game Over! ${winner === 'player' ? 'You' : 'CPU'} wins!`, 'system');
    }

    newGame() {
        // Reset game state
        this.deck = [];
        this.discardPile = [];
        this.playerHand = [];
        this.cpuHand = [];
        this.currentPlayer = 'player';
        this.playerBangs = 0;
        this.cpuBangs = 0;
        this.gameOver = false;
        this.rouletteActive = false;
        this.skipTurns = 0;
        this.direction = 1;
        
        // Hide modal
        document.getElementById('game-over-modal').style.display = 'none';
        
        // Clear log
        document.getElementById('log-content').innerHTML = '';
        
        // Reset roulette display
        document.getElementById('roulette-result').innerHTML = '';
        document.getElementById('flip-coin').style.display = 'none';
        
        // Start new game
        this.initializeGame();
    }
}

// Initialize game when page loads
document.addEventListener('DOMContentLoaded', () => {
    new FalconFusionGame();
});
