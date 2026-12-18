
/* PIXEL QUEST - Mario-style platform adventure
   Move: Arrow keys or A/D
   Jump: Space or Up
   Fire: F
   Pause: P
*/

$(function () {

    const canvas = document.getElementById("game");
    const ctx = canvas.getContext("2d");

    const W = canvas.width;
    const H = canvas.height;

    const $screen = $("#screen");
    const $toast = $("#toast");

    let state = "title";
    let levelIndex = 0;

    let score = 0;
    let coins = 0;
    let lives = 3;

    let soundOn = true;
    let audioCtx = null;

    let camera = 0;
    let lastTime = 0;
    let toastTimer;

    const keys = {};
    const gravity = 1750;

    // THREE GAME WORLDS

    const worlds = [

        {
            name: "FOREST",
            sky: "#76d7ff",
            far: "#a1e6c1",
            ground: "#58b84f",
            top: "#a3e56d",
            length: 2600,

            platforms: [
                [340,390,130,18],
                [570,330,130,18],
                [820,385,150,18],
                [1080,320,140,18],
                [1370,380,130,18],
                [1630,315,160,18],
                [1950,375,130,18],
                [2220,320,140,18]
            ],

            hazards: [
                [700,500,85,30],
                [1190,500,95,30],
                [1810,500,95,30]
            ],

            enemyXs: [470,930,1510,2050],

            coinXs: [
                250,385,420,610,650,
                870,1120,1410,1660,1990,2260
            ]
        },

        {
            name: "DESERT",
            sky: "#f6bd70",
            far: "#f9dc9c",
            ground: "#c88b45",
            top: "#f0c36b",
            length: 2900,

            platforms: [
                [300,390,140,18],
                [560,325,120,18],
                [790,370,140,18],
                [1050,300,150,18],
                [1370,365,140,18],
                [1640,300,140,18],
                [1930,360,150,18],
                [2260,300,150,18],
                [2540,370,130,18]
            ],

            hazards: [
                [650,500,100,30],
                [1170,500,110,30],
                [1760,500,100,30],
                [2160,500,90,30]
            ],

            enemyXs: [430,890,1450,2000,2450],

            coinXs: [
                220,340,600,830,1090,
                1410,1680,1970,2300,2570
            ]
        },

        {
            name: "LAVA CASTLE",
            sky: "#402c59",
            far: "#775078",
            ground: "#49394e",
            top: "#e36a48",
            length: 3000,

            platforms: [
                [310,390,130,18],
                [550,320,130,18],
                [800,375,130,18],
                [1050,300,150,18],
                [1350,365,130,18],
                [1610,295,150,18],
                [1900,360,130,18],
                [2200,300,150,18],
                [2510,370,140,18]
            ],

            hazards: [
                [650,500,100,30],
                [1150,500,110,30],
                [1740,500,100,30],
                [2130,500,110,30],
                [2430,500,80,30]
            ],

            enemyXs: [450,900,1450,1980,2400],

            coinXs: [
                220,350,590,840,1090,
                1390,1650,1930,2240,2540
            ]
        }

    ];

    let world;
    let player;
    let platforms;
    let enemies;
    let pickups;
    let hazards;
    let portal;
    let boss;
    let particles;
    let fireballs;


    // SOUND EFFECTS

    function beep(freq=500, duration=.08, type="square") {

        if (!soundOn) return;

        try {

            audioCtx = audioCtx ||
                new (window.AudioContext || window.webkitAudioContext)();

            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();

            osc.type = type;
            osc.frequency.value = freq;

            gain.gain.setValueAtTime(.06, audioCtx.currentTime);

            gain.gain.exponentialRampToValueAtTime(
                .001,
                audioCtx.currentTime + duration
            );

            osc.connect(gain);
            gain.connect(audioCtx.destination);

            osc.start();
            osc.stop(audioCtx.currentTime + duration);

        } catch(e) {}

    }


    // SHOW MESSAGE

    function showToast(message) {

        $toast.text(message).addClass("show");

        clearTimeout(toastTimer);

        toastTimer = setTimeout(() => {
            $toast.removeClass("show");
        }, 1250);

    }


    // UPDATE SCORE AND HUD

    function updateHud() {

        $("#levelName").text(
            (levelIndex + 1) + " · " + world.name
        );

        $("#score").text(
            String(score).padStart(6, "0")
        );

        $("#coins").text(coins);

        $("#lives").text(
            "♥ ".repeat(Math.max(0, lives)).trim() || "—"
        );

        $("#power").text(
            player ?
            (
                player.fire > 0 ? "FIRE" :
                player.shield > 0 ? "SHIELD" :
                player.speed > 1 ? "SPEED" :
                "NORMAL"
            ) : "NORMAL"
        );

    }


    // CREATE LEVEL

    function makeLevel(index) {

        levelIndex = index;
        world = worlds[index];

        camera = 0;

        player = {
            x: 55,
            y: 390,
            w: 30,
            h: 42,
            vx: 0,
            vy: 0,
            onGround: false,
            face: 1,
            invuln: 0,
            shield: 0,
            speed: 1,
            fire: 0,
            fireCooldown: 0,
            anim: 0,
            land: 0
        };

        platforms = [
            {x:0, y:470, w:world.length, h:70},
            ...world.platforms.map(p => ({
                x:p[0],
                y:p[1],
                w:p[2],
                h:p[3]
            }))
        ];

        hazards = world.hazards.map(h => ({
            x:h[0],
            y:h[1],
            w:h[2],
            h:h[3]
        }));

        enemies = world.enemyXs.map((x,i) => ({
            x,
            y:430,
            w:34,
            h:34,
            vx:i % 2 ? -65 : 65,
            alive:true,
            base:x
        }));

        pickups = world.coinXs.map((x,i) => ({
            x,
            y:i % 3 === 0 ? 350 :
              (i % 3 === 1 ? 420 : 285),
            type:i === world.coinXs.length - 1 ?
                "gem" : "coin",
            taken:false,
            phase:Math.random() * 6
        }));

        // Power-ups

        pickups.push({
            x:world.platforms[2][0] + 55,
            y:world.platforms[2][1] - 32,
            type:"mushroom",
            taken:false,
            phase:0
        });

        pickups.push({
            x:world.platforms[5][0] + 60,
            y:world.platforms[5][1] - 32,
            type:"shield",
            taken:false,
            phase:0
        });

        pickups.push({
            x:world.platforms[3][0] + 35,
            y:world.platforms[3][1] - 32,
            type:"fire",
            taken:false,
            phase:0
        });

        fireballs = [];

        portal = {
            x:world.length - 110,
            y:390,
            w:48,
            h:80
        };

        boss = index === 2 ? {
            x:world.length - 370,
            y:390,
            w:72,
            h:80,
            hp:5,
            vx:75,
            active:false,
            hitFlash:0
        } : null;

        particles = [];

        updateHud();

    }


    // START GAME

    function startGame() {

        score = 0;
        coins = 0;
        lives = 3;

        makeLevel(0);

        state = "playing";

        $screen.addClass("hidden");

        beep(660, .12);

    }


    // DISPLAY SCREEN

    function overlay(title, text, button="PLAY AGAIN") {

        $("#screenTitle").text(title);
        $("#screenText").text(text);
        $("#mainBtn").text(button);

        $screen.removeClass("hidden");

    }


    // FINISH LEVEL

    function finishLevel() {

        if (levelIndex < 2) {

            state = "between";

            overlay(
                "WORLD CLEARED!",
                `Great run! Your score is ${score}. Get ready for ${worlds[levelIndex+1].name}.`,
                "NEXT WORLD"
            );

        } else {

            state = "won";

            localStorage.setItem(
                "pixelQuestBest",
                Math.max(
                    score,
                    Number(localStorage.getItem("pixelQuestBest") || 0)
                )
            );

            overlay(
                "YOU DID IT!",
                `You conquered all three worlds! Final score: ${score}. Best: ${localStorage.getItem("pixelQuestBest")}.`,
                "PLAY AGAIN"
            );

        }

        beep(880, .25, "triangle");

    }


    // LOSE A LIFE

    function loseLife() {

        if (player.invuln > 0) return;

        if (player.shield > 0) {

            player.shield = 0;
            player.invuln = 1.2;

            showToast("SHIELD SAVED YOU!");

            beep(260, .15);

            return;
        }

        lives--;

        updateHud();

        beep(130, .3, "sawtooth");

        if (lives <= 0) {

            state = "over";

            overlay(
                "GAME OVER",
                "Your adventure ended. Try again and beat your high score!",
                "RESTART"
            );

        } else {

            player.x = Math.max(35, camera + 55);
            player.y = 350;
            player.vx = 0;
            player.vy = 0;
            player.invuln = 1.7;

            showToast("OOPS! ONE LIFE LOST");

        }

    }


    // COLLISION DETECTION

    function rects(a,b) {

        return (
            a.x < b.x + b.w &&
            a.x + a.w > b.x &&
            a.y < b.y + b.h &&
            a.y + a.h > b.y
        );

    }


    // PARTICLES

    function addParticles(x,y,color,count=8) {

        for (let i=0; i<count; i++) {

            particles.push({
                x,
                y,
                vx:(Math.random()-.5)*180,
                vy:-Math.random()*180,
                life:.5,
                color
            });

        }

    }


    // GAME UPDATE

    function update(dt) {

        if (state !== "playing") return;

        const left = keys.ArrowLeft || keys.KeyA;
        const right = keys.ArrowRight || keys.KeyD;

        const jump =
            keys.Space || keys.ArrowUp || keys.KeyW;

        const accel = player.speed > 1 ? 1.35 : 1;

        if (left) {

            player.vx = -245 * accel;
            player.face = -1;

        } else if (right) {

            player.vx = 245 * accel;
            player.face = 1;

        } else {

            player.vx *= Math.pow(.001, dt);

        }

        // JUMP

        if (jump && player.onGround) {

            player.vy = -650;
            player.onGround = false;
            player.land = 0;

            beep(420, .07);

        }

        // FIRE POWER TIMER

        if (player.fire > 0) {
            player.fire = Math.max(0, player.fire - dt);
        }

        if (player.fireCooldown > 0) {
            player.fireCooldown -= dt;
        }

        // SHOOT FIREBALL

        if (
            (keys.KeyF || keys.KeyX) &&
            player.fire > 0 &&
            player.fireCooldown <= 0
        ) {

            fireballs.push({
                x:player.face > 0 ?
                    player.x + player.w :
                    player.x - 10,

                y:player.y + 18,
                w:18,
                h:18,
                vx:player.face * 470,
                life:1.5
            });

            player.fireCooldown = .32;

            beep(520, .08, "sawtooth");

        }

        if (player.onGround) {
            player.land = Math.min(1, player.land + dt * 8);
        }

        // GRAVITY AND MOVEMENT

        player.vy += gravity * dt;

        player.x += player.vx * dt;
        player.y += player.vy * dt;

        player.x = Math.max(
            0,
            Math.min(world.length - player.w, player.x)
        );

        player.onGround = false;

        // PLATFORM COLLISION

        for (const p of platforms) {

            if (
                player.x + player.w > p.x &&
                player.x < p.x + p.w &&
                player.y + player.h > p.y &&
                player.y + player.h <
                    p.y + p.h + Math.max(12, player.vy * dt + 8) &&
                player.vy >= 0
            ) {

                player.y = p.y - player.h;
                player.vy = 0;
                player.onGround = true;

            }

        }

        if (player.y > H + 100) {
            loseLife();
            return;
        }

        if (player.invuln > 0) {
            player.invuln -= dt;
        }

        if (player.shield > 0) {
            player.shield -= dt;
        }

        if (player.speed > 1) {
            player.speed = Math.max(1, player.speed - dt * .16);
        }

        player.anim += dt * Math.abs(player.vx) * .055;


        // ENEMY MOVEMENT AND COLLISION

        enemies.forEach(e => {

            if (!e.alive) return;

            e.x += e.vx * dt;

            if (Math.abs(e.x - e.base) > 85) {
                e.vx *= -1;
            }

            if (rects(player,e)) {

                if (
                    player.vy > 100 &&
                    player.y + player.h - e.y < 22
                ) {

                    e.alive = false;
                    player.vy = -390;

                    score += 150;

                    addParticles(e.x+15,e.y,"#ffdb67");

                    beep(720,.1);

                } else {

                    loseLife();

                }

            }

        });


        // BOSS FIGHT

        if (boss) {

            if (boss.hitFlash > 0) {
                boss.hitFlash -= dt;
            }

            boss.active = player.x > world.length - 650;

            if (boss.active) {

                boss.x += boss.vx * dt;

                if (
                    boss.x < world.length - 480 ||
                    boss.x > world.length - 190
                ) {
                    boss.vx *= -1;
                }

                if (rects(player,boss)) {

                    if (
                        player.vy > 100 &&
                        player.y + player.h - boss.y < 25
                    ) {

                        boss.hp--;

                        player.vy = -520;

                        boss.hitFlash = .2;
                        score += 250;

                        beep(800,.12);

                        showToast("BOSS HIT! " + boss.hp + " LEFT");

                        if (boss.hp <= 0) {

                            boss = null;

                            showToast("BOSS DEFEATED!");

                        }

                    } else {

                        loseLife();

                    }

                }

            }

        }


        // COLLECT COINS AND POWER-UPS

        pickups.forEach(item => {

            item.phase += dt * 4;

            const itemBox = {
                x:item.x,
                y:item.y + Math.sin(item.phase)*5,
                w:24,
                h:24
            };

            if (!item.taken && rects(player,itemBox)) {

                item.taken = true;

                if (item.type === "coin") {

                    coins++;
                    score += 100;

                    beep(900,.07,"sine");

                } else if (item.type === "gem") {

                    score += 500;
                    coins += 5;

                    beep(1100,.16,"sine");

                    showToast("RARE GEM! +500");

                } else if (item.type === "mushroom") {

                    player.speed = 1.6;

                    score += 200;

                    showToast("SPEED BOOST!");

                    beep(600,.2);

                } else if (item.type === "fire") {

                    player.fire = 12;

                    score += 250;

                    showToast("FIRE POWER! PRESS F TO SHOOT");

                    beep(760,.2,"sawtooth");

                } else {

                    player.shield = 8;

                    score += 200;

                    showToast("SHIELD ACTIVE!");

                    beep(520,.2);

                }

                updateHud();

            }

        });


        // FIREBALL COLLISION

        fireballs.forEach(f => {

            f.x += f.vx * dt;
            f.life -= dt;

            enemies.forEach(e => {

                if (
                    e.alive &&
                    rects(f,{
                        x:e.x,
                        y:e.y,
                        w:e.w,
                        h:e.h
                    })
                ) {

                    e.alive = false;
                    f.life = 0;

                    score += 150;

                    addParticles(e.x+15,e.y,"#ff9b45");

                    beep(680,.08);

                }

            });

            if (boss && boss.active && rects(f,boss)) {

                boss.hp--;

                f.life = 0;
                score += 200;
                boss.hitFlash = .18;

                showToast("FIRE HIT! BOSS HP: " + boss.hp);

                beep(820,.1);

                if (boss.hp <= 0) {

                    boss = null;

                    showToast("BOSS DEFEATED!");

                }

            }

        });

        fireballs = fireballs.filter(f =>
            f.life > 0 &&
            f.x > camera - 30 &&
            f.x < camera + W + 30
        );


        // HAZARDS

        hazards.forEach(h => {

            if (rects(player,h)) {
                loseLife();
            }

        });


        // PARTICLE MOVEMENT

        particles.forEach(p => {

            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += 450 * dt;
            p.life -= dt;

        });

        particles = particles.filter(p => p.life > 0);


        if (
            player.x > world.length - 280 &&
            boss &&
            boss.hp > 0
        ) {
            showToast("DEFEAT THE CASTLE GUARD!");
        }

        // LEVEL PORTAL

        if (
            rects(player,portal) &&
            (!boss || boss.hp <= 0)
        ) {
            finishLevel();
        }

        // CAMERA FOLLOW

        camera = Math.max(
            0,
            Math.min(world.length - W, player.x - W * .36)
        );

        updateHud();

    }


    // CLOUD DRAWING

    function drawCloud(x,y,s=1) {

        ctx.fillStyle = "#ffffffbb";

        ctx.beginPath();

        ctx.arc(x,y,18*s,0,Math.PI*2);
        ctx.arc(x+22*s,y-10*s,24*s,0,Math.PI*2);
        ctx.arc(x+48*s,y,17*s,0,Math.PI*2);

        ctx.fill();

    }


    // 3D-STYLE PARALLAX BACKGROUND

    function drawBackground() {

        const sky = ctx.createLinearGradient(0,0,0,H);

        sky.addColorStop(0,world.sky);

        sky.addColorStop(
            1,
            levelIndex === 2 ? "#211d3c" : "#e3f8ff"
        );

        ctx.fillStyle = sky;
        ctx.fillRect(0,0,W,H);

        // Sun or moon

        ctx.save();

        ctx.globalAlpha = .22;

        ctx.fillStyle =
            levelIndex === 2 ? "#ff9b65" : "#fff1a6";

        ctx.beginPath();
        ctx.arc(790,90,65,0,Math.PI*2);
        ctx.fill();

        ctx.restore();

        ctx.fillStyle =
            levelIndex === 2 ? "#ffd18a" : "#fff1a6";

        ctx.beginPath();

        ctx.arc(
            790,
            90,
            levelIndex === 2 ? 30 : 38,
            0,
            Math.PI*2
        );

        ctx.fill();

        // Moving clouds

        for (let i=0; i<7; i++) {

            let x =
                ((i*230-camera*.16)%(W+180)+W+180)%(W+180)-80;

            drawCloud(
                x,
                55+(i%3)*48,
                .75+(i%2)*.25
            );

        }

        // Far mountains

        ctx.fillStyle =
            levelIndex === 2 ? "#5a456c" :
            levelIndex === 1 ? "#f7d99b" :
            "#b5eddb";

        for (let i=-1; i<9; i++) {

            let x = i*190-(camera*.28%190);

            ctx.beginPath();

            ctx.moveTo(x,410);
            ctx.lineTo(x+95,205+(i%2)*34);
            ctx.lineTo(x+190,410);

            ctx.fill();

        }

        // Middle mountains

        ctx.fillStyle = world.far;

        for (let i=-1; i<9; i++) {

            let x = i*210-(camera*.48%210);

            ctx.beginPath();

            ctx.moveTo(x,425);
            ctx.lineTo(x+105,275+(i%2)*28);
            ctx.lineTo(x+210,425);

            ctx.fill();

        }

        // Forest trees

        if (levelIndex === 0) {

            for (let i=0; i<10; i++) {

                let x = i*210-(camera*.68%210);

                ctx.fillStyle = "#286d4c";
                ctx.fillRect(x+40,330,18,90);

                ctx.fillStyle = "#398c59";

                ctx.beginPath();
                ctx.arc(x+48,310,42,0,Math.PI*2);
                ctx.fill();

                ctx.fillStyle = "#56a96a";

                ctx.beginPath();
                ctx.arc(x+30,305,23,0,Math.PI*2);
                ctx.fill();

            }

        }

        // Desert cacti

        if (levelIndex === 1) {

            for (let i=0; i<9; i++) {

                let x = i*250-(camera*.68%250);

                ctx.fillStyle = "#a96c3b";
                ctx.fillRect(x+50,340,22,80);

                ctx.fillStyle = "#e8ad5b";

                ctx.beginPath();
                ctx.arc(x+60,330,48,Math.PI,Math.PI*2);
                ctx.fill();

                ctx.fillStyle = "#f6d28a";
                ctx.fillRect(x+58,330,5,32);

            }

        }

        // Castle buildings

        if (levelIndex === 2) {

            for (let i=0; i<9; i++) {

                let x = i*220-(camera*.68%220);

                ctx.fillStyle = "#30243f";
                ctx.fillRect(x+45,245,75,175);

                ctx.fillStyle = "#a24d53";
                ctx.fillRect(x+58,270,16,28);
                ctx.fillRect(x+92,270,16,28);

                ctx.fillStyle = "#d86d5b";
                ctx.fillRect(x+38,238,90,9);

            }

        }

        // Foreground silhouettes

        ctx.fillStyle =
            levelIndex === 2 ? "#241c36aa" :
            levelIndex === 1 ? "#a66c3c66" :
            "#28794c66";

        for (let i=0; i<12; i++) {

            let x = i*130-(camera*.92%130);

            ctx.beginPath();
            ctx.arc(x,455,30,Math.PI,Math.PI*2);
            ctx.fill();

        }

    }


    // DRAW GAME OBJECTS

    function drawWorld() {

        drawBackground();

        ctx.save();

        ctx.translate(-camera,0);

        // Ground and platforms

        platforms.forEach(p => {

            ctx.fillStyle = world.ground;
            ctx.fillRect(p.x,p.y,p.w,p.h);

            ctx.fillStyle = world.top;
            ctx.fillRect(p.x,p.y,p.w,8);

            ctx.fillStyle = "#ffffff22";

            for (
                let x=p.x+12;
                x<p.x+p.w-5;
                x+=28
            ) {
                ctx.fillRect(x,p.y+18,9,4);
            }

        });


        // Spikes and hazards

        hazards.forEach(h => {

            ctx.fillStyle =
                levelIndex === 2 ? "#ff593f" : "#40516b";

            ctx.fillRect(h.x,h.y,h.w,h.h);

            for (let x=h.x; x<h.x+h.w; x+=20) {

                ctx.fillStyle = "#f4e6c8";

                ctx.beginPath();

                ctx.moveTo(x,h.y);
                ctx.lineTo(x+10,h.y-19);
                ctx.lineTo(x+20,h.y);

                ctx.fill();

            }

        });


        // Coins and power-ups

        pickups.forEach(it => {

            if (it.taken) return;

            let y = it.y + Math.sin(it.phase)*5;

            ctx.save();

            ctx.translate(it.x+12,y+12);

            if (
                it.type === "coin" ||
                it.type === "gem"
            ) {

                ctx.fillStyle =
                    it.type === "gem" ? "#66f3ed" : "#ffd447";

                ctx.beginPath();
                ctx.ellipse(0,0,9,12,0,0,Math.PI*2);
                ctx.fill();

                ctx.strokeStyle = "#fff2a5";
                ctx.lineWidth = 2;
                ctx.stroke();

                ctx.fillStyle = "#fff";
                ctx.fillRect(-2,-6,3,5);

            }

            else if (it.type === "mushroom") {

                ctx.fillStyle = "#f35e55";

                ctx.beginPath();
                ctx.arc(0,-2,12,Math.PI,0);
                ctx.fill();

                ctx.fillStyle = "#fff";
                ctx.fillRect(-9,0,18,9);

                ctx.fillStyle = "#f8d9ae";
                ctx.fillRect(-7,7,14,8);

            }

            else if (it.type === "fire") {

                ctx.fillStyle = "#ff713d";

                ctx.beginPath();
                ctx.moveTo(0,-15);
                ctx.quadraticCurveTo(15,-2,5,12);
                ctx.quadraticCurveTo(0,18,-7,10);
                ctx.quadraticCurveTo(-14,0,0,-15);

                ctx.fill();

                ctx.fillStyle = "#ffe58a";

                ctx.beginPath();
                ctx.ellipse(0,7,4,7,0,0,Math.PI*2);
                ctx.fill();

            }

            else {

                ctx.fillStyle = "#5ce7ff";

                ctx.beginPath();

                ctx.moveTo(0,-14);
                ctx.lineTo(12,0);
                ctx.lineTo(0,14);
                ctx.lineTo(-12,0);

                ctx.closePath();
                ctx.fill();

                ctx.strokeStyle = "#fff";
                ctx.stroke();

            }

            ctx.restore();

        });


        // Portal

        ctx.fillStyle = "#4c2e82";
        ctx.fillRect(portal.x,portal.y,portal.w,portal.h);

        ctx.fillStyle = "#b78aff";
        ctx.fillRect(portal.x+7,portal.y+8,portal.w-14,portal.h-8);

        ctx.fillStyle = "#e7d6ff";
        ctx.fillRect(portal.x+15,portal.y+18,portal.w-30,portal.h-18);


        // Enemies

        enemies.forEach(e => {

            if (!e.alive) return;

            ctx.fillStyle = "#8e4b35";
            ctx.fillRect(e.x,e.y+8,e.w,e.h-8);

            ctx.fillStyle = "#c87948";
            ctx.fillRect(e.x+4,e.y,e.w-8,18);

            ctx.fillStyle = "#fff";
            ctx.fillRect(e.x+7,e.y+12,7,8);
            ctx.fillRect(e.x+21,e.y+12,7,8);

            ctx.fillStyle = "#24223a";
            ctx.fillRect(e.x+10,e.y+15,3,4);
            ctx.fillRect(e.x+24,e.y+15,3,4);

            ctx.fillStyle = "#392d39";
            ctx.fillRect(e.x+3,e.y+30,10,5);
            ctx.fillRect(e.x+22,e.y+30,10,5);

        });


        // Fireballs

        fireballs.forEach(f => {

            ctx.save();

            ctx.shadowColor = "#ff7b32";
            ctx.shadowBlur = 18;

            ctx.fillStyle = "#ff6b32";

            ctx.beginPath();
            ctx.arc(f.x,f.y,9,0,Math.PI*2);
            ctx.fill();

            ctx.fillStyle = "#ffe88a";

            ctx.beginPath();
            ctx.arc(f.x-2,f.y-2,4,0,Math.PI*2);
            ctx.fill();

            ctx.restore();

        });


        // Boss

        if (boss) {

            ctx.fillStyle =
                boss.hitFlash > 0 ? "#fff" : "#b63c50";

            ctx.fillRect(
                boss.x,
                boss.y,
                boss.w,
                boss.h
            );

            ctx.fillStyle = "#f4b45b";
            ctx.fillRect(boss.x+10,boss.y+15,52,20);

            ctx.fillStyle = "#201b36";
            ctx.fillRect(boss.x+19,boss.y+22,8,8);
            ctx.fillRect(boss.x+45,boss.y+22,8,8);

            ctx.fillStyle = "#603448";
            ctx.fillRect(boss.x+8,boss.y+60,20,20);
            ctx.fillRect(boss.x+45,boss.y+60,20,20);

            ctx.fillStyle = "#fff";
            ctx.font = "bold 15px Nunito";

            ctx.fillText(
                "BOSS ♥ " + boss.hp,
                boss.x-5,
                boss.y-12
            );

        }


        // PLAYER ANIMATION

        if (
            !(player.invuln > 0 &&
            Math.floor(performance.now()/90)%2 === 0)
        ) {

            const moving = Math.abs(player.vx) > 25;

            const swing = moving ?
                Math.sin(player.anim)*5 : 0;

            const squash = player.onGround ?
                Math.max(0,1-player.land)*3 : 0;

            // Shield glow

            if (player.shield > 0) {

                ctx.fillStyle = "#7eeaff35";

                ctx.beginPath();
                ctx.arc(player.x+15,player.y+20,31,0,Math.PI*2);
                ctx.fill();

                ctx.strokeStyle = "#8df4ff";
                ctx.lineWidth = 2;
                ctx.stroke();

            }

            // Fire aura

            if (player.fire > 0) {

                ctx.fillStyle = "#ff9b4d";
                ctx.fillRect(player.x+2,player.y-5,26,4);

            }

            ctx.save();

            ctx.translate(
                player.x+15,
                player.y+21
            );

            ctx.scale(
                1+squash*.025,
                1-squash*.025
            );

            ctx.translate(-15,-21);

            // Back arm

            ctx.fillStyle = "#e9a36a";

            ctx.fillRect(
                player.face > 0 ? 1 : 24,
                20+(moving?swing*.25:0),
                6,
                14
            );

            // Face

            ctx.fillStyle = "#e9a36a";
            ctx.fillRect(6,5,19,18);

            // Cap

            ctx.fillStyle = "#e34f4f";
            ctx.fillRect(3,0,25,8);
            ctx.fillRect(0,7,30,5);

            ctx.fillStyle = "#a92f42";
            ctx.fillRect(4,0,22,3);

            // Eyes

            ctx.fillStyle = "#fff";

            ctx.fillRect(
                player.face > 0 ? 19 : 7,
                10,
                6,
                7
            );

            ctx.fillStyle = "#26324a";

            ctx.fillRect(
                player.face > 0 ? 22 : 8,
                12,
                3,
                4
            );

            // Shirt and overalls

            ctx.fillStyle = "#e34f4f";
            ctx.fillRect(5,21,20,8);

            ctx.fillStyle = "#3276d2";
            ctx.fillRect(4,26,22,12);

            ctx.fillStyle = "#f1bd42";
            ctx.fillRect(7,27,5,5);
            ctx.fillRect(19,27,5,5);

            // Front arm

            ctx.fillStyle = "#e9a36a";

            ctx.fillRect(
                player.face > 0 ? 24 : 0,
                22-(moving?swing*.25:0),
                6,
                12
            );

            // Legs

            ctx.fillStyle = "#503b38";

            let step = moving ? swing : 0;

            ctx.fillRect(4,36,10,6+Math.max(0,step));
            ctx.fillRect(17,36,10,6+Math.max(0,-step));

            ctx.fillStyle = "#6e4639";

            ctx.fillRect(3,40,12,3);
            ctx.fillRect(16,40,12,3);

            ctx.restore();

        }


        // PARTICLES

        particles.forEach(p => {

            ctx.globalAlpha = Math.max(0,p.life*2);

            ctx.fillStyle = p.color;

            ctx.fillRect(p.x,p.y,5,5);

            ctx.globalAlpha = 1;

        });

        ctx.restore();


        // BOSS HEALTH BAR

        if (boss && boss.active) {

            ctx.fillStyle = "#24172aaa";
            ctx.fillRect(W/2-110,12,220,18);

            ctx.fillStyle = "#ff5e64";

            ctx.fillRect(
                W/2-106,
                16,
                212*(boss.hp/5),
                10
            );

            ctx.fillStyle = "#fff";
            ctx.font = "10px Nunito";
            ctx.textAlign = "center";

            ctx.fillText(
                "CASTLE GUARD",
                W/2,
                43
            );

            ctx.textAlign = "left";

        }

    }


    // GAME LOOP

    function loop(timestamp) {

        const dt = Math.min(
            (timestamp-lastTime)/1000 || 0,
            .033
        );

        lastTime = timestamp;

        update(dt);

        drawWorld();

        requestAnimationFrame(loop);

    }

    requestAnimationFrame(loop);


    // KEYBOARD CONTROLS

    function pressKey(code,down) {
        keys[code] = down;
    }

    $(document).on("keydown",e => {

        const code = e.code;

        if (
            ["ArrowLeft","ArrowRight","ArrowUp","Space"].includes(code)
        ) {
            e.preventDefault();
        }

        if (
            code === "KeyP" &&
            state === "playing"
        ) {

            state = "paused";

            overlay(
                "PAUSED",
                "Take a breather. Your adventure is waiting.",
                "RESUME"
            );

            return;

        }

        if (
            code === "Escape" &&
            state === "paused"
        ) {

            state = "playing";
            $screen.addClass("hidden");

            return;

        }

        pressKey(code,true);

    }).on("keyup",e => {

        pressKey(e.code,false);

    });


    // MOBILE CONTROLS

    $(".mobile-controls button")

        .on("pointerdown",function(e) {

            e.preventDefault();

            pressKey(
                $(this).data("key"),
                true
            );

        })

        .on(
            "pointerup pointerleave pointercancel",
            function() {

                pressKey(
                    $(this).data("key"),
                    false
                );

            }
        );


    // START / NEXT LEVEL / RESTART BUTTON

    $("#mainBtn").on("click",function() {

        if (
            state === "title" ||
            state === "over" ||
            state === "won"
        ) {

            startGame();

        }

        else if (state === "between") {

            makeLevel(levelIndex+1);

            state = "playing";

            $screen.addClass("hidden");

            showToast(
                "WORLD " + (levelIndex+1) +
                " — " + world.name
            );

        }

        else if (state === "paused") {

            state = "playing";

            $screen.addClass("hidden");

        }

    });


    // PAUSE BUTTON

    $("#pauseBtn").on("click",() => {

        if (state === "playing") {

            state = "paused";

            overlay(
                "PAUSED",
                "Your progress is safe. Ready when you are.",
                "RESUME"
            );

        }

        else if (state === "paused") {

            state = "playing";

            $screen.addClass("hidden");

        }

    });


    // SOUND BUTTON

    $("#soundBtn").on("click",function() {

        soundOn = !soundOn;

        $(this).text(
            soundOn ? "♫ ON" : "♫ OFF"
        );

        if (soundOn) {
            beep(700,.08);
        }

    });


    // INITIALIZE

    makeLevel(0);

    state = "title";

});
