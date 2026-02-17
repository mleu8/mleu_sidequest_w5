/*
Week 5 — Example 5: Side-Scroller Platformer with JSON Levels + Modular Camera

Course: GBDA302 | Instructors: Dr. Karen Cochrane & David Han
Date: Feb. 12, 2026

Move: WASD/Arrows | Jump: Space

Learning goals:
- Build a side-scrolling platformer using modular game systems
- Load complete level definitions from external JSON (LevelLoader + levels.json)
- Separate responsibilities across classes (Player, Platform, Camera, World)
- Implement gravity, jumping, and collision with platforms
- Use a dedicated Camera2D class for smooth horizontal tracking
- Support multiple levels and easy tuning through data files
- Explore scalable project architecture for larger games
*/

const VIEW_W = 800;
const VIEW_H = 480;

let allLevelsData;
let levelIndex = 0;

let level;
let player;
let cam;

function preload() {
  allLevelsData = loadJSON("levels.json"); // levels.json beside index.html [web:122]
}

function setup() {
  createCanvas(VIEW_W, VIEW_H);
  textFont("sans-serif");
  textSize(14);

  cam = new Camera2D(width, height);
  loadLevel(levelIndex);
}

function loadLevel(i) {
  level = LevelLoader.fromLevelsJson(allLevelsData, i);

  player = new BlobPlayer();
  player.spawnFromLevel(level);

  cam.x = player.x - width / 2;
  cam.y = 0;
  cam.clampToWorld(level.w, level.h);
}

function draw() {
  // --- game state ---
  player.update(level);

  // Fall death → respawn
  if (player.y - player.r > level.deathY) {
    loadLevel(levelIndex);
    return;
  }

  // --- view state (data-driven smoothing) ---
  cam.followSideScrollerX(player.x, level.camLerp);
  cam.y = 0;
  cam.clampToWorld(level.w, level.h);

  // --- draw ---
  // Set dynamic background color based on player progress
  const bgColor = level.getBackgroundColor(player.x);
  background(bgColor);

  cam.begin();
  // Draw environment details
  level.drawEnvironment(player.x, cam.x, width, height);

  // Draw platforms with dynamic coloring based on phase
  push();
  rectMode(CORNER);
  noStroke();

  const phase1End = level.w / 4;
  const phase2End = (level.w * 2) / 4;
  const phase3End = (level.w * 3) / 4;

  for (const p of level.platforms) {
    // Determine color based on platform position
    let platformColor;
    if (p.x < phase1End) {
      platformColor = level.grassColor;
    } else if (p.x < phase2End) {
      platformColor = level.deadGrassColor;
    } else if (p.x < phase3End) {
      platformColor = level.rockColor;
    } else {
      platformColor = level.moonColor;
    }
    fill(platformColor);
    rect(p.x, p.y, p.w, p.h);

    // Draw spikes on phase 3 and 4 platforms with organic variation
    if (p.x >= phase2End) {
      stroke(80, 80, 80);
      strokeWeight(1.5);
      fill(100, 100, 100);

      const spikeHeight = 8;
      // Organic spike distribution - not every platform, not regular spacing
      for (let sx = p.x + 3; sx < p.x + p.w; sx += 1) {
        const spikeNoise = noise(sx * 0.02, p.y * 0.01);
        if (spikeNoise > 0.65) {
          const spikeVariation = spikeNoise * 10;
          const spikeHeightVar = spikeHeight + (spikeNoise - 0.65) * 8;
          triangle(sx - 2, p.y, sx + 2, p.y, sx, p.y - spikeHeightVar);
        }
      }
    }
  }
  pop();

  // Draw grass on platforms
  level.drawGrassOnPlatforms(level.platforms);

  player.draw(level.theme.blob);
  cam.end();

  // HUD
  fill(0);
  noStroke();
  text(level.name + " (Example 5)", 10, 18);
  text("A/D or ←/→ move • Space/W/↑ jump • Fall = respawn", 10, 36);
  text("camLerp(JSON): " + level.camLerp + "  world.w: " + level.w, 10, 54);
  text("cam: " + cam.x + ", " + cam.y, 10, 90);
  const p0 = level.platforms[0];
  text(`p0: x=${p0.x} y=${p0.y} w=${p0.w} h=${p0.h}`, 10, 108);

  text(
    "platforms: " +
      level.platforms.length +
      " start: " +
      level.start.x +
      "," +
      level.start.y,
    10,
    72,
  );
}

function keyPressed() {
  if (key === " " || key === "W" || key === "w" || keyCode === UP_ARROW) {
    player.tryJump();
  }
  if (key === "r" || key === "R") loadLevel(levelIndex);
}
