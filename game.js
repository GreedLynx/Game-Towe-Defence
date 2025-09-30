        // =========================================================================
        // CLASS OBJEK GAME (Enemy, Tower, Projectile)
        // =========================================================================

        class Enemy {
            constructor(x, y, health, speed, worth, pathIndex, isBoss, color, cellSize) {
                this.x = x; this.y = y; this.health = health; this.maxHealth = health;
                this.speed = speed; this.worth = worth; this.pathIndex = pathIndex;
                this.isBoss = isBoss; this.color = color; this.size = isBoss ? cellSize * 0.4 : cellSize * 0.3;
            }
            draw(ctx) {
                const size = this.size;
                ctx.fillStyle = this.color;
                ctx.beginPath();
                ctx.arc(this.x, this.y, size, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#ff0000';
                const healthBarWidth = size * 2;
                const currentHealthWidth = healthBarWidth * (this.health / this.maxHealth);

                ctx.fillRect(this.x - size, this.y - size - 10, currentHealthWidth, 5);
                ctx.strokeStyle = '#ffffff';
                ctx.strokeRect(this.x - size, this.y - size - 10, healthBarWidth, 5);

                if (this.isBoss) {
                    ctx.fillStyle = '#ffffff';
                    ctx.font = '12px Arial';
                    ctx.fillText('BOSS', this.x - 20, this.y - size - 25);
                }
            }
        }

        class Tower {
            constructor(type, gridX, gridY, cellSize) {
                this.type = type; this.gridX = gridX; this.gridY = gridY;
                this.x = (gridX * cellSize) + (cellSize / 2); this.y = (gridY * cellSize) + (cellSize / 2);
                this.level = 1; this.lastFire = 0; this.size = cellSize * 0.4;

                switch (type) {
                    case 'basic': this.range = 150; this.damage = 10; this.fireRate = 1.0; this.color = '#ff4444'; this.baseCost = 50; break;
                    case 'rapid': this.range = 120; this.damage = 6; this.fireRate = 2.5; this.color = '#4444ff'; this.baseCost = 80; break;
                    case 'splash': this.range = 180; this.damage = 15; this.fireRate = 0.5; this.color = '#ffff44'; this.splashRadius = 40; this.baseCost = 120; break;
                }
            }
            draw(ctx, isSelected) {
                ctx.fillStyle = this.color;
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
                ctx.fill();

                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 2;
                ctx.stroke();

                if (isSelected) {
                    ctx.strokeStyle = 'rgba(0, 255, 0, 0.5)';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.arc(this.x, this.y, this.range, 0, Math.PI * 2);
                    ctx.stroke();
                }
            }

            getUpgradeCost() {
                return 50 + (this.level * 25);
            }

            upgrade() {
                this.level++;
                this.damage *= 1.2;
                this.range *= 1.05;
                this.fireRate *= 1.1;
                if (this.splashRadius) this.splashRadius *= 1.1;
            }
        }

        class Projectile {
            constructor(tower, target) {
                this.x = tower.x; this.y = tower.y; this.target = target;
                this.speed = 8; this.damage = tower.damage; this.type = tower.type;
                this.color = tower.color; this.splashRadius = tower.splashRadius || 0;
            }
            draw(ctx) {
                ctx.fillStyle = this.color;
                ctx.beginPath();
                ctx.arc(this.x, this.y, 3, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // =========================================================================
        // CLASS UTAMA: TowerDefenseGame
        // =========================================================================

        class TowerDefenseGame {
            constructor() {

                this.canvas = document.getElementById('gameCanvas');
                this.ctx = this.canvas.getContext('2d');
                this.gameState = 'menu';
                this.score = 0;
                this.money = 100;
                this.lives = 10;
                this.wave = 1;
                this.enemies = [];
                this.towers = [];
                this.projectiles = [];
                this.selectedTowerType = null;
                this.selectedTower = null;
                this.path = [];
                this.lastFrameTime = 0;
                this.waveTimer = 0;
                this.enemiesInWave = 0;
                this.enemiesSpawned = 0;
                this.bossWave = false;
                this.keys = {};
                this.mouse = { x: 0, y: 0, pressed: false, rightPressed: false };
                this.touch = { x: 0, y: 0, active: false };
                this.highScore = 0;

                 this.menuParticles = []; // Untuk menyimpan partikel animasi

                this.settings = {
                    soundEnabled: true,
                    volume: 0.5
                };

                try {
                    this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
                } catch (e) {
                console.warn('Web Audio API tidak didukung di browser ini.');
                this.audioContext = null;
                }

                this.setupCanvas();
                this.loadHighScore();
                this.setupEventListeners();
                this.generatePath();
                this.gameLoop();
            }
            createMenuParticle() {
                const x = Math.random() * this.canvas.width;
                const y = Math.random() * this.canvas.height;
                const size = Math.random() * 2 + 1;
                const speed = Math.random() * 0.5 + 0.2;
                this.menuParticles.push({ x, y, size, speed });
            }

            gameLoop(timestamp) {
                // 1. Hitung Delta Time di AWAL
                const deltaTime = (timestamp - this.lastFrameTime) / 1000; // dalam detik
                this.lastFrameTime = timestamp;

                if (this.gameState === 'menu' || this.gameState === 'settings' || this.gameState === 'credits') {
                    this.renderMenuBackground(); // Menu tetap berjalan
                } else if (this.gameState === 'playing') {
                    // 2. Logika Game (Update)
                    this.update(deltaTime); 
        
                    // 3. Rendering Game (Draw)
                    this.render(); 
                } else if (this.gameState === 'paused' || this.gameState === 'gameOver') {
                    // Jika di-pause/game over, kita tetap harus me-render frame terakhir.
                    this.render(); 
                }

                // 4. Lanjutkan loop
                    requestAnimationFrame(this.gameLoop.bind(this));
            }

            // Tambahkan fungsi untuk render latar menu
            renderMenuBackground() {
                this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
                this.ctx.fillStyle = '#111'; // Latar belakang sedikit lebih terang
                this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

            // Buat partikel baru jika jumlahnya kurang
            if (this.menuParticles.length < 100) {
                this.createMenuParticle();
            }

            // Animasikan dan gambar partikel
            this.ctx.fillStyle = 'rgba(0, 255, 0, 0.5)';
                for (let i = this.menuParticles.length - 1; i >= 0; i--) {
                const p = this.menuParticles[i];
            p.x -= p.speed; // Bergerak dari kanan ke kiri
            if (p.x < 0) {
            p.x = this.canvas.width; // Muncul lagi dari kanan
            }
            this.ctx.beginPath();
            this.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            this.ctx.fill();
            }
        }

            // ===============================================
            // GAME STATE & CONTROL
            // ===============================================

            setupCanvas() {
                this.canvas.width = window.innerWidth;
                this.canvas.height = window.innerHeight;
                this.cellSize = 40;
                this.gridWidth = Math.floor(this.canvas.width / this.cellSize);
                this.gridHeight = Math.floor(this.canvas.height / this.cellSize);
            }

            startGame() {
                this.gameState = 'playing';
                this.hideAllMenus();
                document.getElementById('ui').style.display = 'block';
                document.getElementById('towerMenu').style.display = 'flex';
                this.startWave();
                this.music.volume = this.settings.volume;
                if (this.settings.soundEnabled) {
                this.music.play();
                }
            }

            restartGame() {
                this.score = 0;
                this.money = 100;
                this.lives = 10;
                this.wave = 1;
                this.enemies = [];
                this.towers = [];
                this.projectiles = [];
                this.selectedTower = null;
                this.selectedTowerType = null;
                this.waveTimer = 0;
                this.enemiesInWave = 0;
                this.enemiesSpawned = 0;
                this.bossWave = false;

                this.hideAllMenus();
                this.generatePath();
                this.updateUI();
            }

            togglePause() {
                const pauseScreen = document.getElementById('pauseScreen');
                if (this.gameState === 'playing') {
                    this.gameState = 'paused';
                    pauseScreen.style.display = 'block';
                    document.getElementById('pauseWave').innerText = this.wave;
                    document.getElementById('pauseScore').innerText = this.score;
                    document.getElementById('pauseMoney').innerText = this.money;

                } else if (this.gameState === 'paused') {
                    this.gameState = 'playing';
                    pauseScreen.style.display = 'none';
                    this.lastFrameTime = performance.now();
                    document.getElementById('ui').style.display = 'block';
                    document.getElementById('towerMenu').style.display = 'flex';
                }
            }

            resumeGame() { this.togglePause(); }

            hideAllMenus() {
                document.getElementById('gameMenu').style.display = 'none';
                document.getElementById('pauseScreen').style.display = 'none';
                document.getElementById('settingsScreen').style.display = 'none';
                document.getElementById('creditsScreen').style.display = 'none';
                document.getElementById('gameOverScreen').style.display = 'none';
                document.getElementById('ui').style.display = 'none';
                document.getElementById('towerMenu').style.display = 'none';
                document.getElementById('upgradeMenu').style.display = 'none';
            }

            returnToMenu() {
                this.gameState = 'menu';
                this.music.pause();
                this.music.currentTime = 0; // Reset musik
                this.hideAllMenus();
                document.getElementById('gameMenu').style.display = 'block';
                this.restartGame();
            }

            showSettings() {
                this.hideAllMenus();
                document.getElementById('settingsScreen').style.display = 'block';
                this.gameState = 'settings';
                document.getElementById('soundToggle').checked = this.settings.soundEnabled;
                document.getElementById('volumeSlider').value = this.settings.volume;
            }

            showCredits() {
                this.hideAllMenus();
                document.getElementById('creditsScreen').style.display = 'block';
                this.gameState = 'credits';
            }

            exitGame() {
                alert('Terima kasih sudah bermain! (Fungsi exit di browser mungkin tidak didukung)');
            }

            gameOver() {
                this.gameState = 'gameOver';
                document.getElementById('gameOverScreen').style.display = 'block';
                document.getElementById('finalScore').innerText = this.score;
                this.saveHighScore();
                document.getElementById('highScore').innerText = this.highScore;
                document.getElementById('ui').style.display = 'none';
                document.getElementById('towerMenu').style.display = 'none';
            }

            // ===============================================
            // EVENT HANDLERS
            // ===============================================

            setupEventListeners() {
                window.addEventListener('resize', () => {
                    this.setupCanvas();
                    this.generatePath();
                });

                this.canvas.addEventListener('mousemove', (e) => {
                    const rect = this.canvas.getBoundingClientRect();
                    this.mouse.x = (e.clientX - rect.left);
                    this.mouse.y = (e.clientY - rect.top);
                });
                this.canvas.addEventListener('mousedown', (e) => {
                    if (this.gameState !== 'playing') return;
                    if (e.button === 0) { this.handleLeftClick(); }
                    else if (e.button === 2) { this.handleRightClick(); }
                });
                this.canvas.addEventListener('mouseup', (e) => {
                    if (e.button === 0) this.mouse.pressed = false;
                    else if (e.button === 2) this.mouse.rightPressed = false;
                });
                this.canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); });

                document.addEventListener('keydown', (e) => {
                    if (e.code === 'Escape') {
                        if (this.gameState === 'playing' || this.gameState === 'paused') {
                            this.togglePause();
                        } else if (this.gameState === 'settings' || this.gameState === 'credits') {
                            this.returnToMenu();
                        } else if (this.selectedTowerType) {
                            this.selectedTowerType = null;
                        } else if (this.selectedTower) {
                            this.selectedTower = null;
                            document.getElementById('upgradeMenu').style.display = 'none';
                        }
                    }
                    if (e.code === 'Space' && this.gameState === 'playing' && this.enemies.length === 0 && this.enemiesSpawned >= this.enemiesInWave) {
                        this.wave++; this.money += 20 + (this.wave * 5);
                        this.updateUI(); this.startWave();
                    }
                });

                // Button Handlers - Main Menu
                document.getElementById('startButton').addEventListener('click', () => { this.startGame(); });
                document.getElementById('settingsButton').addEventListener('click', () => { this.showSettings(); });
                document.getElementById('creditsButton').addEventListener('click', () => { this.showCredits(); });
                document.getElementById('exitButton').addEventListener('click', () => { this.exitGame(); });

                // Button Handlers - Pause Menu
                document.getElementById('resumeButton').addEventListener('click', () => { this.resumeGame(); });
                document.getElementById('pauseSettingsButton').addEventListener('click', () => { this.showSettings(); });
                document.getElementById('pauseToMenuButton').addEventListener('click', () => { this.returnToMenu(); });

                // Button Handlers - Settings Menu
                document.getElementById('settingsBackButton').addEventListener('click', () => { this.returnToMenu(); });

                // Button Handlers - Credits Menu
                document.getElementById('creditsBackButton').addEventListener('click', () => { this.returnToMenu(); });

                // Button Handlers - Game Over Menu
                document.getElementById('gameOverRestartButton').addEventListener('click', () => { this.restartGame(); this.startGame(); });
                document.getElementById('gameOverToMenuButton').addEventListener('click', () => { this.returnToMenu(); });

                // Button Handlers - Tower Menu
                document.querySelectorAll('.tower-btn').forEach(btn => {
                    btn.addEventListener('click', (e) => {
                        this.selectedTowerType = btn.dataset.type;
                        this.selectedTower = null;
                        document.getElementById('upgradeMenu').style.display = 'none';
                    });
                });

                // Settings UI Handlers (sync settings with UI)
                document.getElementById('soundToggle').addEventListener('change', (e) => {
                    this.settings.soundEnabled = e.target.checked;
                });
                document.getElementById('volumeSlider').addEventListener('input', (e) => {
                    this.settings.volume = parseFloat(e.target.value);
                });
            }

            handleLeftClick() {
                const gridX = Math.floor(this.mouse.x / this.cellSize);
                const gridY = Math.floor(this.mouse.y / this.cellSize);
                if (this.selectedTowerType) { this.placeTower(gridX, gridY); }
                else { this.selectTower(gridX, gridY); }
            }

            handleRightClick() {
                const gridX = Math.floor(this.mouse.x / this.cellSize);
                const gridY = Math.floor(this.mouse.y / this.cellSize);
                this.selectTower(gridX, gridY);
            }

            // ===============================================
            // GAME MECHANICS
            // ===============================================

            generatePath() {
                this.path = [];
                let currentX = -1;
                let currentY = Math.floor(this.gridHeight / 2);

                this.path.push({ x: currentX, y: currentY });

                let direction = 'right';

                while (currentX < this.gridWidth - 1) {
                    const lastPathPoint = this.path[this.path.length - 1] || { x: currentX, y: currentY };
                    currentX = lastPathPoint.x;
                    currentY = lastPathPoint.y;

                    const possibleMoves = [];
                    // Prioritize going straight (right)
                    if (direction === 'right' && currentX + 1 < this.gridWidth) possibleMoves.push({ x: currentX + 1, y: currentY, dir: 'right' });
                    // Prioritize other directions
                    if (currentY - 1 >= 0 && direction !== 'down') possibleMoves.push({ x: currentX, y: currentY - 1, dir: 'up' });
                    if (currentY + 1 < this.gridHeight && direction !== 'up') possibleMoves.push({ x: currentX, y: currentY + 1, dir: 'down' });

                    const straightMove = possibleMoves.find(move => move.dir === direction);
                    let chosenMove = null;

                    if (straightMove && Math.random() < 0.7) { // 70% chance to go straight
                        chosenMove = straightMove;
                    } else if (possibleMoves.length > 0) {
                        chosenMove = possibleMoves[Math.floor(Math.random() * possibleMoves.length)];
                    } else {
                        break;
                    }

                    if (chosenMove) {
                        this.path.push({ x: chosenMove.x, y: chosenMove.y });
                        direction = chosenMove.dir;
                    } else {
                        break;
                    }
                    if (this.path.length > 500) break; // Emergency break
                }
                // Ensure the path ends exactly at the last column (for base location)
                this.path.push({ x: this.gridWidth, y: this.path[this.path.length - 1].y });
            }

            placeTower(gridX, gridY) {
                if (gridX < 0 || gridX >= this.gridWidth || gridY < 0 || gridY >= this.gridHeight) return;

                const existingTower = this.towers.find(t => t.gridX === gridX && t.gridY === gridY);
                if (existingTower) return;

                const onPath = this.path.some(p => p.x === gridX && p.y === gridY);
                if (onPath) return;

                const towerCostElement = document.querySelector(`.tower-btn[data-type="${this.selectedTowerType}"]`);
                const towerCost = towerCostElement ? parseInt(towerCostElement.dataset.cost) : 9999;

                if (this.money >= towerCost) {
                    const newTower = new Tower(this.selectedTowerType, gridX, gridY, this.cellSize);
                    this.towers.push(newTower);
                    this.money -= towerCost;
                    this.updateUI();
                    this.selectedTowerType = null;
                    this.playSound('build');
                } else {
                    this.playSound('error');
                }
            }

            selectTower(gridX, gridY) {
                const tower = this.towers.find(t => t.gridX === gridX && t.gridY === gridY);
                if (tower) {
                    this.selectedTower = tower;
                    this.showUpgradeMenu(tower);
                } else {
                    this.selectedTower = null;
                    document.getElementById('upgradeMenu').style.display = 'none';
                }
            }

            showUpgradeMenu(tower) {
                const upgradeMenu = document.getElementById('upgradeMenu');
                const upgradeOptions = document.getElementById('upgradeOptions');
                upgradeOptions.innerHTML = '';

                const upgradeCost = tower.getUpgradeCost();
                const sellAmount = tower.baseCost * 0.5;

                const upgradeBtn = document.createElement('button');
                upgradeBtn.className = 'upgrade-btn';
                upgradeBtn.innerText = `Upgrade ($${upgradeCost.toFixed(0)}) - Lv ${tower.level + 1}`;
                upgradeBtn.addEventListener('click', () => this.upgradeTower(tower));

                const sellBtn = document.createElement('button');
                sellBtn.className = 'upgrade-btn';
                sellBtn.innerText = `Sell ($${sellAmount.toFixed(0)})`;
                sellBtn.addEventListener('click', () => this.sellTower(tower));

                if (this.money >= upgradeCost) {
                    upgradeOptions.appendChild(upgradeBtn);
                } else {
                    upgradeOptions.innerHTML = `<p style="color:red; margin-bottom:10px;">Need $${upgradeCost.toFixed(0)}</p>`;
                }
                upgradeOptions.appendChild(sellBtn);
                upgradeMenu.style.display = 'block';
            }

            upgradeTower(tower) {
                const upgradeCost = tower.getUpgradeCost();
                if (this.money >= upgradeCost) {
                    this.money -= upgradeCost;
                    tower.upgrade();
                    this.updateUI();
                    this.showUpgradeMenu(tower);
                    this.playSound('upgrade');
                } else {
                    this.playSound('error');
                }
            }

            sellTower(tower) {
                const sellAmount = tower.baseCost * 0.5;
                this.money += sellAmount;
                this.towers = this.towers.filter(t => t !== tower);
                this.selectedTower = null;
                document.getElementById('upgradeMenu').style.display = 'none';
                this.updateUI();
                this.playSound('sell');
            }

            startWave() {
                this.waveTimer = 0;
                this.enemiesInWave = 5 + (this.wave * 2);
                this.enemiesSpawned = 0;
                this.bossWave = this.wave % 5 === 0;
            }

            spawnEnemy() {
                const startPoint = this.path[0];
                const startX = (startPoint.x + 0.5) * this.cellSize;
                const startY = (startPoint.y + 0.5) * this.cellSize;

                let health = 20 + (this.wave * 5);
                let speed = 0.5 + (this.wave * 0.05);
                let worth = 5 + Math.floor(this.wave * 0.5);

                if (this.bossWave && this.enemiesSpawned === 0) {
                    health *= 5; speed *= 0.7; worth *= 10;
                }

                const enemy = new Enemy(
                    startX, startY, health, speed, worth, 0,
                    this.bossWave && this.enemiesSpawned === 0,
                    this.bossWave && this.enemiesSpawned === 0 ? '#ff0000' : '#00ff00',
                    this.cellSize
                );

                this.enemies.push(enemy);
                this.enemiesSpawned++;

                if (enemy.isBoss) { this.playSound('boss'); }
            }

            update(deltaTime) {
                this.waveTimer += deltaTime;
                if (this.enemiesSpawned < this.enemiesInWave && this.waveTimer > 1 && this.gameState === 'playing') {
                    this.spawnEnemy();
                    this.waveTimer = 0;
                }

                this.updateEnemies(deltaTime);
                this.updateTowers(deltaTime);
                this.updateProjectiles(deltaTime);
                this.checkGameOver();
                this.updateUI();
            }

            updateEnemies(deltaTime) {
                const speedFactor = deltaTime * 60;
                for (let i = this.enemies.length - 1; i >= 0; i--) {
                    const enemy = this.enemies[i];

                    if (enemy.health <= 0) {
                        this.score += enemy.worth;
                        this.money += enemy.worth;
                        this.enemies.splice(i, 1);
                        this.playSound('enemyDefeat');
                        continue;
                    }

                    const nextPoint = this.path[enemy.pathIndex + 1];
                    if (!nextPoint) {
                        this.lives--;
                        this.enemies.splice(i, 1);
                        this.playSound('damage');
                        continue;
                    }

                    const targetX = (nextPoint.x + 0.5) * this.cellSize;
                    const targetY = (nextPoint.y + 0.5) * this.cellSize;

                    const dx = targetX - enemy.x;
                    const dy = targetY - enemy.y;
                    const dist = Math.sqrt(dx * dx + dy * dy);

                    if (dist < enemy.speed * speedFactor) {
                        enemy.x = targetX;
                        enemy.y = targetY;
                        enemy.pathIndex++;
                    } else {
                        const moveX = (dx / dist) * enemy.speed * speedFactor;
                        const moveY = (dy / dist) * enemy.speed * speedFactor;
                        enemy.x += moveX;
                        enemy.y += moveY;
                    }
                }
            }


            updateTowers(deltaTime) {
                this.towers.forEach(tower => {
                    tower.lastFire += deltaTime;
                    const fireDelay = 1 / tower.fireRate;

                    if (tower.lastFire >= fireDelay) {
                        const target = this.enemies.find(enemy => {
                            const dx = enemy.x - tower.x;
                            const dy = enemy.y - tower.y;
                            return Math.sqrt(dx * dx + dy * dy) < tower.range;
                        });

                        if (target) {
                            this.projectiles.push(new Projectile(tower, target));
                            tower.lastFire = 0;
                            this.playSound('shoot');
                        }
                    }
                });
            }

            updateProjectiles(deltaTime) {
                const speedFactor = deltaTime * 60;
                for (let i = this.projectiles.length - 1; i >= 0; i--) {
                    const projectile = this.projectiles[i];

                    if (!projectile.target || projectile.target.health <= 0 || !this.enemies.includes(projectile.target)) {
                        this.projectiles.splice(i, 1);
                        continue;
                    }

                    const target = projectile.target;
                    const dx = target.x - projectile.x;
                    const dy = target.y - projectile.y;
                    const dist = Math.sqrt(dx * dx + dy * dy);

                    if (dist < projectile.speed * speedFactor) {
                        this.hitTarget(projectile);
                        this.projectiles.splice(i, 1);
                    } else {
                        const moveX = (dx / dist) * projectile.speed * speedFactor;
                        const moveY = (dy / dist) * projectile.speed * speedFactor;
                        projectile.x += moveX;
                        projectile.y += moveY;
                    }
                }
            }

            hitTarget(projectile) {
                if (projectile.type === 'splash') {
                    this.enemies.forEach(enemy => {
                        const dx = enemy.x - projectile.target.x;
                        const dy = enemy.y - projectile.target.y;
                        if (Math.sqrt(dx * dx + dy * dy) < projectile.splashRadius) {
                            enemy.health -= projectile.damage * 0.5;
                        }
                    });
                } else {
                    projectile.target.health -= projectile.damage;
                }
                this.playSound('hit');
            }

            checkGameOver() {
                if (this.lives <= 0 && this.gameState !== 'gameOver') {
                    this.gameOver();
                }
            }

            // ===============================================
            // RENDERING
            // ===============================================

            render() {
                this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
                this.renderGrid();
                this.renderPath();
                this.renderBase();
                this.renderTowers();
                this.renderEnemies();
                this.renderProjectiles();
                this.renderTowerPlacementPreview();
                this.renderUIOverlay();
            }

            renderGrid() {
                this.ctx.strokeStyle = '#222';
                this.ctx.lineWidth = 0.5;
                for (let x = 0; x < this.gridWidth; x++) {
                    this.ctx.beginPath();
                    this.ctx.moveTo(x * this.cellSize, 0);
                    this.ctx.lineTo(x * this.cellSize, this.canvas.height);
                    this.ctx.stroke();
                }
                for (let y = 0; y < this.gridHeight; y++) {
                    this.ctx.beginPath();
                    this.ctx.moveTo(0, y * this.cellSize);
                    this.ctx.lineTo(this.canvas.width, y * this.cellSize);
                    this.ctx.stroke();
                }
            }

            renderPath() {
                this.ctx.strokeStyle = '#555';
                this.ctx.lineWidth = this.cellSize * 0.6;
                this.ctx.lineCap = 'round';
                this.ctx.lineJoin = 'round';
                this.ctx.beginPath();

                if (this.path.length > 0) {
                    this.ctx.moveTo(this.path[0].x * this.cellSize + (this.cellSize / 2), this.path[0].y * this.cellSize + (this.cellSize / 2));
                    for (let i = 1; i < this.path.length; i++) {
                        this.ctx.lineTo(this.path[i].x * this.cellSize + (this.cellSize / 2), this.path[i].y * this.cellSize + (this.cellSize / 2));
                    }
                }
                this.ctx.stroke();
            }

            renderBase() {
                const lastPathPoint = this.path[this.path.length - 1];
                if (!lastPathPoint) return;

                this.ctx.fillStyle = '#0000ff';
                this.ctx.fillRect(
                    lastPathPoint.x * this.cellSize,
                    lastPathPoint.y * this.cellSize,
                    this.cellSize,
                    this.cellSize
                );

                this.ctx.fillStyle = '#ffffff';
                this.ctx.font = '14px Arial';
                this.ctx.textAlign = 'center';
                this.ctx.textBaseline = 'middle';
                this.ctx.fillText('BASE', lastPathPoint.x * this.cellSize + this.cellSize / 2, lastPathPoint.y * this.cellSize + this.cellSize / 2);
            }

            renderTowers() {
                for (const tower of this.towers) {
                    tower.draw(this.ctx, tower === this.selectedTower);
                }
            }

            renderEnemies() {
                for (const enemy of this.enemies) {
                    enemy.draw(this.ctx);
                }
            }

            renderProjectiles() {
                for (const projectile of this.projectiles) {
                    projectile.draw(this.ctx);
                }
            }

            renderTowerPlacementPreview() {
                if (!this.selectedTowerType || this.gameState !== 'playing') return;

                const gridX = Math.floor(this.mouse.x / this.cellSize);
                const gridY = Math.floor(this.mouse.y / this.cellSize);

                const existingTower = this.towers.find(t => t.gridX === gridX && t.gridY === gridY);
                const onPath = this.path.some(p => p.x === gridX && p.y === gridY);

                let canPlace = !existingTower && !onPath;

                const towerCostElement = document.querySelector(`.tower-btn[data-type="${this.selectedTowerType}"]`);
                const towerCost = towerCostElement ? parseInt(towerCostElement.dataset.cost) : 9999;
                if (this.money < towerCost) canPlace = false;

                this.ctx.strokeStyle = canPlace ? 'rgba(0, 255, 0, 0.7)' : 'rgba(255, 0, 0, 0.7)';
                this.ctx.lineWidth = 2;
                this.ctx.strokeRect(gridX * this.cellSize, gridY * this.cellSize, this.cellSize, this.cellSize);

                const tempTower = new Tower(this.selectedTowerType, gridX, gridY, this.cellSize);
                this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
                this.ctx.beginPath();
                this.ctx.arc(tempTower.x, tempTower.y, tempTower.range, 0, Math.PI * 2);
                this.ctx.stroke();
            }

            renderUIOverlay() {
                if (this.gameState === 'playing' && this.enemies.length === 0 && this.enemiesSpawned >= this.enemiesInWave) {
                    this.ctx.fillStyle = '#ffffff';
                    this.ctx.font = '24px Arial';
                    this.ctx.textAlign = 'center';
                    this.ctx.textBaseline = 'middle';
                    this.ctx.fillText('Press SPACE for Next Wave!', this.canvas.width / 2, this.canvas.height / 2 - 50);
                }
            }


            // ===============================================
            // UI & DATA MANAGEMENT
            // ===============================================

            updateUI() {
                document.getElementById('score').innerText = this.score;
                document.getElementById('money').innerText = this.money;
                document.getElementById('lives').innerText = this.lives;
                document.getElementById('waveCount').innerText = this.wave;
            }

            checkGameOver() {
                if (this.lives <= 0 && this.gameState !== 'gameOver') {
                    this.gameOver();
                }
            }

            loadHighScore() {
                const savedHighScore = localStorage.getItem('towerDefenseHighScore');
                if (savedHighScore) {
                    this.highScore = parseInt(savedHighScore);
                }
                document.getElementById('highScore').innerText = this.highScore;
            }

            saveHighScore() {
                if (this.score > this.highScore) {
                    this.highScore = this.score;
                    localStorage.setItem('towerDefenseHighScore', this.highScore);
                }
            }

            // ===============================================
            // AUDIO
            // ===============================================

            playSound(type) {
                // Cek dulu apakah sound system-nya ada dan aktif
                if (!this.audioContext || !this.settings.soundEnabled || this.settings.volume === 0) return;

                let baseFrequency = 440;
                let baseVolume = 0.1;
                let duration = 0.1;

                // >> BAGIAN INI HARUS DI AWAL FUNGSI playSound <<
                switch (type) {
                    case 'shoot': baseFrequency = 880; baseVolume = 0.08; duration = 0.05; break;
                    case 'hit': baseFrequency = 220; baseVolume = 0.15; duration = 0.1; break;
                    case 'build': baseFrequency = 660; baseVolume = 0.1; duration = 0.1; break;
                    case 'upgrade': baseFrequency = 780; baseVolume = 0.12; duration = 0.15; break;
                    case 'sell': baseFrequency = 180; baseVolume = 0.07; duration = 0.1; break;
                    case 'enemyDefeat': baseFrequency = 110; baseVolume = 0.2; duration = 0.1; break;
                    case 'boss': baseFrequency = 90; baseVolume = 0.3; duration = 0.3; break;
                    case 'error': baseFrequency = 100; baseVolume = 0.2; duration = 0.2; break;
                    case 'damage': baseFrequency = 60; baseVolume = 0.25; duration = 0.15; break;
                }
                // << AKHIR BAGIAN AWAL FUNGSI >>
    
                try {
                    const audioContext = this.audioContext;
                    const oscillator = audioContext.createOscillator();
                    const gainNode = audioContext.createGain();
                    const now = audioContext.currentTime;

                    // Atur parameter
                    oscillator.type = 'sine';
                    oscillator.frequency.setValueAtTime(baseFrequency, now);
                    // Tambahkan attack/decay agar suara tidak terlalu "klik"
                    gainNode.gain.setValueAtTime(0, now);
                    gainNode.gain.linearRampToValueAtTime(baseVolume * this.settings.volume, now + 0.01);
                    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + duration);

                    // Koneksi dan eksekusi
                    oscillator.connect(gainNode);
                    gainNode.connect(audioContext.destination);

                    oscillator.start(now);
                    oscillator.stop(now + duration); // Stop setelah durasi
        
                } catch (error) {
                    console.warn('Gagal memutar audio:', error);
                }
            }
        }

        // Global variable 'game' agar method onclick di HTML bisa bekerja.
        let game;

        window.addEventListener('DOMContentLoaded', () => {
            try {
                game = new TowerDefenseGame();

                // Event listener untuk tombol-tombol menu di HTML
                document.getElementById('startButton').addEventListener('click', () => game.startGame());
                document.getElementById('settingsButton').addEventListener('click', () => game.showSettings());
                document.getElementById('creditsButton').addEventListener('click', () => game.showCredits());
                document.getElementById('exitButton').addEventListener('click', () => game.exitGame());

                document.getElementById('resumeButton').addEventListener('click', () => game.resumeGame());
                document.getElementById('pauseSettingsButton').addEventListener('click', () => game.showSettings());
                document.getElementById('pauseToMenuButton').addEventListener('click', () => game.returnToMenu());

                document.getElementById('settingsBackButton').addEventListener('click', () => game.returnToMenu());
                document.getElementById('creditsBackButton').addEventListener('click', () => game.returnToMenu());

                document.getElementById('gameOverRestartButton').addEventListener('click', () => { game.restartGame(); game.startGame(); });
                document.getElementById('gameOverToMenuButton').addEventListener('click', () => game.returnToMenu());

                document.getElementById('volumeSlider').addEventListener('input', (e) => {
                this.settings.volume = parseFloat(e.target.value);
                this.music.volume = this.settings.volume; // Update volume musik
                });
                document.getElementById('pauseRestartButton').addEventListener('click', () => {
                this.restartGame();
                this.startGame();
                });

                // Pastikan hanya menu utama yang terlihat saat start
                document.getElementById('gameMenu').style.display = 'block';

                console.log('Tower Defense game initialized successfully');
            } catch (error) {
                console.error('Game initialization failed:', error);
                document.body.innerHTML = '<h1>Game failed to load. Check console (F12) for details.</h1>';
            }
        });