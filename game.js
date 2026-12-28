"use strict";

const canvas = document.querySelector("#game-canvas");
const context = canvas.getContext("2d");
const screenMessage = document.querySelector("#screen-message");
const startButton = document.querySelector("#start-button");
const statusPill = document.querySelector("#status-pill");
const levelValue = document.querySelector("#level-value");
const oreValue = document.querySelector("#ore-value");
const scoreValue = document.querySelector("#score-value");
const objectiveValue = document.querySelector("#objective-value");
const hullValue = document.querySelector("#hull-value");
const fuelValue = document.querySelector("#fuel-value");
const hullStat = document.querySelector("#hull-stat");
const fuelStat = document.querySelector("#fuel-stat");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const PLAYER_RADIUS = 13;
const COLLISION_DAMAGE = 12;
const COLLISION_COOLDOWN = 0.75;
const LEVELS = [
  { name: "Training Belt", goal: 12, asteroidCount: 9, radius: [24, 47], speed: 1 },
  { name: "Iron Expanse", goal: 18, asteroidCount: 11, radius: [27, 51], speed: 1.35 },
  { name: "Core Fragment", goal: 24, asteroidCount: 13, radius: [29, 55], speed: 1.7 },
];
const keys = new Set();
const stars = [];
const particles = [];
const asteroids = [];

let gameState = "menu";
let player;
let score = 0;
let ore = 0;
let currentLevel = 1;
let levelOre = 0;
let elapsed = 0;
let lastTime = performance.now();

function random(min, max) {
  return Math.random() * (max - min) + min;
}

function createStars() {
  stars.length = 0;
  for (let i = 0; i < 130; i += 1) {
    stars.push({
      x: random(0, WIDTH),
      y: random(0, HEIGHT),
      radius: random(0.35, 1.6),
      alpha: random(0.25, 0.9),
    });
  }
}

function createPlayer() {
  return {
    x: WIDTH / 2,
    y: HEIGHT / 2,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    hull: 100,
    fuel: 100,
    mining: 0,
    target: null,
    collisionCooldown: 0,
  };
}

function createAsteroid(x, y, radius, speedFactor = 1) {
  const points = [];
  const count = 9;
  for (let i = 0; i < count; i += 1) {
    points.push(random(0.72, 1.16));
  }
  return {
    x,
    y,
    radius,
    vx: random(-9 * speedFactor, 9 * speedFactor),
    vy: random(-9 * speedFactor, 9 * speedFactor),
    rotation: random(0, Math.PI * 2),
    spin: random(-0.012, 0.012),
    ore: Math.ceil(radius / 10),
    points,
  };
}

function spawnAsteroids(config = LEVELS[0]) {
  asteroids.length = 0;
  for (let i = 0; i < config.asteroidCount; i += 1) {
    let x;
    let y;
    do {
      x = random(60, WIDTH - 60);
      y = random(80, HEIGHT - 60);
    } while (Math.hypot(x - WIDTH / 2, y - HEIGHT / 2) < 130);
    asteroids.push(createAsteroid(
      x,
      y,
      random(config.radius[0], config.radius[1]),
      config.speed,
    ));
  }
}

function setupLevel(levelNumber, carryProgress = false) {
  currentLevel = levelNumber;
  levelOre = 0;
  elapsed = 0;
  particles.length = 0;
  if (!carryProgress) {
    player = createPlayer();
    score = 0;
    ore = 0;
  } else {
    player.mining = 0;
    player.target = null;
  }
  spawnAsteroids(LEVELS[currentLevel - 1]);
  updateHud();
}

function resetGame() {
  setupLevel(1);
}

function startGame() {
  resetGame();
  gameState = "playing";
  screenMessage.classList.add("hidden");
  statusPill.textContent = `Level ${currentLevel}: ${LEVELS[currentLevel - 1].name}`;
  lastTime = performance.now();
}

function startNextLevel() {
  setupLevel(currentLevel + 1, true);
  gameState = "playing";
  screenMessage.classList.add("hidden");
  statusPill.textContent = `Level ${currentLevel}: ${LEVELS[currentLevel - 1].name}`;
  lastTime = performance.now();
}

function togglePause() {
  if (gameState === "playing") {
    gameState = "paused";
    screenMessage.querySelector("h2").textContent = "Mission paused";
    screenMessage.querySelector("p").textContent = "Press P to resume.";
    startButton.textContent = "Resume mission";
    screenMessage.classList.remove("hidden");
    statusPill.textContent = "Paused";
  } else if (gameState === "paused") {
    gameState = "playing";
    screenMessage.classList.add("hidden");
    statusPill.textContent = "Mission active";
    lastTime = performance.now();
  }
}

function endGame() {
  gameState = "gameover";
  screenMessage.querySelector("h2").textContent = "Hull breached";
  screenMessage.querySelector("p").textContent =
    `Mission score: ${score} — ore recovered: ${ore}`;
  startButton.textContent = "Restart mission";
  screenMessage.classList.remove("hidden");
  statusPill.textContent = "Mission ended";
}

function completeLevel() {
  const isFinalLevel = currentLevel === LEVELS.length;
  gameState = "levelcomplete";
  screenMessage.querySelector("h2").textContent =
    isFinalLevel ? "Mission complete" : `Level ${currentLevel} cleared`;
  screenMessage.querySelector("p").textContent =
    isFinalLevel
      ? `Final score: ${score} — ore recovered: ${ore}`
      : `${LEVELS[currentLevel - 1].name} secured. Next: ${LEVELS[currentLevel].name}.`;
  startButton.textContent = isFinalLevel ? "Restart mission" : "Continue";
  screenMessage.classList.remove("hidden");
  statusPill.textContent = isFinalLevel ? "Mission complete" : "Level cleared";
}

function updateHud() {
  const hull = Math.max(0, Math.round(player.hull));
  const fuel = Math.max(0, Math.round(player.fuel));
  const level = LEVELS[currentLevel - 1];

  levelValue.textContent = `${currentLevel} / ${LEVELS.length}`;
  oreValue.textContent = String(ore);
  scoreValue.textContent = String(score);
  objectiveValue.textContent = `${levelOre} / ${level.goal}`;
  hullValue.textContent = `${hull}%`;
  fuelValue.textContent = `${fuel}%`;
  hullStat.dataset.level = hull <= 25 ? "critical" : hull <= 50 ? "warning" : "";
  fuelStat.dataset.level = fuel <= 20 ? "critical" : fuel <= 40 ? "warning" : "";
  hullValue.setAttribute("aria-label", `Hull ${hull} percent`);
  fuelValue.setAttribute("aria-label", `Fuel ${fuel} percent`);
}

function burst(x, y, color, count = 8) {
  for (let i = 0; i < count; i += 1) {
    const angle = random(0, Math.PI * 2);
    const speed = random(18, 85);
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: random(0.35, 0.8),
      maxLife: 0.8,
      color,
      radius: random(1, 3),
    });
  }
}

function getNearestAsteroid() {
  let nearest = null;
  let nearestDistance = Infinity;
  for (const asteroid of asteroids) {
    const distance = Math.hypot(asteroid.x - player.x, asteroid.y - player.y);
    if (distance < nearestDistance) {
      nearest = asteroid;
      nearestDistance = distance;
    }
  }
  return nearestDistance <= 105 ? nearest : null;
}

function mineAsteroid(deltaTime) {
  const target = getNearestAsteroid();
  player.target = target;
  if (!target || !keys.has(" ")) {
    player.mining = Math.max(0, player.mining - deltaTime * 1.8);
    return;
  }

  player.mining += deltaTime;
  if (player.mining >= 1) {
    target.ore -= 1;
    ore += 1;
    levelOre += 1;
    score += 100;
    player.mining = 0;
    burst(target.x, target.y, "#67d9ff", 12);
    if (target.ore <= 0) {
      const index = asteroids.indexOf(target);
      asteroids.splice(index, 1);
      burst(target.x, target.y, "#f6b54a", 22);
      score += 250;
      if (asteroids.length < 5) {
        const config = LEVELS[currentLevel - 1];
        asteroids.push(createAsteroid(
          random(40, WIDTH - 40),
          random(70, HEIGHT - 40),
          random(config.radius[0], config.radius[1]),
          config.speed,
        ));
      }
    }

    if (levelOre >= LEVELS[currentLevel - 1].goal) {
      completeLevel();
    }
  }
}

function update(deltaTime) {
  if (gameState !== "playing") return;

  elapsed += deltaTime;
  player.collisionCooldown = Math.max(0, player.collisionCooldown - deltaTime);
  const acceleration = keys.has("Shift") ? 118 : 92;
  let thrustX = 0;
  let thrustY = 0;
  if (keys.has("w") || keys.has("arrowup")) thrustY -= 1;
  if (keys.has("s") || keys.has("arrowdown")) thrustY += 1;
  if (keys.has("a") || keys.has("arrowleft")) thrustX -= 1;
  if (keys.has("d") || keys.has("arrowright")) thrustX += 1;

  const magnitude = Math.hypot(thrustX, thrustY);
  if (magnitude > 0 && player.fuel > 0) {
    thrustX /= magnitude;
    thrustY /= magnitude;
    player.vx += thrustX * acceleration * deltaTime;
    player.vy += thrustY * acceleration * deltaTime;
    player.fuel = Math.max(0, player.fuel - deltaTime * 3.2);
    player.angle = Math.atan2(thrustY, thrustX);
  } else if (player.fuel < 100) {
    player.fuel = Math.min(100, player.fuel + deltaTime * 1.1);
  }

  const drag = Math.pow(0.985, deltaTime * 60);
  player.vx *= drag;
  player.vy *= drag;
  player.x += player.vx * deltaTime;
  player.y += player.vy * deltaTime;

  if (player.x < 14) {
    player.x = 14;
    player.vx *= -0.45;
  } else if (player.x > WIDTH - 14) {
    player.x = WIDTH - 14;
    player.vx *= -0.45;
  }
  if (player.y < 56) {
    player.y = 56;
    player.vy *= -0.45;
  } else if (player.y > HEIGHT - 14) {
    player.y = HEIGHT - 14;
    player.vy *= -0.45;
  }

  for (const asteroid of asteroids) {
    asteroid.x += asteroid.vx * deltaTime;
    asteroid.y += asteroid.vy * deltaTime;
    asteroid.rotation += asteroid.spin * deltaTime * 60;
    if (asteroid.x < -asteroid.radius) asteroid.x = WIDTH + asteroid.radius;
    if (asteroid.x > WIDTH + asteroid.radius) asteroid.x = -asteroid.radius;
    if (asteroid.y < -asteroid.radius) asteroid.y = HEIGHT + asteroid.radius;
    if (asteroid.y > HEIGHT + asteroid.radius) asteroid.y = -asteroid.radius;

    const dx = player.x - asteroid.x;
    const dy = player.y - asteroid.y;
    const distance = Math.hypot(dx, dy);
    const collisionDistance = asteroid.radius + PLAYER_RADIUS;

    if (distance < collisionDistance) {
      const normalX = distance > 0 ? dx / distance : 1;
      const normalY = distance > 0 ? dy / distance : 0;
      const overlap = collisionDistance - distance;

      player.x += normalX * overlap;
      player.y += normalY * overlap;
      player.vx += normalX * 90;
      player.vy += normalY * 90;

      if (player.collisionCooldown <= 0) {
        player.hull = Math.max(0, player.hull - COLLISION_DAMAGE);
        player.collisionCooldown = COLLISION_COOLDOWN;
        burst(player.x, player.y, "#ff665e", 10);
      }
    }
  }

  mineAsteroid(deltaTime);
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const particle = particles[i];
    particle.x += particle.vx * deltaTime;
    particle.y += particle.vy * deltaTime;
    particle.life -= deltaTime;
    if (particle.life <= 0) particles.splice(i, 1);
  }

  if (player.hull <= 0) endGame();
  updateHud();
}

function drawBackground() {
  const gradient = context.createRadialGradient(WIDTH * 0.5, HEIGHT * 0.45, 20, WIDTH * 0.5, HEIGHT * 0.45, WIDTH * 0.7);
  gradient.addColorStop(0, "#0b1c2d");
  gradient.addColorStop(0.45, "#07111e");
  gradient.addColorStop(1, "#02050d");
  context.fillStyle = gradient;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  for (const star of stars) {
    context.globalAlpha = star.alpha;
    context.fillStyle = "#d7f6ff";
    context.beginPath();
    context.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
    context.fill();
  }
  context.globalAlpha = 1;
}

function drawAsteroid(asteroid) {
  context.save();
  context.translate(asteroid.x, asteroid.y);
  context.rotate(asteroid.rotation);
  context.beginPath();
  asteroid.points.forEach((scale, index) => {
    const angle = (index / asteroid.points.length) * Math.PI * 2;
    const x = Math.cos(angle) * asteroid.radius * scale;
    const y = Math.sin(angle) * asteroid.radius * scale;
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
  context.closePath();
  const gradient = context.createRadialGradient(-8, -10, 3, 0, 0, asteroid.radius);
  gradient.addColorStop(0, "#7d8290");
  gradient.addColorStop(0.55, "#424b58");
  gradient.addColorStop(1, "#252d38");
  context.fillStyle = gradient;
  context.fill();
  context.strokeStyle = "#8b96a3";
  context.lineWidth = 1.5;
  context.stroke();

  context.fillStyle = "rgba(9, 16, 24, 0.42)";
  context.beginPath();
  context.arc(-asteroid.radius * 0.25, -asteroid.radius * 0.12, asteroid.radius * 0.16, 0, Math.PI * 2);
  context.arc(asteroid.radius * 0.28, asteroid.radius * 0.18, asteroid.radius * 0.11, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawPlayer() {
  context.save();
  context.translate(player.x, player.y);
  context.rotate(player.angle + Math.PI / 2);

  const thrusting = [...keys].some((key) =>
    ["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key),
  );
  if (thrusting && player.fuel > 0) {
    context.fillStyle = "#67d9ff";
    context.beginPath();
    context.moveTo(-7, 13);
    context.lineTo(0, 25 + random(0, 5));
    context.lineTo(7, 13);
    context.closePath();
    context.fill();
  }

  context.fillStyle =
    player.collisionCooldown > 0 && Math.floor(player.collisionCooldown * 12) % 2 === 0
      ? "#ff665e"
      : "#b7e9f8";
  context.beginPath();
  context.moveTo(0, -15);
  context.lineTo(12, 13);
  context.lineTo(0, 8);
  context.lineTo(-12, 13);
  context.closePath();
  context.fill();
  context.strokeStyle = "#67d9ff";
  context.lineWidth = 2;
  context.stroke();

  context.fillStyle = "#0b3445";
  context.beginPath();
  context.arc(0, -2, 4.5, 0, Math.PI * 2);
  context.fill();
  context.restore();

  if (player.target && keys.has(" ")) {
    context.strokeStyle = `rgba(103, 217, 255, ${0.45 + Math.sin(elapsed * 12) * 0.25})`;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(player.x, player.y);
    context.lineTo(player.target.x, player.target.y);
    context.stroke();
  }
}

function drawParticles() {
  for (const particle of particles) {
    context.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    context.fillStyle = particle.color;
    context.beginPath();
    context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
    context.fill();
  }
  context.globalAlpha = 1;
}

function drawMiningProgress() {
  if (!player.target || !keys.has(" ")) return;
  const progress = player.mining;
  context.strokeStyle = "rgba(103, 217, 255, 0.25)";
  context.lineWidth = 4;
  context.beginPath();
  context.arc(player.target.x, player.target.y, player.target.radius + 8, 0, Math.PI * 2);
  context.stroke();
  context.strokeStyle = "#67d9ff";
  context.beginPath();
  context.arc(
    player.target.x,
    player.target.y,
    player.target.radius + 8,
    -Math.PI / 2,
    -Math.PI / 2 + Math.PI * 2 * progress,
  );
  context.stroke();
}

function draw() {
  drawBackground();
  for (const asteroid of asteroids) drawAsteroid(asteroid);
  drawParticles();
  drawPlayer();
  drawMiningProgress();
}

function gameLoop(now) {
  const deltaTime = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  update(deltaTime);
  draw();
  requestAnimationFrame(gameLoop);
}

function handleKeyDown(event) {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "w", "a", "s", "d"].includes(key)) {
    event.preventDefault();
  }
  if (key === "p" && !event.repeat) togglePause();
  if (key === "r" && !event.repeat) startGame();
  keys.add(key);
}

function handleKeyUp(event) {
  keys.delete(event.key.toLowerCase());
}

startButton.addEventListener("click", () => {
  if (gameState === "paused") togglePause();
  else if (gameState === "levelcomplete" && currentLevel < LEVELS.length) startNextLevel();
  else startGame();
});

window.addEventListener("keydown", handleKeyDown);
window.addEventListener("keyup", handleKeyUp);
window.addEventListener("blur", () => {
  keys.clear();
  if (gameState === "playing") togglePause();
});

createStars();
resetGame();
screenMessage.querySelector("h2").textContent = "Asteroid Miner";
screenMessage.querySelector("p").textContent =
  "Collect ore and keep your hull intact.";
startButton.textContent = "Launch mission";
statusPill.textContent = "System ready";
requestAnimationFrame(gameLoop);
