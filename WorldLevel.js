class WorldLevel {
  constructor(levelJson) {
    this.name = levelJson.name ?? "Level";

    this.theme = Object.assign(
      { bg: "#F0F0F0", platform: "#C8C8C8", blob: "#1478FF" },
      levelJson.theme ?? {},
    );

    // Physics knobs
    this.gravity = levelJson.gravity ?? 0.65;
    this.jumpV = levelJson.jumpV ?? -11.0;

    // Camera knob (data-driven view state)
    this.camLerp = levelJson.camera?.lerp ?? 0.12;

    // World size + death line
    this.w = levelJson.world?.w ?? 2400;
    this.h = levelJson.world?.h ?? 360;
    this.deathY = levelJson.world?.deathY ?? this.h + 200;

    // Start
    this.start = Object.assign({ x: 80, y: 220, r: 26 }, levelJson.start ?? {});

    // Platforms
    this.platforms = (levelJson.platforms ?? []).map(
      (p) => new Platform(p.x, p.y, p.w, p.h),
    );

    // Background gradient phases
    this.sunsetColor = color(255, 140, 60); // Sunset orange
    this.nightColor = color(25, 30, 80); // Dark navy
    this.plumColor = color(60, 30, 80); // Dark plum purple
    this.blackColor = color(0, 0, 0); // Black

    // Platform theme colors for each phase
    this.grassColor = color(76, 175, 80); // Green grass
    this.deadGrassColor = color(34, 90, 34); // Dark green grass
    this.rockColor = color(120, 120, 120); // Cave rock (lighter)
    this.moonColor = color(70, 70, 70); // Deep cave (darker gray)
  }

  getBackgroundColor(playerX) {
    // Divide the level into 4 phases based on player progression
    const phase1End = this.w / 4;
    const phase2End = (this.w * 2) / 4;
    const phase3End = (this.w * 3) / 4;

    if (playerX < phase1End) {
      // Phase 1: Sunset gradient (sunset to night)
      const t = playerX / phase1End;
      return lerpColor(this.sunsetColor, this.nightColor, t);
    } else if (playerX < phase2End) {
      // Phase 2: Night gradient (navy to plum)
      const t = (playerX - phase1End) / (phase2End - phase1End);
      return lerpColor(this.nightColor, this.plumColor, t);
    } else if (playerX < phase3End) {
      // Phase 3: Plum gradient (plum to black)
      const t = (playerX - phase2End) / (phase3End - phase2End);
      return lerpColor(this.plumColor, this.blackColor, t);
    } else {
      // Phase 4: Full black
      return this.blackColor;
    }
  }

  getPlatformColor(playerX) {
    // Divide the level into 4 phases for platform theming
    const phase1End = this.w / 4;
    const phase2End = (this.w * 2) / 4;
    const phase3End = (this.w * 3) / 4;

    if (playerX < phase1End) {
      // Phase 1: Grass
      return this.grassColor;
    } else if (playerX < phase2End) {
      // Phase 2: Dead grass
      return this.deadGrassColor;
    } else if (playerX < phase3End) {
      // Phase 3: Rock
      return this.rockColor;
    } else {
      // Phase 4: Moon
      return this.moonColor;
    }
  }

  getPlatformColorAtX(x) {
    const phase1End = this.w / 4;
    const phase2End = (this.w * 2) / 4;
    const phase3End = (this.w * 3) / 4;
    const blend = this.w * 0.04;

    if (x < phase1End - blend) return this.grassColor;
    if (x < phase1End + blend) {
      const t = (x - (phase1End - blend)) / (2 * blend);
      return lerpColor(this.grassColor, this.deadGrassColor, t);
    }
    if (x < phase2End - blend) return this.deadGrassColor;
    if (x < phase2End + blend) {
      const t = (x - (phase2End - blend)) / (2 * blend);
      return lerpColor(this.deadGrassColor, this.rockColor, t);
    }
    if (x < phase3End - blend) return this.rockColor;
    if (x < phase3End + blend) {
      const t = (x - (phase3End - blend)) / (2 * blend);
      return lerpColor(this.rockColor, this.moonColor, t);
    }
    return this.moonColor;
  }

  drawGrassOnPlatforms(platforms) {
    // Draw grass only on platforms in phase 1 and 2
    const phase1End = this.w / 4;
    const phase2End = (this.w * 2) / 4;

    for (const p of platforms) {
      if (p.x < phase2End) {
        const t = p.x < phase1End
          ? 0
          : (p.x - phase1End) / (phase2End - phase1End);
        const grassStroke = lerpColor(this.grassColor, this.deadGrassColor, t);
        stroke(grassStroke);
        strokeWeight(1);

        // Draw grass blades on top of platform - shorter and only on platforms
        for (let x = p.x; x < p.x + p.w; x += 1) {
          const grassNoise = noise(x * 0.02, p.y * 0.01);
          if (grassNoise > 0.4) {
            const grassHeight = 3 + grassNoise * 4;
            const tilt = (grassNoise - 0.5) * 2;
            line(x, p.y, x + tilt, p.y - grassHeight);
          }
        }
      }
    }
  }

  drawWorld() {
    // Draw background with no stroke
    noStroke();
    // Background is drawn in sketch.js with playerX, so leave this as is
    background(this.theme.bg);
    push();
    rectMode(CORNER); // critical: undo any global rectMode(CENTER) [web:230]
    noStroke();
    fill(this.theme.platform);

    for (const p of this.platforms) rect(p.x, p.y, p.w, p.h); // x,y = top-left [web:234]
    pop();
  }

  drawEnvironment(playerX, camX, viewW, viewH) {
    const phase1End = this.w / 4;
    const phase2End = (this.w * 2) / 4;
    const phase3End = (this.w * 3) / 4;
    const blend = this.w * 0.04;

    push();
    if (playerX < phase1End - blend) {
      this.drawPhase1Environment(camX, viewW, viewH, playerX);
    } else if (playerX < phase1End + blend) {
      const t = (playerX - (phase1End - blend)) / (2 * blend);
      this.drawWithAlpha(1 - t, () =>
        this.drawPhase1Environment(camX, viewW, viewH, playerX),
      );
      this.drawWithAlpha(t, () =>
        this.drawPhase2Environment(camX, viewW, viewH, playerX),
      );
    } else if (playerX < phase2End - blend) {
      this.drawPhase2Environment(camX, viewW, viewH, playerX);
    } else if (playerX < phase2End + blend) {
      const t = (playerX - (phase2End - blend)) / (2 * blend);
      this.drawWithAlpha(1 - t, () =>
        this.drawPhase2Environment(camX, viewW, viewH, playerX),
      );
      this.drawWithAlpha(t, () => this.drawPhase3Environment(camX, viewW, viewH));
    } else if (playerX < phase3End - blend) {
      this.drawPhase3Environment(camX, viewW, viewH);
    } else if (playerX < phase3End + blend) {
      const t = (playerX - (phase3End - blend)) / (2 * blend);
      this.drawWithAlpha(1 - t, () => this.drawPhase3Environment(camX, viewW, viewH));
      this.drawWithAlpha(t, () => this.drawPhase4Environment(camX, viewW, viewH));
    } else {
      this.drawPhase4Environment(camX, viewW, viewH);
    }
    pop();
  }

  drawWithAlpha(alpha, drawFn) {
    push();
    drawingContext.globalAlpha = alpha;
    drawFn();
    pop();
  }

  drawSunArc(playerX, camX, viewH) {
    const t = constrain(playerX / (this.w / 2), 0, 1);
    const sunX = camX + 120 + t * 320;
    const sunY = 70 + t * t * (viewH - 70);
    fill(255, 200, 0, 50);
    noStroke();
    circle(sunX, sunY, 120);
    fill(255, 200, 0);
    circle(sunX, sunY, 80);
  }

  drawPhase1Environment(camX, viewW, viewH, playerX) {
    // Draw sun with glow (setting arc)
    this.drawSunArc(playerX, camX, viewH);
  }

  drawPhase2Environment(camX, viewW, viewH, playerX) {
    // Draw sun with glow (setting arc)
    this.drawSunArc(playerX, camX, viewH);
    // Draw scattered dead flowers with organic distribution
    for (let x = camX - 100; x < camX + viewW + 100; x += 2) {
      const flowerNoise = noise(x * 0.012, 200 + frameCount * 0.0001);
      if (flowerNoise > 0.75) {
        const flowerX = x + sin(x * 0.02) * 10;
        const flowerSize = flowerNoise * 6;

        // Flower stem
        stroke(100, 80, 40);
        strokeWeight(1);
        line(flowerX, 424, flowerX - 3, 406 - flowerSize);

        // Dead flower head
        fill(80, 60, 20);
        noStroke();
        circle(flowerX - 3, 404 - flowerSize, flowerSize);
      }
    }
  }

  drawPhase3Environment(camX, viewW, viewH) {
    // Draw organic stalactites with varying density and size
    stroke(100, 100, 100);
    strokeWeight(2);
    fill(80, 80, 80);

    for (let x = camX - 150; x < camX + viewW + 150; x += 1) {
      const stalaCtiteNoise = noise(x * 0.008, 300);
      if (stalaCtiteNoise > 0.55) {
        const width = 5 + stalaCtiteNoise * 10;
        const length = 30 + stalaCtiteNoise * 40;
        triangle(x - width, 0, x + width, 0, x, length);

        // Add some cracks/texture
        if (stalaCtiteNoise > 0.7) {
          stroke(60, 60, 60);
          strokeWeight(1);
          line(x - 2, length * 0.4, x - 5, length * 0.5);
          line(x + 2, length * 0.7, x + 4, length * 0.8);
        }
      }
    }
  }

  drawPhase4Environment(camX, viewW, viewH) {
    // Very dark, scary cave depths with organic chaos
    for (let x = camX - 200; x < camX + viewW + 200; x += 1) {
      const stalaNoise = noise(x * 0.012, 400);

      if (stalaNoise > 0.5) {
        const width = 8 + stalaNoise * 12;
        const length = 50 + stalaNoise * 80;

        stroke(40, 40, 40);
        strokeWeight(2);
        fill(50, 50, 50);
        triangle(x - width, 0, x + width, 0, x, length);

        // Multiple scary spikes on each stalactite
        if (stalaNoise > 0.65) {
          stroke(35, 35, 35);
          strokeWeight(1.5);
          const spikeCount = 2 + floor(stalaNoise * 4);
          for (let s = 0; s < spikeCount; s++) {
            const spikePos = (s + 1) / (spikeCount + 1);
            const spikeX = x + (noise(x * 0.05, s * 0.5) - 0.5) * width * 2;
            const spikeY = length * spikePos;
            const spikeLen = 5 + stalaNoise * 8;
            line(
              spikeX,
              spikeY,
              spikeX + (stalaNoise - 0.5) * 8,
              spikeY + spikeLen,
            );
          }
        }
      }
    }
  }
}
