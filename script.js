
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// Game variables
let score = 0;
let coins = 0;
let lives = 3;
let level = 1;

let gameRunning = false;
let paused = false;

// Player
let mario = {
    x: 50,
    y: 300,
    width: 35,
    height: 45,
    speed: 5,
    velocityY: 0,
    jumping: false
};

// Physics
const gravity = 0.6;
const jumpPower = -12;

// Keyboard controls
let keys = {};

document.addEventListener("keydown", function(e) {
    keys[e.key] = true;
});

document.addEventListener("keyup", function(e) {
    keys[e.key] = false;
});

// Ground
const ground = {
    x: 0,
    y: 400,
    width: 900,
    height: 50
};

// Platforms
let platforms = [
    {x: 200, y: 330, width: 120, height: 15},
    {x: 400, y: 280, width: 120, height: 15},
    {x: 620, y: 330, width: 120, height: 15}
];

// Coins
let coinList = [
    {x: 230, y: 290, collected: false},
    {x: 440, y: 240, collected: false},
    {x: 660, y: 290, collected: false}
];

// Enemy
let enemy = {
    x: 500,
    y: 365,
    width: 35,
    height: 35,
    speed: 2
};

// Start button
$("#startBtn").click(function() {
    if (!gameRunning) {
        gameRunning = true;
        paused = false;
        requestAnimationFrame(gameLoop);
    }
});

// Pause button
$("#pauseBtn").click(function() {
    paused = !paused;
});

// Restart button
$("#restartBtn").click(function() {
    location.reload();
});

// Sound button (placeholder toggle)
$("#soundBtn").click(function() {
    $(this).text(
        $(this).text() === "Sound On" ? "Sound Off" : "Sound On"
    );
});

// Draw Mario
function drawMario() {
    ctx.fillStyle = "red";
    ctx.fillRect(mario.x, mario.y, mario.width, mario.height);

    ctx.fillStyle = "blue";
    ctx.fillRect(
        mario.x + 5,
        mario.y + 25,
        25,
        20
    );

    ctx.fillStyle = "black";
    ctx.fillRect(mario.x + 23, mario.y + 10, 5, 5);
}

// Draw ground
function drawGround() {
    ctx.fillStyle = "green";
    ctx.fillRect(
        ground.x,
        ground.y,
        ground.width,
        ground.height
    );
}

// Draw platforms
function drawPlatforms() {
    ctx.fillStyle = "brown";

    platforms.forEach(function(p) {
        ctx.fillRect(p.x, p.y, p.width, p.height);
    });
}

// Draw coins
function drawCoins() {
    coinList.forEach(function(c) {
        if (!c.collected) {
            ctx.fillStyle = "gold";
            ctx.beginPath();
            ctx.arc(c.x, c.y, 10, 0, Math.PI * 2);
            ctx.fill();
        }
    });
}

// Draw enemy
function drawEnemy() {
    ctx.fillStyle = "purple";
    ctx.fillRect(
        enemy.x,
        enemy.y,
        enemy.width,
        enemy.height
    );
}

// Move Mario
function moveMario() {

    if (keys["ArrowRight"]) {
        mario.x += mario.speed;
    }

    if (keys["ArrowLeft"]) {
        mario.x -= mario.speed;
    }

    if (
        (keys[" "] || keys["ArrowUp"]) &&
        !mario.jumping
    ) {
        mario.velocityY = jumpPower;
        mario.jumping = true;
    }

    // Gravity
    mario.velocityY += gravity;
    mario.y += mario.velocityY;

    // Ground collision
    if (mario.y + mario.height >= ground.y) {
        mario.y = ground.y - mario.height;
        mario.velocityY = 0;
        mario.jumping = false;
    }

    // Platform collision
    platforms.forEach(function(p) {

        if (
            mario.x + mario.width > p.x &&
            mario.x < p.x + p.width &&
            mario.y + mario.height >= p.y &&
            mario.y + mario.height <= p.y + 15 &&
            mario.velocityY >= 0
        ) {
            mario.y = p.y - mario.height;
            mario.velocityY = 0;
            mario.jumping = false;
        }

    });

    // Screen boundaries
    mario.x = Math.max(
        0,
        Math.min(canvas.width - mario.width, mario.x)
    );
}

// Coin collision
function collectCoins() {

    coinList.forEach(function(c) {

        if (!c.collected &&
            mario.x < c.x + 10 &&
            mario.x + mario.width > c.x - 10 &&
            mario.y < c.y + 10 &&
            mario.y + mario.height > c.y - 10
        ) {
            c.collected = true;
            coins++;
            score += 10;
        }

    });

    $("#score").text(score);
    $("#coins").text(coins);
}

// Enemy movement
function moveEnemy() {

    enemy.x += enemy.speed;

    if (enemy.x > 800 || enemy.x < 400) {
        enemy.speed *= -1;
    }

    // Enemy collision
    if (
        mario.x < enemy.x + enemy.width &&
        mario.x + mario.width > enemy.x &&
        mario.y < enemy.y + enemy.height &&
        mario.y + mario.height > enemy.y
    ) {
        lives--;
        $("#lives").text(lives);

        mario.x = 50;
        mario.y = 300;
        mario.velocityY = 0;

        if (lives <= 0) {
            gameRunning = false;
            alert("GAME OVER!");
        }
    }
}

// Draw everything
function drawGame() {

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Sky
    ctx.fillStyle = "#87CEEB";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawGround();
    drawPlatforms();
    drawCoins();
    drawEnemy();
    drawMario();
}

// Main game loop
function gameLoop() {

    if (!gameRunning) return;

    if (!paused) {
        moveMario();
        moveEnemy();
        collectCoins();
        drawGame();
    }

    requestAnimationFrame(gameLoop);
}

// Initial screen
drawGame();
