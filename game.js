// ============================================
//  🧑‍🌾 FARMER MARIO - Gra platformowa 🧟
// ============================================
// Farmer biega i skacze jak Mario!
// Otwiera skrzynie z diamentami, ucieka przed zombie!
// Zombie gonią farmera!
// ============================================

// --- ELEMENTY HTML ---
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreDisplay = document.getElementById("score");
const heartsDisplay = document.getElementById("hearts");
const levelDisplay = document.getElementById("level");
const gameoverScreen = document.getElementById("gameover");
const startScreen = document.getElementById("startscreen");
const finalScoreDisplay = document.getElementById("final-score");
const finalLevelDisplay = document.getElementById("final-level");

// --- STAŁE GRY ---
const W = canvas.width;           // 800
const H = canvas.height;          // 500
const GRAVITY = 0.6;              // siła grawitacji
const JUMP_FORCE = -12;           // siła skoku
const MOVE_SPEED = 4;             // prędkość farmera
const GROUND_Y = H - 50;         // poziom ziemi
const TILE = 40;                  // rozmiar bloku

// --- FARMER (gracz) ---
let farmer = {};

// --- STAN GRY ---
let platforms = [];    // platformy
let chests = [];       // skrzynie z diamentami
let zombies = [];      // zombie - gonią farmera!
let particles = [];    // efekty wizualne
let floatingTexts = []; // unosząca się informacja (+25, +❤️)
let bgElements = [];   // tło
let camera = { x: 0 };
let level = 1;
let mapWidth = 2400;
let gameRunning = false;
let keys = {};

// ============================================
// FUNKCJE POMOCNICZE
// ============================================

function random(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomFloat(min, max) {
    return Math.random() * (max - min) + min;
}

// Odległość między dwoma punktami
function distance(x1, y1, x2, y2) {
    return Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
}

// ============================================
// GENEROWANIE TŁA
// ============================================

function generateBackground() {
    bgElements = [];

    // Góry w tle
    for (let i = 0; i < mapWidth; i += random(150, 300)) {
        bgElements.push({
            type: "mountain",
            x: i,
            width: random(200, 400),
            height: random(120, 220),
            color: random(0, 1) ? "#2c3e50" : "#34495e"
        });
    }

    // Chmury
    for (let i = 0; i < mapWidth; i += random(100, 250)) {
        bgElements.push({
            type: "cloud",
            x: i,
            y: random(30, 130),
            width: random(80, 150)
        });
    }

    // Drzewa
    for (let i = 100; i < mapWidth; i += random(120, 280)) {
        bgElements.push({
            type: "tree",
            x: i,
            height: random(60, 120)
        });
    }

    // Krzewy
    for (let i = 50; i < mapWidth; i += random(80, 200)) {
        bgElements.push({
            type: "bush",
            x: i,
            width: random(40, 70)
        });
    }
}

// ============================================
// GENEROWANIE PLATFORM
// ============================================

function generatePlatforms() {
    platforms = [];

    // Ziemia na dole
    for (let x = 0; x < mapWidth; x += TILE) {
        if (level >= 3 && random(1, 20) === 1 && x > 200) continue; // dziury
        platforms.push({ x, y: GROUND_Y, w: TILE, h: 50, type: "ground" });
    }

    // Platformy w powietrzu
    let platCount = 8 + level * 3;
    for (let i = 0; i < platCount; i++) {
        platforms.push({
            x: random(100, mapWidth - 200),
            y: random(GROUND_Y - 200, GROUND_Y - 80),
            w: random(2, 5) * TILE,
            h: 15,
            type: "floating"
        });
    }

    // Schodki
    let stairCount = 2 + level;
    for (let s = 0; s < stairCount; s++) {
        let startX = random(300, mapWidth - 400);
        let steps = random(3, 5);
        for (let i = 0; i < steps; i++) {
            platforms.push({
                x: startX + i * 50,
                y: GROUND_Y - 40 - i * 40,
                w: TILE,
                h: 15,
                type: "floating"
            });
        }
    }
}

// ============================================
// GENEROWANIE SKRZYŃ (zamiast wolnych diamentów)
// ============================================

function generateChests() {
    chests = [];
    let count = 4 + level * 2; // mało skrzyń = trudniej zdobyć punkty

    // Część skrzyń na ziemi, część na platformach
    for (let i = 0; i < count; i++) {
        let onPlatform = random(0, 2) === 0 && platforms.length > 0;
        let cx, cy;

        if (onPlatform) {
            // Losowa platforma (nie ziemia)
            let floatingPlats = platforms.filter(p => p.type === "floating");
            if (floatingPlats.length > 0) {
                let plat = floatingPlats[random(0, floatingPlats.length - 1)];
                cx = plat.x + random(5, Math.max(5, plat.w - 35));
                cy = plat.y - 30;
            } else {
                cx = random(100, mapWidth - 100);
                cy = GROUND_Y - 30;
            }
        } else {
            cx = random(100, mapWidth - 100);
            cy = GROUND_Y - 30;
        }

        chests.push({
            x: cx,
            y: cy,
            w: 30,
            h: 28,
            opened: false,
            openAnim: 0,       // animacja otwierania (0-20)
            shimmer: randomFloat(0, Math.PI * 2) // faza migotania
        });
    }
}

// ============================================
// GENEROWANIE ZOMBIE (teraz gonią farmera!)
// ============================================

function generateZombies() {
    zombies = [];
    let count = 3 + level * 2;

    for (let i = 0; i < count; i++) {
        let zx = random(300, mapWidth - 100);
        zombies.push({
            x: zx,
            y: GROUND_Y - 40,
            w: 35,
            h: 40,
            vx: 0,
            vy: 0,
            onGround: false,
            power: random(2, 4 + level) * 25, // silniejsze zombie!
            // Prędkość gonienia - rośnie z poziomem, ale zawsze wolniejszy od farmera
            chaseSpeed: randomFloat(0.8, 1.5 + level * 0.15),
            direction: 1,
            animFrame: 0,
            // Zombie "widzi" farmera w tym zasięgu
            detectRange: random(250, 450),
            // Czy zombie aktualnie goni farmera
            chasing: false,
            // Cooldown na skok zombie
            jumpCooldown: 0
        });
    }
}

// ============================================
// EFEKTY WIZUALNE
// ============================================

// Iskry po otwarciu skrzyni
function spawnChestSparkles(x, y) {
    for (let i = 0; i < 12; i++) {
        particles.push({
            x, y,
            vx: randomFloat(-3, 3),
            vy: randomFloat(-5, -2),
            life: 35,
            color: random(0, 1) ? "#f1c40f" : "#e67e22",
            size: random(3, 7)
        });
    }
}

// Diament wylatuje ze skrzyni
function spawnDiamondBurst(x, y) {
    for (let i = 0; i < 6; i++) {
        particles.push({
            x, y,
            vx: randomFloat(-2, 2),
            vy: randomFloat(-6, -3),
            life: 30,
            color: "#00d4ff",
            size: random(4, 8)
        });
    }
}

// Gwiazdki po pokonaniu zombie
function spawnStars(x, y) {
    for (let i = 0; i < 12; i++) {
        particles.push({
            x, y,
            vx: randomFloat(-4, 4),
            vy: randomFloat(-5, -1),
            life: 40,
            color: "#2ecc71",
            size: random(4, 8)
        });
    }
}

// Czerwone iskry po obrażeniach
function spawnDamage(x, y) {
    for (let i = 0; i < 10; i++) {
        particles.push({
            x, y,
            vx: randomFloat(-3, 3),
            vy: randomFloat(-4, 0),
            life: 25,
            color: "#e74c3c",
            size: random(3, 7)
        });
    }
}

// Unoszący się tekst (+25, +❤️ itp.)
function spawnFloatingText(x, y, text, color) {
    floatingTexts.push({
        x, y, text, color,
        life: 60,
        vy: -1.5
    });
}

// ============================================
// INICJALIZACJA FARMERA
// ============================================

function initFarmer() {
    farmer = {
        x: 60,
        y: GROUND_Y - 45,
        w: 30,
        h: 42,
        vx: 0,
        vy: 0,
        onGround: false,
        facing: 1,
        score: 0,
        hearts: 5,
        walkFrame: 0,
        walkTimer: 0,
        invincible: 0
    };
}

// ============================================
// STEROWANIE
// ============================================

document.addEventListener("keydown", function (e) {
    keys[e.key] = true;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) {
        e.preventDefault();
    }
});

document.addEventListener("keyup", function (e) {
    keys[e.key] = false;
});

// ============================================
// FIZYKA FARMERA
// ============================================

function updateFarmer() {
    // Ruch lewo/prawo
    farmer.vx = 0;
    if (keys["ArrowLeft"]) {
        farmer.vx = -MOVE_SPEED;
        farmer.facing = -1;
    }
    if (keys["ArrowRight"]) {
        farmer.vx = MOVE_SPEED;
        farmer.facing = 1;
    }

    // Skok
    if ((keys["ArrowUp"] || keys[" "]) && farmer.onGround) {
        farmer.vy = JUMP_FORCE;
        farmer.onGround = false;
    }

    // Grawitacja
    farmer.vy += GRAVITY;

    // Ruszamy farmera
    farmer.x += farmer.vx;
    farmer.y += farmer.vy;

    // Granice mapy
    if (farmer.x < 0) farmer.x = 0;
    if (farmer.x > mapWidth - farmer.w) farmer.x = mapWidth - farmer.w;

    // Kolizje z platformami
    farmer.onGround = false;
    for (let p of platforms) {
        if (farmer.vy >= 0 &&
            farmer.x + farmer.w > p.x &&
            farmer.x < p.x + p.w &&
            farmer.y + farmer.h >= p.y &&
            farmer.y + farmer.h <= p.y + p.h + farmer.vy + 2) {
            farmer.y = p.y - farmer.h;
            farmer.vy = 0;
            farmer.onGround = true;
        }
    }

    // Spadanie w przepaść
    if (farmer.y > H + 50) {
        farmer.hearts -= 1;
        spawnDamage(farmer.x, H);
        if (farmer.hearts <= 0) { gameOver(); return; }
        farmer.x = 60;
        farmer.y = GROUND_Y - 100;
        farmer.vy = 0;
    }

    // Animacja chodzenia
    if (Math.abs(farmer.vx) > 0 && farmer.onGround) {
        farmer.walkTimer++;
        if (farmer.walkTimer >= 8) {
            farmer.walkTimer = 0;
            farmer.walkFrame = (farmer.walkFrame + 1) % 4;
        }
    } else if (farmer.onGround) {
        farmer.walkFrame = 0;
    }

    if (farmer.invincible > 0) farmer.invincible--;
}

// ============================================
// RUCH ZOMBIE - GONIENIE FARMERA!
// ============================================

function updateZombies() {
    for (let z of zombies) {
        // Odległość do farmera
        let distToFarmer = distance(
            z.x + z.w / 2, z.y + z.h / 2,
            farmer.x + farmer.w / 2, farmer.y + farmer.h / 2
        );

        // Zombie wykrywa farmera w zasięgu
        z.chasing = distToFarmer < z.detectRange;

        if (z.chasing) {
            // === GONIENIE FARMERA ===
            let farmerCenterX = farmer.x + farmer.w / 2;
            let zombieCenterX = z.x + z.w / 2;

            // Idź w stronę farmera
            if (farmerCenterX < zombieCenterX - 5) {
                z.vx = -z.chaseSpeed;
                z.direction = -1;
            } else if (farmerCenterX > zombieCenterX + 5) {
                z.vx = z.chaseSpeed;
                z.direction = 1;
            } else {
                z.vx = 0;
            }

            // Zombie skacze gdy farmer jest wyżej i zombie stoi na ziemi
            if (farmer.y < z.y - 40 && z.onGround && z.jumpCooldown <= 0) {
                z.vy = JUMP_FORCE * 0.8; // zombie skacze trochę słabiej
                z.onGround = false;
                z.jumpCooldown = 60; // cooldown na skok (1 sekunda)
            }

            // Zombie skacze gdy napotka krawędź i goni farmera
            if (z.onGround && z.jumpCooldown <= 0) {
                // Sprawdź czy przed zombie jest przepaść
                let checkX = z.x + (z.direction > 0 ? z.w + 5 : -5);
                let groundAhead = false;
                for (let p of platforms) {
                    if (checkX >= p.x && checkX <= p.x + p.w &&
                        Math.abs(p.y - GROUND_Y) < 10) {
                        groundAhead = true;
                        break;
                    }
                }
                // Jeśli nie ma ziemi przed zombie, skacze
                if (!groundAhead && distToFarmer < 200) {
                    z.vy = JUMP_FORCE * 0.7;
                    z.onGround = false;
                    z.jumpCooldown = 45;
                }
            }
        } else {
            // === PATROL (gdy farmer daleko) ===
            // Zombie chodzi losowo w lewo-prawo
            z.vx = z.chaseSpeed * 0.5 * z.direction;

            // Co jakiś czas zmienia kierunek
            if (random(1, 120) === 1) {
                z.direction *= -1;
            }
        }

        // Grawitacja na zombie
        z.vy += GRAVITY;

        // Ruszamy zombie
        z.x += z.vx;
        z.y += z.vy;

        // Granice mapy
        if (z.x < 0) { z.x = 0; z.direction = 1; }
        if (z.x > mapWidth - z.w) { z.x = mapWidth - z.w; z.direction = -1; }

        // Kolizje zombie z platformami
        z.onGround = false;
        for (let p of platforms) {
            if (z.vy >= 0 &&
                z.x + z.w > p.x &&
                z.x < p.x + p.w &&
                z.y + z.h >= p.y &&
                z.y + z.h <= p.y + p.h + z.vy + 2) {
                z.y = p.y - z.h;
                z.vy = 0;
                z.onGround = true;
            }
        }

        // Zombie spadający w przepaść - respawn
        if (z.y > H + 100) {
            z.x = random(200, mapWidth - 100);
            z.y = GROUND_Y - 100;
            z.vy = 0;
        }

        // Cooldown skoku
        if (z.jumpCooldown > 0) z.jumpCooldown--;

        // Animacja
        z.animFrame += z.chasing ? 0.1 : 0.05; // szybsza animacja gdy goni
    }
}

// ============================================
// KOLIZJE
// ============================================

function checkCollisions() {
    // --- Skrzynie ---
    for (let c of chests) {
        if (c.opened) continue;

        // Farmer dotyka skrzyni?
        if (farmer.x + farmer.w > c.x &&
            farmer.x < c.x + c.w &&
            farmer.y + farmer.h > c.y &&
            farmer.y < c.y + c.h) {
            // Otwieramy skrzynię!
            c.opened = true;
            farmer.score += 25;
            spawnChestSparkles(c.x + c.w / 2, c.y);
            spawnDiamondBurst(c.x + c.w / 2, c.y - 10);
            spawnFloatingText(c.x + c.w / 2, c.y - 20, "+25 💎", "#00d4ff");
        }
    }

    // --- Zombie ---
    if (farmer.invincible > 0) return;

    for (let i = zombies.length - 1; i >= 0; i--) {
        let z = zombies[i];
        if (farmer.x + farmer.w > z.x &&
            farmer.x < z.x + z.w &&
            farmer.y + farmer.h > z.y &&
            farmer.y < z.y + z.h) {

            if (farmer.score >= z.power) {
                // Farmer pokonuje zombie! Ale traci punkty równe mocy zombie
                farmer.score -= z.power;
                spawnStars(z.x + z.w / 2, z.y);
                spawnFloatingText(z.x + z.w / 2, z.y - 20, "-" + z.power + " ⚔️  +❤️", "#2ecc71");
                farmer.hearts = Math.min(farmer.hearts + 1, 10);
                zombies.splice(i, 1);
            } else {
                // Zombie rani farmera!
                farmer.hearts -= 1;
                farmer.invincible = 60;
                spawnDamage(farmer.x + farmer.w / 2, farmer.y);
                spawnFloatingText(farmer.x, farmer.y - 20, "-❤️", "#e74c3c");

                // Odrzucenie
                farmer.vy = -8;
                farmer.x += (farmer.x < z.x ? -40 : 40);

                if (farmer.hearts <= 0) { gameOver(); return; }
            }
        }
    }

    // --- Czy otwarto wszystkie skrzynie? ---
    let allOpened = chests.length > 0 && chests.every(c => c.opened);
    if (allOpened) {
        nextLevel();
    }
}

// ============================================
// NASTĘPNY POZIOM
// ============================================

function nextLevel() {
    level++;
    mapWidth += 400;
    spawnFloatingText(farmer.x, farmer.y - 40, "POZIOM " + level + "!", "#3498db");
    generatePlatforms();
    generateChests();
    generateZombies();
    generateBackground();
    farmer.x = 60;
    farmer.y = GROUND_Y - 100;
    farmer.vy = 0;
}

// ============================================
// KAMERA
// ============================================

function updateCamera() {
    let targetX = farmer.x - W / 3;
    camera.x += (targetX - camera.x) * 0.08;
    if (camera.x < 0) camera.x = 0;
    if (camera.x > mapWidth - W) camera.x = mapWidth - W;
}

// ============================================
// AKTUALIZACJA EFEKTÓW
// ============================================

function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
        let p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.15;
        p.life--;
        if (p.life <= 0) particles.splice(i, 1);
    }

    // Unoszące się teksty
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        let ft = floatingTexts[i];
        ft.y += ft.vy;
        ft.life--;
        if (ft.life <= 0) floatingTexts.splice(i, 1);
    }
}

// ============================================
// RYSOWANIE
// ============================================

let time = 0;

function draw() {
    time++;

    // --- Niebo ---
    let skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    skyGrad.addColorStop(0, "#1a1a4e");
    skyGrad.addColorStop(0.5, "#2d3a6e");
    skyGrad.addColorStop(1, "#4a6741");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    // --- Gwiazdy ---
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    for (let i = 0; i < 50; i++) {
        let sx = (i * 173 + 47) % W;
        let sy = (i * 89 + 23) % (H * 0.4);
        let twinkle = Math.sin(time * 0.03 + i) * 0.5 + 0.5;
        ctx.globalAlpha = twinkle * 0.8;
        ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;

    // --- Księżyc ---
    ctx.fillStyle = "#f5e6b8";
    ctx.beginPath();
    ctx.arc(W - 80, 60, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1a1a4e";
    ctx.beginPath();
    ctx.arc(W - 70, 55, 25, 0, Math.PI * 2);
    ctx.fill();

    // --- Tło (parallax) ---
    for (let bg of bgElements) {
        if (bg.type === "mountain") drawMountain(bg);
        else if (bg.type === "cloud") drawCloud(bg);
        else if (bg.type === "tree") drawTree(bg);
        else if (bg.type === "bush") drawBush(bg);
    }

    // --- Platformy ---
    for (let p of platforms) {
        let sx = p.x - camera.x;
        if (sx + p.w < -50 || sx > W + 50) continue;
        if (p.type === "ground") drawGroundBlock(sx, p.y, p.w, p.h);
        else drawFloatingPlatform(sx, p.y, p.w, p.h);
    }

    // --- Skrzynie ---
    for (let c of chests) {
        let sx = c.x - camera.x;
        if (sx < -40 || sx > W + 40) continue;
        drawChest(c, sx);
    }

    // --- Zombie ---
    for (let z of zombies) {
        let sx = z.x - camera.x;
        if (sx < -50 || sx > W + 50) continue;
        drawZombie(z, sx);
    }

    // --- Farmer ---
    drawFarmer();

    // --- Cząsteczki ---
    for (let p of particles) {
        let sx = p.x - camera.x;
        ctx.globalAlpha = p.life / 40;
        ctx.fillStyle = p.color;
        ctx.fillRect(sx - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // --- Unoszące się teksty ---
    for (let ft of floatingTexts) {
        let sx = ft.x - camera.x;
        ctx.globalAlpha = Math.min(1, ft.life / 20);
        ctx.font = "bold 16px Arial";
        ctx.textAlign = "center";
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, sx, ft.y);
    }
    ctx.globalAlpha = 1;

    // --- Wskaźniki zombie poza ekranem (strzałki ostrzegawcze) ---
    for (let z of zombies) {
        if (z.chasing) {
            let sx = z.x - camera.x;
            if (sx < 0) {
                // Zombie goni z lewej - strzałka ostrzegawcza
                ctx.fillStyle = "rgba(231, 76, 60, 0.7)";
                ctx.beginPath();
                ctx.moveTo(10, z.y + z.h / 2 - 8);
                ctx.lineTo(25, z.y + z.h / 2);
                ctx.lineTo(10, z.y + z.h / 2 + 8);
                ctx.fill();
                ctx.font = "bold 11px Arial";
                ctx.fillStyle = "#e74c3c";
                ctx.textAlign = "left";
                ctx.fillText("🧟 " + z.power, 28, z.y + z.h / 2 + 4);
            } else if (sx > W) {
                // Zombie goni z prawej
                ctx.fillStyle = "rgba(231, 76, 60, 0.7)";
                ctx.beginPath();
                ctx.moveTo(W - 10, z.y + z.h / 2 - 8);
                ctx.lineTo(W - 25, z.y + z.h / 2);
                ctx.lineTo(W - 10, z.y + z.h / 2 + 8);
                ctx.fill();
                ctx.font = "bold 11px Arial";
                ctx.fillStyle = "#e74c3c";
                ctx.textAlign = "right";
                ctx.fillText(z.power + " 🧟", W - 28, z.y + z.h / 2 + 4);
            }
        }
    }

    // --- Licznik skrzyń ---
    let chestsLeft = chests.filter(c => !c.opened).length;
    let chestsTotal = chests.length;
    ctx.font = "bold 14px Arial";
    ctx.textAlign = "center";
    ctx.fillStyle = "#e67e22";
    ctx.fillText("📦 " + (chestsTotal - chestsLeft) + " / " + chestsTotal, W / 2, H - 10);

    // --- HUD ---
    scoreDisplay.textContent = "⭐ " + farmer.score;
    levelDisplay.textContent = "Poziom: " + level;
    let h = "";
    for (let i = 0; i < farmer.hearts; i++) h += "❤️";
    heartsDisplay.textContent = h;
}

// ============================================
// RYSOWANIE ELEMENTÓW TŁA
// ============================================

function drawMountain(m) {
    let sx = m.x - camera.x * 0.3;
    ctx.fillStyle = m.color;
    ctx.beginPath();
    ctx.moveTo(sx, GROUND_Y);
    ctx.lineTo(sx + m.width / 2, GROUND_Y - m.height);
    ctx.lineTo(sx + m.width, GROUND_Y);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.3)";
    ctx.beginPath();
    ctx.moveTo(sx + m.width / 2 - 20, GROUND_Y - m.height + 30);
    ctx.lineTo(sx + m.width / 2, GROUND_Y - m.height);
    ctx.lineTo(sx + m.width / 2 + 20, GROUND_Y - m.height + 30);
    ctx.fill();
}

function drawCloud(c) {
    let sx = c.x - camera.x * 0.2 + Math.sin(time * 0.005 + c.x) * 10;
    ctx.fillStyle = "rgba(255,255,255,0.15)";
    ctx.beginPath();
    ctx.arc(sx, c.y, c.width * 0.25, 0, Math.PI * 2);
    ctx.arc(sx + c.width * 0.3, c.y - 10, c.width * 0.3, 0, Math.PI * 2);
    ctx.arc(sx + c.width * 0.6, c.y, c.width * 0.2, 0, Math.PI * 2);
    ctx.fill();
}

function drawTree(t) {
    let sx = t.x - camera.x * 0.7;
    ctx.fillStyle = "#5d4037";
    ctx.fillRect(sx - 6, GROUND_Y - t.height, 12, t.height);
    ctx.fillStyle = "#1b5e20";
    for (let i = 0; i < 3; i++) {
        let ly = GROUND_Y - t.height - 10 + i * 18;
        let lw = 40 - i * 6;
        ctx.fillRect(sx - lw / 2, ly - 25, lw, 25);
    }
    ctx.fillStyle = "#2e7d32";
    for (let i = 0; i < 3; i++) {
        let ly = GROUND_Y - t.height - 10 + i * 18;
        let lw = 30 - i * 6;
        ctx.fillRect(sx - lw / 2 + 3, ly - 22, lw - 6, 12);
    }
}

function drawBush(b) {
    let sx = b.x - camera.x * 0.8;
    ctx.fillStyle = "#2e7d32";
    ctx.beginPath();
    ctx.arc(sx, GROUND_Y - 5, b.width * 0.35, 0, Math.PI * 2);
    ctx.arc(sx + b.width * 0.4, GROUND_Y - 8, b.width * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#388e3c";
    ctx.beginPath();
    ctx.arc(sx + b.width * 0.2, GROUND_Y - 12, b.width * 0.25, 0, Math.PI * 2);
    ctx.fill();
}

// ============================================
// RYSOWANIE BLOKÓW
// ============================================

function drawGroundBlock(x, y, w, h) {
    ctx.fillStyle = "#8B4513";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#4CAF50";
    ctx.fillRect(x, y, w, 8);
    ctx.fillStyle = "#66BB6A";
    ctx.fillRect(x, y, w, 4);
    ctx.fillStyle = "#A0522D";
    ctx.fillRect(x + 5, y + 15, 6, 6);
    ctx.fillRect(x + 20, y + 25, 5, 5);
    ctx.fillRect(x + 30, y + 12, 4, 4);
}

function drawFloatingPlatform(x, y, w, h) {
    ctx.fillStyle = "#A67C52";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#C49A6C";
    ctx.fillRect(x, y, w, 5);
    ctx.strokeStyle = "#8B6B3D";
    ctx.lineWidth = 1;
    for (let lx = x + TILE; lx < x + w; lx += TILE) {
        ctx.beginPath();
        ctx.moveTo(lx, y);
        ctx.lineTo(lx, y + h);
        ctx.stroke();
    }
    ctx.fillStyle = "#7A5C3A";
    ctx.fillRect(x + 2, y + h, 6, 6);
    ctx.fillRect(x + w - 8, y + h, 6, 6);
}

// ============================================
// RYSOWANIE SKRZYNI (w stylu Minecraft!)
// ============================================

function drawChest(c, sx) {
    let sy = c.y;

    if (c.opened) {
        // === OTWARTA SKRZYNIA ===
        // Animacja otwierania
        if (c.openAnim < 20) c.openAnim++;

        // Dolna część skrzyni
        ctx.fillStyle = "#8B6914";
        ctx.fillRect(sx, sy + 8, c.w, c.h - 8);
        // Ciemniejszy brąz - bok
        ctx.fillStyle = "#6B4F10";
        ctx.fillRect(sx, sy + 8, c.w, 3);

        // Wieko otwarte (obrócone do tyłu)
        let lidAngle = Math.min(c.openAnim / 20, 1);
        ctx.fillStyle = "#A07818";
        ctx.fillRect(sx, sy + 8 - 12 * lidAngle, c.w, 10);

        // Puste wnętrze (ciemne)
        ctx.fillStyle = "#3d2b0a";
        ctx.fillRect(sx + 3, sy + 11, c.w - 6, c.h - 14);

        return;
    }

    // === ZAMKNIĘTA SKRZYNIA ===
    // Migotanie (skrzynia lśni zapraszająco)
    let shimmer = Math.sin(time * 0.08 + c.shimmer) * 0.15 + 0.85;
    ctx.globalAlpha = shimmer;

    // Dolna część
    ctx.fillStyle = "#8B6914";
    ctx.fillRect(sx, sy + 10, c.w, c.h - 10);

    // Górna część (wieko)
    ctx.fillStyle = "#A07818";
    ctx.fillRect(sx - 1, sy, c.w + 2, 12);

    // Zamek (złoty kwadrat na środku)
    ctx.fillStyle = "#FFD700";
    ctx.fillRect(sx + c.w / 2 - 4, sy + 8, 8, 8);
    ctx.fillStyle = "#B8860B";
    ctx.fillRect(sx + c.w / 2 - 2, sy + 10, 4, 4);

    // Metalowe okucia (paski)
    ctx.fillStyle = "#B8860B";
    ctx.fillRect(sx + 2, sy + 2, 2, c.h - 4);
    ctx.fillRect(sx + c.w - 4, sy + 2, 2, c.h - 4);

    // Detale drewna
    ctx.fillStyle = "#9A7418";
    ctx.fillRect(sx + 8, sy + 14, c.w - 16, 2);
    ctx.fillRect(sx + 8, sy + 20, c.w - 16, 2);

    ctx.globalAlpha = 1;

    // Mały blask nad skrzynią
    let sparkle = Math.sin(time * 0.1 + c.shimmer * 3) > 0.7;
    if (sparkle) {
        ctx.fillStyle = "#FFD700";
        ctx.fillRect(sx + c.w / 2 + random(-8, 8), sy - random(5, 15), 3, 3);
    }
}

// ============================================
// RYSOWANIE FARMERA
// ============================================

function drawFarmer() {
    let sx = farmer.x - camera.x;
    let sy = farmer.y;
    let f = farmer.facing;

    if (farmer.invincible > 0 && Math.floor(time / 4) % 2 === 0) return;

    ctx.save();
    if (f === -1) {
        ctx.translate(sx + farmer.w / 2, 0);
        ctx.scale(-1, 1);
        ctx.translate(-farmer.w / 2, 0);
        sx = 0;
    }

    let legOffset = 0;
    if (!farmer.onGround) legOffset = 5;
    else if (Math.abs(farmer.vx) > 0) legOffset = Math.sin(farmer.walkFrame * Math.PI / 2) * 6;

    // Nogi
    ctx.fillStyle = "#01050a";
    ctx.fillRect(sx + 4, sy + 28, 9, 14);
    ctx.fillRect(sx + 17, sy + 28, 9, 14);
    if (Math.abs(farmer.vx) > 0 || !farmer.onGround) {
        ctx.fillRect(sx + 4 - legOffset, sy + 32, 9, 10);
        ctx.fillRect(sx + 17 + legOffset, sy + 32, 9, 10);
    }

    // Buty
    ctx.fillStyle = "#5D4037";
    ctx.fillRect(sx + 2, sy + 38, 11, 4);
    ctx.fillRect(sx + 17, sy + 38, 11, 4);

    // Tułów
    ctx.fillStyle = "#D32F2F";
    ctx.fillRect(sx + 4, sy + 15, 22, 15);

    // Ogrodniczki
    ctx.fillStyle = "#01050a";
    ctx.fillRect(sx + 7, sy + 15, 4, 15);
    ctx.fillRect(sx + 19, sy + 15, 4, 15);

    // Guziki
    ctx.fillStyle = "#FFD600";
    ctx.fillRect(sx + 8, sy + 18, 2, 2);
    ctx.fillRect(sx + 20, sy + 18, 2, 2);

    // Ręce
    ctx.fillStyle = "#FFCC80";
    let armSwing = Math.sin(farmer.walkFrame * Math.PI / 2) * 4;
    ctx.fillRect(sx - 1, sy + 17 + armSwing, 5, 10);
    ctx.fillRect(sx + 26, sy + 17 - armSwing, 5, 10);

    // Głowa
    ctx.fillStyle = "#FFCC80";
    ctx.fillRect(sx + 6, sy + 2, 18, 14);

    // Oczy
    ctx.fillStyle = "#fc0808";
    ctx.fillRect(sx + 10, sy + 7, 3, 3);
    ctx.fillRect(sx + 18, sy + 7, 3, 3);

    // Uśmiech
    ctx.fillStyle = "#D32F2F";
    ctx.fillRect(sx + 12, sy + 12, 7, 2);

    // Czapka
    ctx.fillStyle = "#e2e62d";
    ctx.fillRect(sx + 3, sy - 2, 24, 6);
    ctx.fillRect(sx + 6, sy - 6, 18, 6);
    ctx.fillStyle = "#388E3C";
    ctx.fillRect(sx + 1, sy + 2, 12, 3);

    ctx.restore();
}

// ============================================
// RYSOWANIE ZOMBIE
// ============================================

function drawZombie(z, sx) {
    let sy = z.y;
    let dir = z.direction;
    let wobble = Math.sin(z.animFrame * 3) * 2;

    ctx.save();
    if (dir === -1) {
        ctx.translate(sx + z.w / 2, 0);
        ctx.scale(-1, 1);
        ctx.translate(-z.w / 2, 0);
        sx = 0;
    }

    // Oczy zombie świecą na czerwono gdy goni farmera
    let eyeGlow = z.chasing ? Math.sin(time * 0.2) * 0.3 + 0.7 : 0;

    // Nogi (szybsze kołysanie gdy goni)
    let legAnim = z.chasing ? Math.sin(z.animFrame * 6) * 4 : 0;
    ctx.fillStyle = "#4a6741";
    ctx.fillRect(sx + 4, sy + 26 + legAnim, 10, 14);
    ctx.fillRect(sx + 20, sy + 26 - legAnim, 10, 14);

    // Buty
    ctx.fillStyle = "#333";
    ctx.fillRect(sx + 3, sy + 36, 12, 4);
    ctx.fillRect(sx + 19, sy + 36, 12, 4);

    // Tułów
    ctx.fillStyle = "#6d8b5e";
    ctx.fillRect(sx + 4, sy + 12, 26, 16);

    // Ręce wyciągnięte do przodu
    let armReach = z.chasing ? 12 : 8; // dalej wyciągnięte gdy goni
    ctx.fillStyle = "#7a9b6a";
    ctx.fillRect(sx + 26, sy + 10 + wobble, armReach, 6);
    ctx.fillRect(sx + 26, sy + 18 + wobble, armReach, 6);

    // Głowa
    ctx.fillStyle = "#7a9b6a";
    ctx.fillRect(sx + 5, sy - 2, 22, 16);

    // Oczy
    if (z.chasing && eyeGlow > 0.5) {
        // Świecące oczy!
        ctx.fillStyle = "#ff3333";
        ctx.shadowColor = "#ff0000";
        ctx.shadowBlur = 8;
    } else {
        ctx.fillStyle = "#ff0000";
    }
    ctx.fillRect(sx + 9, sy + 4, 4, 4);
    ctx.fillRect(sx + 19, sy + 4, 4, 4);
    ctx.shadowBlur = 0;

    // Źrenice
    ctx.fillStyle = "#8b0000";
    ctx.fillRect(sx + 10, sy + 5, 2, 2);
    ctx.fillRect(sx + 20, sy + 5, 2, 2);

    // Usta
    ctx.fillStyle = "#2e3d28";
    ctx.fillRect(sx + 10, sy + 10, 3, 2);
    ctx.fillRect(sx + 15, sy + 11, 5, 2);
    ctx.fillRect(sx + 22, sy + 10, 2, 2);

    ctx.restore();

    // --- Moc zombie nad głową ---
    let textX = z.x - camera.x + z.w / 2;
    ctx.font = "bold 13px Arial";
    ctx.textAlign = "center";
    let label = z.chasing ? "⚡" + z.power : "" + z.power;
    let textWidth = ctx.measureText(label).width + 8;
    ctx.fillStyle = z.chasing ? "rgba(180, 30, 30, 0.7)" : "rgba(0,0,0,0.6)";
    ctx.fillRect(textX - textWidth / 2, z.y - 16, textWidth, 16);
    if (z.power <= 50) ctx.fillStyle = "#f1c40f";
    else if (z.power <= 100) ctx.fillStyle = "#e67e22";
    else ctx.fillStyle = "#e74c3c";
    ctx.fillText(label, textX, z.y - 4);
}

// ============================================
// GAME OVER / START / RESTART
// ============================================

function gameOver() {
    gameRunning = false;
    finalScoreDisplay.textContent = farmer.score;
    finalLevelDisplay.textContent = level;
    gameoverScreen.style.display = "flex";
}

function startGame() {
    startScreen.style.display = "none";
    restartGame();
}

function restartGame() {
    level = 1;
    mapWidth = 2400;
    initFarmer();
    particles = [];
    floatingTexts = [];
    generatePlatforms();
    generateChests();
    generateZombies();
    generateBackground();
    camera.x = 0;
    gameoverScreen.style.display = "none";
    gameRunning = true;
}

// ============================================
// GŁÓWNA PĘTLA GRY
// ============================================

function gameLoop() {
    if (gameRunning) {
        updateFarmer();
        updateZombies();
        checkCollisions();
        updateCamera();
        updateParticles();
        draw();
    }
    requestAnimationFrame(gameLoop);
}

// --- START ---
requestAnimationFrame(gameLoop);
