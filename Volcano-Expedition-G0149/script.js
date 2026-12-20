
(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const scoreEl = document.getElementById("score");
  const timerEl = document.getElementById("timer");
  const levelEl = document.getElementById("level");
  const levelChip = document.getElementById("levelChip");
  const activityFill = document.getElementById("activityFill");
  const activityText = document.getElementById("activityText");
  const objectiveText = document.getElementById("objectiveText");
  const restartButton = document.getElementById("restartButton");
  const overlay = document.getElementById("messageOverlay");
  const messageTitle = document.getElementById("messageTitle");
  const messageText = document.getElementById("messageText");
  const messageButton = document.getElementById("messageButton");

  const W = canvas.width;
  const H = canvas.height;
  const keys = new Set();

  const LEVELS = [
    {
      time: 60,
      activityRate: 0.5,
      moving: false,
      player: { x: 75, y: 465 },
      sample: { x: 745, y: 80 },
      exit: { x: 815, y: 465 },
      rocks: [
        { x: 180, y: 100, w: 110, h: 38 },
        { x: 350, y: 205, w: 45, h: 145 },
        { x: 525, y: 95, w: 120, h: 38 },
        { x: 650, y: 315, w: 48, h: 105 }
      ]
    },
    {
      time: 90,
      activityRate: 0.7,
      moving: true,
      player: { x: 75, y: 465 },
      sample: { x: 745, y: 80 },
      exit: { x: 815, y: 465 },
      rocks: [
        {
          x: 180, y: 100, w: 115, h: 38,
          axis: "y", range: 45, speed: 0.65
        },
        {
          x: 350, y: 205, w: 45, h: 145,
          axis: "x", range: 45, speed: 0.75
        },
        {
          x: 540, y: 95, w: 120, h: 38,
          axis: "y", range: 40, speed: 0.8
        },
        {
          x: 650, y: 315, w: 48, h: 105,
          axis: "x", range: 35, speed: 0.7
        }
      ]
    }
  ];

  let levelIndex = 0;
  let score = 0;
  let timeLeft = 60;
  let activity = 0;
  let rocks = [];
  let sampleCollected = false;
  let gameState = "playing";
  let lastTime = 0;
  let elapsedTime = 0;

  const player = {
    x: 75,
    y: 465,
    r: 15,
    speed: 3.3
  };

  const sample = { x: 745, y: 80, r: 12 };
  const exit = { x: 815, y: 465, r: 22 };

  function loadLevel(index) {
    const data = LEVELS[index];

    player.x = data.player.x;
    player.y = data.player.y;

    sample.x = data.sample.x;
    sample.y = data.sample.y;

    exit.x = data.exit.x;
    exit.y = data.exit.y;

    timeLeft = data.time;
    activity = 0;
    elapsedTime = 0;
    sampleCollected = false;

    rocks = data.rocks.map((rock, i) => ({
      ...rock,
      phase: i * 1.7,
      originalX: rock.x,
      originalY: rock.y
    }));

    gameState = "playing";
    keys.clear();

    objectiveText.textContent =
      "Collect the glowing sample, then reach the green exit.";

    overlay.classList.add("hidden");
    updateHud();
    draw();
  }

  function updateHud() {
    scoreEl.textContent = score;
    timerEl.textContent = Math.max(0, Math.ceil(timeLeft));
    levelEl.textContent = `${levelIndex + 1} / 2`;
    levelChip.textContent = `LEVEL ${levelIndex + 1}`;

    activityFill.style.width =
      `${Math.min(100, activity)}%`;

    activityText.textContent =
      activity < 35 ? "Low" :
      activity < 70 ? "Rising" : "Critical";
  }

  function circleRectCollision(circle, rect) {
    const nearestX = Math.max(
      rect.x,
      Math.min(circle.x, rect.x + rect.w)
    );

    const nearestY = Math.max(
      rect.y,
      Math.min(circle.y, rect.y + rect.h)
    );

    const dx = circle.x - nearestX;
    const dy = circle.y - nearestY;

    return dx * dx + dy * dy < circle.r * circle.r;
  }

  function movePlayer(dx, dy) {
    const nextX = Math.max(
      player.r,
      Math.min(W - player.r, player.x + dx)
    );

    const nextY = Math.max(
      player.r,
      Math.min(H - player.r, player.y + dy)
    );

    const candidateX = { ...player, x: nextX };

    if (!rocks.some(rock =>
      circleRectCollision(candidateX, rock)
    )) {
      player.x = nextX;
    }

    const candidateY = { ...player, y: nextY };

    if (!rocks.some(rock =>
      circleRectCollision(candidateY, rock)
    )) {
      player.y = nextY;
    }
  }

  function updateRocks() {
    const data = LEVELS[levelIndex];

    if (!data.moving) return;

    rocks.forEach(rock => {
      const offset =
        Math.sin(elapsedTime * rock.speed + rock.phase) *
        rock.range;

      if (rock.axis === "x") {
        rock.x = rock.originalX + offset;
      }

      if (rock.axis === "y") {
        rock.y = rock.originalY + offset;
      }
    });
  }

  function showMessage(title, message, buttonText) {
    messageTitle.textContent = title;
    messageText.textContent = message;
    messageButton.textContent = buttonText;
    overlay.classList.remove("hidden");
  }

  function finishLevel() {
    score += Math.max(0, Math.ceil(timeLeft)) * 5;

    if (levelIndex === 0) {
      gameState = "between";

      showMessage(
        "Level 1 complete!",
        "Great work! Level 2 has moving rock barriers. You now have 90 seconds.",
        "Start level 2"
      );
    } else {
      gameState = "won";

      showMessage(
        "Expedition complete!",
        `You retrieved both samples! Final score: ${score}.`,
        "Play again"
      );
    }

    keys.clear();
  }

  function update(dt) {
    if (gameState !== "playing") return;

    const data = LEVELS[levelIndex];

    elapsedTime += dt;

    // Update moving obstacles.
    updateRocks();

    // Read keyboard controls.
    let dx = 0;
    let dy = 0;

    if (keys.has("arrowleft") || keys.has("a")) dx--;
    if (keys.has("arrowright") || keys.has("d")) dx++;
    if (keys.has("arrowup") || keys.has("w")) dy--;
    if (keys.has("arrowdown") || keys.has("s")) dy++;

    // Keep diagonal movement at the same speed.
    if (dx !== 0 && dy !== 0) {
      dx *= Math.SQRT1_2;
      dy *= Math.SQRT1_2;
    }

    movePlayer(
      dx * player.speed * dt * 60,
      dy * player.speed * dt * 60
    );

    // Update countdown and volcanic activity smoothly.
    timeLeft -= dt;
    activity += data.activityRate * dt;

    // Collect the sample.
    if (
      !sampleCollected &&
      Math.hypot(
        player.x - sample.x,
        player.y - sample.y
      ) < player.r + sample.r + 3
    ) {
      sampleCollected = true;
      score += 100;

      objectiveText.textContent =
        "Sample secured! Reach the green exit.";
    }

    // Check exit after sample collection.
    if (
      sampleCollected &&
      Math.hypot(
        player.x - exit.x,
        player.y - exit.y
      ) < player.r + exit.r
    ) {
      finishLevel();
      updateHud();
      return;
    }

    // Check losing conditions.
    if (timeLeft <= 0 || activity >= 100) {
      timeLeft = Math.max(0, timeLeft);
      activity = Math.min(100, activity);
      gameState = "lost";
      keys.clear();

      showMessage(
        "Expedition ended",
        "The timer or activity limit was reached. Try again!",
        "Retry level"
      );
    }

    updateHud();
  }

  function drawBackground() {
    ctx.fillStyle = "#211b2a";
    ctx.fillRect(0, 0, W, H);

    // Background grid.
    ctx.strokeStyle = "rgba(255,255,255,.045)";
    ctx.lineWidth = 1;

    for (let x = 0; x < W; x += 45) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }

    for (let y = 0; y < H; y += 45) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Volcanic glow.
    const glow = ctx.createRadialGradient(
      450, 270, 10,
      450, 270, 210
    );

    glow.addColorStop(0, "rgba(238,105,62,.13)");
    glow.addColorStop(1, "rgba(238,105,62,0)");

    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }

  function drawRocks() {
    rocks.forEach(rock => {
      ctx.fillStyle = "#6d6676";
      ctx.fillRect(rock.x, rock.y, rock.w, rock.h);

      ctx.strokeStyle = "#a69aab";
      ctx.lineWidth = 2;

      ctx.strokeRect(
        rock.x + 2,
        rock.y + 2,
        rock.w - 4,
        rock.h - 4
      );

      ctx.fillStyle = "rgba(255,255,255,.08)";
      ctx.fillRect(
        rock.x + 5,
        rock.y + 5,
        Math.max(0, rock.w - 10),
        4
      );
    });
  }

  function drawExit() {
    ctx.fillStyle = "#70e0a0";
    ctx.beginPath();
    ctx.arc(exit.x, exit.y, exit.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#c3ffda";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = "#173c2a";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("EXIT", exit.x, exit.y + 4);
  }

  function drawSample() {
    if (sampleCollected) return;

    ctx.save();

    ctx.shadowColor = "#ffe36e";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#ffe36e";

    ctx.beginPath();
    ctx.arc(sample.x, sample.y, sample.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = "#fff4bd";
    ctx.font = "12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("SAMPLE", sample.x, sample.y - 22);

    ctx.restore();
  }

  function drawPlayer() {
    ctx.save();

    ctx.shadowColor = "#7bc8ff";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#7bc8ff";

    ctx.beginPath();
    ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = "#18354a";

    ctx.beginPath();
    ctx.arc(player.x, player.y, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawObjective() {
    ctx.textAlign = "left";
    ctx.fillStyle = "#e7ddeb";
    ctx.font = "bold 14px sans-serif";

    ctx.fillText(
      sampleCollected
        ? "SAMPLE SECURED — REACH THE EXIT"
        : "FIND THE GLOWING SAMPLE",
      18,
      26
    );
  }

  function drawPauseScreen() {
    ctx.fillStyle = "#0b0812aa";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.font = "bold 34px sans-serif";
    ctx.fillText("PAUSED", W / 2, H / 2);

    ctx.font = "16px sans-serif";
    ctx.fillText("Press P to continue", W / 2, H / 2 + 35);
  }

  function draw() {
    drawBackground();
    drawRocks();
    drawExit();
    drawSample();
    drawPlayer();
    drawObjective();

    if (gameState === "paused") {
      drawPauseScreen();
    }
  }

  function handleMessageButton() {
    if (gameState === "between") {
      levelIndex = 1;
      loadLevel(levelIndex);
      return;
    }

    if (gameState === "won") {
      score = 0;
      levelIndex = 0;
    }

    loadLevel(levelIndex);
  }

  function frame(timestamp) {
    const dt = Math.min(
      (timestamp - (lastTime || timestamp)) / 1000,
      0.05
    );

    lastTime = timestamp;

    if (gameState === "playing") {
      update(dt);
    }

    draw();
    requestAnimationFrame(frame);
  }

  document.addEventListener("keydown", event => {
    const key = event.key.toLowerCase();

    if (
      ["arrowup", "arrowdown", "arrowleft", "arrowright", " "]
        .includes(key)
    ) {
      event.preventDefault();
    }

    if (
      key === "p" &&
      (gameState === "playing" || gameState === "paused")
    ) {
      gameState =
        gameState === "playing" ? "paused" : "playing";

      if (gameState === "paused") {
        keys.clear();
      }

      return;
    }

    if (gameState === "playing") {
      keys.add(key);
    }
  });

  document.addEventListener("keyup", event => {
    keys.delete(event.key.toLowerCase());
  });

  window.addEventListener("blur", () => {
    keys.clear();
  });

  restartButton.addEventListener("click", () => {
    loadLevel(levelIndex);
  });

  messageButton.addEventListener("click", handleMessageButton);

  // Mobile controls.
  document.querySelectorAll(".mobile-controls button")
    .forEach(button => {
      const keyMap = {
        up: "arrowup",
        down: "arrowdown",
        left: "arrowleft",
        right: "arrowright"
      };

      const key = keyMap[button.dataset.dir];

      if (!key) return;

      button.addEventListener("pointerdown", event => {
        event.preventDefault();

        if (gameState === "playing") {
          keys.add(key);
        }
      });

      ["pointerup", "pointerleave", "pointercancel"]
        .forEach(type => {
          button.addEventListener(type, () => {
            keys.delete(key);
          });
        });
    });

  loadLevel(0);
  requestAnimationFrame(frame);
})();

