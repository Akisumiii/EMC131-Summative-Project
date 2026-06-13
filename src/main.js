class RPGScene extends Phaser.Scene {
  constructor() {
    super("RPGScene");

    this.player = null;
    this.playerSprite = null;
    this.playerShadow = null;
    this.playerHpBack = null;
    this.playerHpFill = null;

    this.cursors = null;
    this.keys = null;

    this.enemies = null;
    this.potions = null;
    this.obstacles = null;
    this.highGround = null;

    this.audio = {
      attack: null,
      hit: null,
      heal: null,
      move: null,
      ambience: null,
      movePlaying: false
    };

    this.worldConfig = {
      width: 1920,
      height: 1080
    };

    this.spriteConfig = {
      frameWidth: 64,
      frameHeight: 64,
      columnsPerRow: 14,
      scale: 0.95
    };

    this.slashConfig = {
      frameWidth: 128,
      frameHeight: 128,
      columnsPerRow: 3,
      scale: 1.15
    };

    this.potionConfig = {
      frameWidth: 64,
      frameHeight: 64,
      scale: 0.75,
      floatDistance: 8,
      floatDuration: 900,
      shadowWidth: 28,
      shadowHeight: 9
    };

    this.highGroundTileConfig = {
      small: {
        textureKey: "highGroundSmall",
        sourceX: 0,
        sourceY: 0,
        width: 384,
        height: 384
      },

      wide: {
        textureKey: "highGroundWide",
        sourceX: 256,
        sourceY: 0,
        width: 960,
        height: 384
      }
    };

    this.combatConfig = {
      slashDamage: 35,
      slashRange: 76,
      slashHitOffset: 45,
      enemyKnockbackForce: 260,
      enemyKnockbackDuration: 130
    };

    this.playerStats = {
      maxHp: 100,
      hp: 100,
      speed: 185,
      score: 0,

      facing: new Phaser.Math.Vector2(0, 1),
      facingName: "down",

      isMoving: false,
      isAttacking: false,
      isJumping: false,
      jumpCooldown: false
    };

    this.wave = 0;
    this.enemiesRemainingToSpawn = 0;
    this.enemiesAlive = 0;
    this.waveInProgress = false;

    this.selectedEnemy = null;

    this.ui = {};
  }

  preload() {
    this.load.image("mainGround", "assets/main_ground.png");
    this.load.image("highGroundTiles", "assets/highground_tiles.png");

    this.load.spritesheet("slimePlayer", "assets/slime_player.png", {
      frameWidth: this.spriteConfig.frameWidth,
      frameHeight: this.spriteConfig.frameHeight
    });

    this.load.spritesheet("slimeEnemy", "assets/slime_enemy.png", {
      frameWidth: this.spriteConfig.frameWidth,
      frameHeight: this.spriteConfig.frameHeight
    });

    this.load.spritesheet("slashEffect", "assets/slash_effect.png", {
      frameWidth: this.slashConfig.frameWidth,
      frameHeight: this.slashConfig.frameHeight
    });

    this.load.spritesheet("healPotion", "assets/heal_potion.png", {
      frameWidth: this.potionConfig.frameWidth,
      frameHeight: this.potionConfig.frameHeight
    });

    this.load.audio("attackSfx", "assets/audio/attack.wav");
    this.load.audio("hitSfx", "assets/audio/hit.wav");
    this.load.audio("healSfx", "assets/audio/heal.wav");
    this.load.audio("moveSfx", "assets/audio/move.wav");
    this.load.audio("ambienceMusic", "assets/audio/ambience.mp3");
  }

  create() {
    this.createHighGroundTileTextures();
    this.createAudio();
    this.createWorld();
    this.createGroups();
    this.createAnimations();
    this.createPlayer();
    this.createInput();
    this.createCollisions();
    this.createUI();

    this.spawnPotions(5);
    this.startNextWave();

    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.setBounds(
      0,
      0,
      this.worldConfig.width,
      this.worldConfig.height
    );
  }

  update(time, delta) {
    this.updatePlayer(delta);
    this.updateEnemies(time, delta);
    this.updateMovementSfx();
    this.updateUI();

    if (
      this.waveInProgress &&
      this.enemiesAlive <= 0 &&
      this.enemiesRemainingToSpawn <= 0
    ) {
      this.waveInProgress = false;
      this.time.delayedCall(1500, () => this.startNextWave());
    }
  }

  // -------------------------------------------------------------------------
  // Highground Tile Texture Extraction
  // -------------------------------------------------------------------------

  createHighGroundTileTextures() {
    const sourceImage = this.textures.get("highGroundTiles").getSourceImage();

    this.createTextureFromSource({
      textureKey: "highGroundSmall",
      sourceImage,
      sourceX: 0,
      sourceY: 0,
      sourceWidth: 384,
      sourceHeight: 384
    });

    this.createTextureFromSource({
      textureKey: "highGroundWide",
      sourceImage,
      sourceX: 384,
      sourceY: 0,
      sourceWidth: 960,
      sourceHeight: 384
    });
  }

  createTextureFromSource(config) {
    if (this.textures.exists(config.textureKey)) {
      this.textures.remove(config.textureKey);
    }

    const canvasTexture = this.textures.createCanvas(
      config.textureKey,
      config.sourceWidth,
      config.sourceHeight
    );

    const context = canvasTexture.getContext();

    context.clearRect(
      0,
      0,
      config.sourceWidth,
      config.sourceHeight
    );

    context.drawImage(
      config.sourceImage,
      config.sourceX,
      config.sourceY,
      config.sourceWidth,
      config.sourceHeight,
      0,
      0,
      config.sourceWidth,
      config.sourceHeight
    );

    canvasTexture.refresh();
  }

  // -------------------------------------------------------------------------
  // Audio
  // -------------------------------------------------------------------------

  createAudio() {
    if (this.cache.audio.exists("attackSfx")) {
      this.audio.attack = this.sound.add("attackSfx", {
        volume: 0.6
      });
    }

    if (this.cache.audio.exists("hitSfx")) {
      this.audio.hit = this.sound.add("hitSfx", {
        volume: 0.65
      });
    }

    if (this.cache.audio.exists("healSfx")) {
      this.audio.heal = this.sound.add("healSfx", {
        volume: 0.7
      });
    }

    if (this.cache.audio.exists("moveSfx")) {
      this.audio.move = this.sound.add("moveSfx", {
        volume: 0.22,
        loop: true
      });
    }

    if (this.cache.audio.exists("ambienceMusic")) {
      this.audio.ambience = this.sound.add("ambienceMusic", {
        volume: 0.35,
        loop: true
      });

      this.audio.ambience.play();
    }
  }

  playSound(soundKey) {
    const sound = this.audio[soundKey];

    if (!sound) {
      return;
    }

    sound.play();
  }

  updateMovementSfx() {
    if (!this.audio.move) {
      return;
    }

    const shouldPlayMoveSfx =
      this.playerStats.hp > 0 &&
      this.playerStats.isMoving &&
      !this.playerStats.isAttacking &&
      !this.playerStats.isJumping;

    if (shouldPlayMoveSfx && !this.audio.movePlaying) {
      this.audio.move.play();
      this.audio.movePlaying = true;
      return;
    }

    if (!shouldPlayMoveSfx && this.audio.movePlaying) {
      this.audio.move.stop();
      this.audio.movePlaying = false;
    }
  }

  // -------------------------------------------------------------------------
  // World
  // -------------------------------------------------------------------------

  createWorld() {
    this.physics.world.setBounds(
      0,
      0,
      this.worldConfig.width,
      this.worldConfig.height
    );

    const bg = this.add.image(
      this.worldConfig.width * 0.5,
      this.worldConfig.height * 0.5,
      "mainGround"
    );

    bg.setDisplaySize(this.worldConfig.width, this.worldConfig.height);
    bg.setDepth(-100);
  }

  createGroups() {
    this.obstacles = this.physics.add.staticGroup();
    this.highGround = this.physics.add.staticGroup();

    this.enemies = this.physics.add.group();
    this.potions = this.physics.add.group();

    this.createHighGroundTile({
      tile: "small",
      x: 390,
      y: 200
    });

    this.createHighGroundTile({
      tile: "wide",
      x: 1640,
      y: 300
    });

    this.createHighGroundTile({
      tile: "small",
      x: 1450,
      y: 760
    });

    this.createHighGroundTile({
      tile: "wide",
      x: 390,
      y: 910
    });
  }

  createHighGroundTile(config) {
    const tileData = this.highGroundTileConfig[config.tile];

    if (!tileData) {
      console.warn(`Invalid highground tile type: ${config.tile}`);
      return null;
    }

    const highGroundImage = this.add.image(
      config.x,
      config.y,
      tileData.textureKey
    );

    highGroundImage.setOrigin(0.5, 0.5);
    highGroundImage.setDepth(config.depth ?? 2);

    this.physics.add.existing(highGroundImage, true);

    highGroundImage.body.setSize(tileData.width, tileData.height);
    highGroundImage.body.setOffset(0, 0);
    highGroundImage.body.updateFromGameObject();

    this.highGround.add(highGroundImage);

    return highGroundImage;
  }

  createObstacle(x, y, width, height, color) {
    const rect = this.add.rectangle(x, y, width, height, color, 0.85);
    rect.setStrokeStyle(3, 0x3a281b);
    rect.setDepth(3);

    this.physics.add.existing(rect, true);
    this.obstacles.add(rect);

    return rect;
  }

  // -------------------------------------------------------------------------
  // Animation Setup
  // -------------------------------------------------------------------------

  createAnimations() {
    this.createPlayerAnimations();
    this.createEnemyAnimations();
    this.createSlashAnimations();
  }

  createPlayerAnimations() {
    const directions = ["down", "left", "right", "up"];

    directions.forEach((direction, rowIndex) => {
      this.createPlayerAnimation(direction, rowIndex, "idle", 0, 3, 6, true);
      this.createPlayerAnimation(direction, rowIndex, "move", 4, 7, 10, true);
      this.createPlayerAnimation(direction, rowIndex, "jump", 8, 10, 8, false);
      this.createPlayerAnimation(direction, rowIndex, "attack", 11, 13, 12, false);
    });
  }

  createPlayerAnimation(direction, rowIndex, action, startColumn, endColumn, frameRate, repeat) {
    const frames = [];

    for (let column = startColumn; column <= endColumn; column++) {
      frames.push({
        key: "slimePlayer",
        frame: this.getPlayerFrameIndex(rowIndex, column)
      });
    }

    this.anims.create({
      key: `player-${action}-${direction}`,
      frames,
      frameRate,
      repeat: repeat ? -1 : 0
    });
  }

  createEnemyAnimations() {
    const directions = ["down", "left", "right", "up"];

    directions.forEach((direction, rowIndex) => {
      this.createEnemyAnimation(direction, rowIndex, "idle", 0, 3, 6, true);
      this.createEnemyAnimation(direction, rowIndex, "move", 4, 7, 10, true);
      this.createEnemyAnimation(direction, rowIndex, "jump", 8, 10, 8, false);
      this.createEnemyAnimation(direction, rowIndex, "attack", 11, 13, 12, false);
    });
  }

  createEnemyAnimation(direction, rowIndex, action, startColumn, endColumn, frameRate, repeat) {
    const frames = [];

    for (let column = startColumn; column <= endColumn; column++) {
      frames.push({
        key: "slimeEnemy",
        frame: this.getEnemyFrameIndex(rowIndex, column)
      });
    }

    this.anims.create({
      key: `enemy-${action}-${direction}`,
      frames,
      frameRate,
      repeat: repeat ? -1 : 0
    });
  }

  createSlashAnimations() {
    const directions = ["down", "left", "right", "up"];

    directions.forEach((direction, rowIndex) => {
      const frames = [];

      for (let column = 0; column <= 2; column++) {
        frames.push({
          key: "slashEffect",
          frame: this.getSlashFrameIndex(rowIndex, column)
        });
      }

      this.anims.create({
        key: `slash-${direction}`,
        frames,
        frameRate: 16,
        repeat: 0
      });
    });
  }

  getPlayerFrameIndex(row, column) {
    return row * this.spriteConfig.columnsPerRow + column;
  }

  getEnemyFrameIndex(row, column) {
    return row * this.spriteConfig.columnsPerRow + column;
  }

  getSlashFrameIndex(row, column) {
    return row * this.slashConfig.columnsPerRow + column;
  }

  // -------------------------------------------------------------------------
  // Player
  // -------------------------------------------------------------------------

  createPlayer() {
    this.player = this.add.container(960, 620);

    this.playerShadow = this.add.ellipse(0, 18, 34, 12, 0x000000, 0.28);

    this.playerSprite = this.add.sprite(
      0,
      0,
      "slimePlayer",
      this.getPlayerFrameIndex(0, 0)
    );

    this.playerSprite.setScale(this.spriteConfig.scale);
    this.playerSprite.setOrigin(0.5, 0.62);
    this.playerSprite.play("player-idle-down");

    this.player.add([this.playerShadow, this.playerSprite]);

    this.physics.add.existing(this.player);

    this.player.body.setCircle(19);
    this.player.body.setSize(38, 38);
    this.player.body.setOffset(-19, -19);
    this.player.body.setCollideWorldBounds(true);

    this.player.depth = 5;

    this.createPlayerHealthBar();
  }

  createPlayerHealthBar() {
    this.playerHpBack = this.add.rectangle(
      this.player.x,
      this.player.y - 34,
      46,
      7,
      0x111111
    ).setDepth(50);

    this.playerHpFill = this.add.rectangle(
      this.player.x - 23,
      this.player.y - 34,
      46,
      7,
      0x32e875
    ).setOrigin(0, 0.5).setDepth(51);
  }

  updatePlayerHealthBar() {
    if (!this.playerHpBack || !this.playerHpFill || !this.player) {
      return;
    }

    this.playerHpBack.setPosition(this.player.x, this.player.y - 34);
    this.playerHpFill.setPosition(this.player.x - 23, this.player.y - 34);

    const hpPercent = Phaser.Math.Clamp(
      this.playerStats.hp / this.playerStats.maxHp,
      0,
      1
    );

    this.playerHpFill.width = 46 * hpPercent;

    const shouldShow = this.playerStats.hp > 0;
    this.playerHpBack.setVisible(shouldShow);
    this.playerHpFill.setVisible(shouldShow);
  }

  createInput() {
    this.cursors = this.input.keyboard.createCursorKeys();

    this.keys = this.input.keyboard.addKeys({
      W: Phaser.Input.Keyboard.KeyCodes.W,
      A: Phaser.Input.Keyboard.KeyCodes.A,
      S: Phaser.Input.Keyboard.KeyCodes.S,
      D: Phaser.Input.Keyboard.KeyCodes.D,
      SPACE: Phaser.Input.Keyboard.KeyCodes.SPACE
    });

    this.input.on("pointerdown", () => {
      this.performSlashAttack();
    });
  }

  updatePlayer(delta) {
    if (this.playerStats.hp <= 0) {
      this.player.body.setVelocity(0);
      return;
    }

    const move = new Phaser.Math.Vector2(0, 0);

    if (this.cursors.left.isDown || this.keys.A.isDown) {
      move.x -= 1;
    }

    if (this.cursors.right.isDown || this.keys.D.isDown) {
      move.x += 1;
    }

    if (this.cursors.up.isDown || this.keys.W.isDown) {
      move.y -= 1;
    }

    if (this.cursors.down.isDown || this.keys.S.isDown) {
      move.y += 1;
    }

    this.playerStats.isMoving = move.lengthSq() > 0;

    if (this.playerStats.isMoving) {
      move.normalize();
      this.playerStats.facing.copy(move);
      this.playerStats.facingName = this.getDirectionNameFromVector(move);
    }

    const speed = this.playerStats.isAttacking
      ? this.playerStats.speed * 0.45
      : this.playerStats.speed;

    this.player.body.setVelocity(move.x * speed, move.y * speed);

    if (Phaser.Input.Keyboard.JustDown(this.keys.SPACE)) {
      this.performJump(this.player, this.playerStats);
    }

    this.updatePlayerAnimation();
  }

  updatePlayerAnimation() {
    if (!this.playerSprite || this.playerStats.hp <= 0) {
      return;
    }

    const direction = this.playerStats.facingName;

    if (this.playerStats.isAttacking) {
      this.playPlayerAnim(`player-attack-${direction}`, true);
      return;
    }

    if (this.playerStats.isJumping) {
      this.playPlayerAnim(`player-jump-${direction}`, true);
      return;
    }

    if (this.playerStats.isMoving) {
      this.playPlayerAnim(`player-move-${direction}`, true);
      return;
    }

    this.playPlayerAnim(`player-idle-${direction}`, true);
  }

  playPlayerAnim(animationKey, ignoreIfPlaying = true) {
    if (!this.playerSprite) {
      return;
    }

    if (ignoreIfPlaying && this.playerSprite.anims.currentAnim?.key === animationKey) {
      return;
    }

    this.playerSprite.play(animationKey);
  }

  getDirectionNameFromVector(vector) {
    if (Math.abs(vector.x) > Math.abs(vector.y)) {
      return vector.x < 0 ? "left" : "right";
    }

    return vector.y < 0 ? "up" : "down";
  }

  // -------------------------------------------------------------------------
  // Attack
  // -------------------------------------------------------------------------

  performSlashAttack() {
    if (this.playerStats.isAttacking || this.playerStats.hp <= 0) {
      return;
    }

    this.playerStats.isAttacking = true;

    const direction = this.playerStats.facingName;
    const facing = this.playerStats.facing.clone().normalize();

    this.playSound("attack");

    this.playPlayerAnim(`player-attack-${direction}`, false);
    this.spawnSlashVisual(direction);

    const hitX = this.player.x + facing.x * this.combatConfig.slashHitOffset;
    const hitY = this.player.y + facing.y * this.combatConfig.slashHitOffset;

    this.enemies.children.iterate((enemy) => {
      if (!enemy || !enemy.active || enemy.stats.hp <= 0) {
        return;
      }

      const distanceToHitPoint = Phaser.Math.Distance.Between(
        hitX,
        hitY,
        enemy.x,
        enemy.y
      );

      if (distanceToHitPoint <= this.combatConfig.slashRange) {
        this.damageEnemy(enemy, this.combatConfig.slashDamage, facing);
      }
    });

    this.time.delayedCall(320, () => {
      this.playerStats.isAttacking = false;
    });
  }

  spawnSlashVisual(direction) {
    const offset = this.getSlashOffset(direction);

    const slash = this.add.sprite(
      this.player.x + offset.x,
      this.player.y + offset.y,
      "slashEffect"
    );

    slash.setScale(this.slashConfig.scale);
    slash.setDepth(40);
    slash.setOrigin(0.5, 0.5);
    slash.play(`slash-${direction}`);

    slash.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      slash.destroy();
    });
  }

  getSlashOffset(direction) {
    switch (direction) {
      case "down":
        return { x: 0, y: 38 };

      case "left":
        return { x: -42, y: 0 };

      case "right":
        return { x: 42, y: 0 };

      case "up":
        return { x: 0, y: -42 };

      default:
        return { x: 0, y: 38 };
    }
  }

  performJump(actor, stats) {
    if (stats.isJumping || stats.jumpCooldown) {
      return;
    }

    stats.isJumping = true;
    stats.jumpCooldown = true;

    actor.depth = 30;

    if (actor === this.player) {
      const direction = this.playerStats.facingName;
      this.playPlayerAnim(`player-jump-${direction}`, false);
    } else {
      const direction = stats.facingName ?? "down";
      this.playEnemyAnim(actor, `enemy-jump-${direction}`, false);
    }

    const visualTarget = actor === this.player
      ? this.playerSprite
      : actor.sprite;

    const shadowTarget = actor === this.player
      ? this.playerShadow
      : actor.shadow;

    if (!visualTarget) {
      stats.isJumping = false;
      stats.jumpCooldown = false;
      actor.depth = actor === this.player ? 5 : 4;
      return;
    }

    this.tweens.add({
      targets: visualTarget,
      y: visualTarget.y - 28,
      scaleX: visualTarget.scaleX * 1.04,
      scaleY: visualTarget.scaleY * 1.08,
      duration: 160,
      ease: "Quad.easeOut",
      yoyo: true,
      onComplete: () => {
        stats.isJumping = false;
        actor.depth = actor === this.player ? 5 : 4;

        if (actor === this.player && this.playerSprite) {
          this.playerSprite.y = 0;
          this.playerSprite.setScale(this.spriteConfig.scale);
        }

        if (actor !== this.player && actor.sprite) {
          actor.sprite.y = 0;
          actor.sprite.setScale(this.spriteConfig.scale);
        }

        this.time.delayedCall(350, () => {
          stats.jumpCooldown = false;
        });
      }
    });

    if (shadowTarget) {
      this.tweens.add({
        targets: shadowTarget,
        scaleX: 0.72,
        scaleY: 0.72,
        alpha: 0.15,
        duration: 160,
        ease: "Quad.easeOut",
        yoyo: true,
        onComplete: () => {
          shadowTarget.setScale(1);
          shadowTarget.setAlpha(actor === this.player ? 0.28 : 0.25);
        }
      });
    }
  }

  // -------------------------------------------------------------------------
  // Potions
  // -------------------------------------------------------------------------

  spawnPotions(count) {
    for (let i = 0; i < count; i++) {
      const pos = this.getRandomClearPosition();
      const potion = this.add.container(pos.x, pos.y);

      const shadow = this.add.ellipse(
        0,
        18,
        this.potionConfig.shadowWidth,
        this.potionConfig.shadowHeight,
        0x000000,
        0.24
      );

      const sprite = this.add.sprite(0, 0, "healPotion", 0);
      sprite.setScale(this.potionConfig.scale);
      sprite.setOrigin(0.5, 0.62);

      potion.shadow = shadow;
      potion.sprite = sprite;

      potion.add([shadow, sprite]);
      potion.setDepth(4);

      this.physics.add.existing(potion);

      potion.body.setCircle(17);
      potion.body.setSize(34, 34);
      potion.body.setOffset(-17, -17);

      this.potions.add(potion);
      this.createPotionFloatTween(potion);
    }
  }

  createPotionFloatTween(potion) {
    if (!potion || !potion.sprite) {
      return;
    }

    this.tweens.add({
      targets: potion.sprite,
      y: -this.potionConfig.floatDistance,
      duration: this.potionConfig.floatDuration,
      ease: "Sine.easeInOut",
      yoyo: true,
      repeat: -1
    });

    if (potion.shadow) {
      this.tweens.add({
        targets: potion.shadow,
        scaleX: 0.82,
        scaleY: 0.82,
        alpha: 0.14,
        duration: this.potionConfig.floatDuration,
        ease: "Sine.easeInOut",
        yoyo: true,
        repeat: -1
      });
    }
  }

  collectPotion(player, potion) {
    if (!potion.active) {
      return;
    }

    if (this.playerStats.hp >= this.playerStats.maxHp) {
      return;
    }

    this.playerStats.hp = Math.min(
      this.playerStats.maxHp,
      this.playerStats.hp + 30
    );

    this.playSound("heal");

    this.tweens.killTweensOf(potion);

    if (potion.sprite) {
      this.tweens.killTweensOf(potion.sprite);
    }

    if (potion.shadow) {
      this.tweens.killTweensOf(potion.shadow);
    }

    potion.destroy();

    this.time.delayedCall(4500, () => {
      this.spawnPotions(1);
    });
  }

  // -------------------------------------------------------------------------
  // Enemy / Waves
  // -------------------------------------------------------------------------

  startNextWave() {
    this.wave += 1;
    this.waveInProgress = true;
    this.enemiesRemainingToSpawn = 3 + this.wave * 2;

    this.ui.waveText.setText(`Wave: ${this.wave} | Enemies: ${this.enemiesAlive}`);

    this.time.addEvent({
      delay: Math.max(350, 950 - this.wave * 50),
      repeat: this.enemiesRemainingToSpawn - 1,
      callback: () => {
        this.spawnEnemy();
        this.enemiesRemainingToSpawn -= 1;
      }
    });
  }

  spawnEnemy() {
    const spawn = this.getRandomSpawnEdgePosition();

    const enemy = this.add.container(spawn.x, spawn.y);

    const shadow = this.add.ellipse(0, 18, 34, 12, 0x000000, 0.25);

    const sprite = this.add.sprite(
      0,
      0,
      "slimeEnemy",
      this.getEnemyFrameIndex(0, 0)
    );

    sprite.setScale(this.spriteConfig.scale);
    sprite.setOrigin(0.5, 0.62);
    sprite.play("enemy-idle-down");

    enemy.shadow = shadow;
    enemy.sprite = sprite;

    enemy.add([shadow, sprite]);

    this.physics.add.existing(enemy);

    enemy.body.setCircle(18);
    enemy.body.setCollideWorldBounds(true);
    enemy.body.setSize(36, 36);
    enemy.body.setOffset(-18, -18);

    enemy.stats = {
      maxHp: 70 + this.wave * 12,
      hp: 70 + this.wave * 12,
      speed: 85 + this.wave * 6,
      damage: 8 + Math.floor(this.wave * 1.5),

      facing: new Phaser.Math.Vector2(0, 1),
      facingName: "down",

      isMoving: false,
      isAttacking: false,
      attackCooldown: false,

      isJumping: false,
      jumpCooldown: false,
      isKnockedBack: false,

      stuckTimer: 0,
      lastPos: new Phaser.Math.Vector2(enemy.x, enemy.y)
    };

    enemy.depth = 4;

    enemy.hpBack = this.add.rectangle(enemy.x, enemy.y - 34, 42, 6, 0x111111)
      .setDepth(50);

    enemy.hpFill = this.add.rectangle(enemy.x - 21, enemy.y - 34, 42, 6, 0xff2222)
      .setOrigin(0, 0.5)
      .setDepth(51);

    this.enemies.add(enemy);
    this.enemiesAlive += 1;
  }

  updateEnemies(time, delta) {
    this.selectedEnemy = null;

    let nearestDistance = Infinity;

    this.enemies.children.iterate((enemy) => {
      if (!enemy || !enemy.active) {
        return;
      }

      if (enemy.stats.hp <= 0) {
        return;
      }

      if (enemy.stats.isKnockedBack) {
        enemy.stats.isMoving = false;
        this.updateEnemyAnimation(enemy);
        this.updateEnemyHealthBar(enemy);
        return;
      }

      const toPlayer = new Phaser.Math.Vector2(
        this.player.x - enemy.x,
        this.player.y - enemy.y
      );

      const distance = toPlayer.length();

      if (distance < nearestDistance) {
        nearestDistance = distance;
        this.selectedEnemy = enemy;
      }

      if (distance > 28) {
        toPlayer.normalize();

        enemy.stats.isMoving = true;
        enemy.stats.facing.copy(toPlayer);
        enemy.stats.facingName = this.getDirectionNameFromVector(toPlayer);

        enemy.body.setVelocity(
          toPlayer.x * enemy.stats.speed,
          toPlayer.y * enemy.stats.speed
        );

        this.handleEnemyJumpIfBlocked(enemy, delta);
      } else {
        enemy.body.setVelocity(0);
        enemy.stats.isMoving = false;

        if (distance > 0) {
          toPlayer.normalize();
          enemy.stats.facing.copy(toPlayer);
          enemy.stats.facingName = this.getDirectionNameFromVector(toPlayer);
        }

        this.enemyAttackPlayer(enemy);
      }

      this.updateEnemyAnimation(enemy);
      this.updateEnemyHealthBar(enemy);
    });
  }

  updateEnemyAnimation(enemy) {
    if (!enemy || !enemy.active || !enemy.sprite || !enemy.stats) {
      return;
    }

    const direction = enemy.stats.facingName ?? "down";

    if (enemy.stats.isAttacking) {
      this.playEnemyAnim(enemy, `enemy-attack-${direction}`, true);
      return;
    }

    if (enemy.stats.isJumping) {
      this.playEnemyAnim(enemy, `enemy-jump-${direction}`, true);
      return;
    }

    if (enemy.stats.isMoving) {
      this.playEnemyAnim(enemy, `enemy-move-${direction}`, true);
      return;
    }

    this.playEnemyAnim(enemy, `enemy-idle-${direction}`, true);
  }

  playEnemyAnim(enemy, animationKey, ignoreIfPlaying = true) {
    if (!enemy || !enemy.active || !enemy.sprite) {
      return;
    }

    if (ignoreIfPlaying && enemy.sprite.anims.currentAnim?.key === animationKey) {
      return;
    }

    enemy.sprite.play(animationKey);
  }

  handleEnemyJumpIfBlocked(enemy, delta) {
    const stats = enemy.stats;

    const movedDistance = Phaser.Math.Distance.Between(
      enemy.x,
      enemy.y,
      stats.lastPos.x,
      stats.lastPos.y
    );

    if (movedDistance < 0.4) {
      stats.stuckTimer += delta;
    } else {
      stats.stuckTimer = 0;
    }

    stats.lastPos.set(enemy.x, enemy.y);

    if (
      stats.stuckTimer > 450 &&
      !stats.isJumping &&
      !stats.jumpCooldown &&
      !stats.isKnockedBack
    ) {
      this.performJump(enemy, stats);
      stats.stuckTimer = 0;
    }
  }

  enemyAttackPlayer(enemy) {
    if (enemy.stats.attackCooldown || this.playerStats.hp <= 0) {
      return;
    }

    enemy.stats.attackCooldown = true;
    enemy.stats.isAttacking = true;
    enemy.stats.isMoving = false;

    this.playEnemyAnim(enemy, `enemy-attack-${enemy.stats.facingName}`, false);

    this.playerStats.hp = Math.max(
      0,
      this.playerStats.hp - enemy.stats.damage
    );

    this.playSound("hit");

    this.cameras.main.shake(100, 0.004);

    this.time.delayedCall(320, () => {
      if (enemy && enemy.active) {
        enemy.stats.isAttacking = false;
      }
    });

    this.time.delayedCall(650, () => {
      if (enemy && enemy.active) {
        enemy.stats.attackCooldown = false;
      }
    });
  }

  damageEnemy(enemy, damage, knockbackDirection) {
    enemy.stats.hp = Math.max(0, enemy.stats.hp - damage);

    this.playSound("hit");
    this.applyEnemyKnockback(enemy, knockbackDirection);

    if (enemy.sprite) {
      this.tweens.add({
        targets: enemy.sprite,
        scaleX: this.spriteConfig.scale * 1.16,
        scaleY: this.spriteConfig.scale * 1.16,
        duration: 70,
        yoyo: true,
        onComplete: () => {
          if (enemy && enemy.active && enemy.sprite) {
            enemy.sprite.setScale(this.spriteConfig.scale);
          }
        }
      });
    }

    if (enemy.stats.hp <= 0) {
      this.killEnemy(enemy);
    }
  }

  applyEnemyKnockback(enemy, direction) {
    if (!enemy || !enemy.active || !enemy.body) {
      return;
    }

    const knockback = direction.clone();

    if (knockback.lengthSq() <= 0) {
      knockback.set(0, 1);
    }

    knockback.normalize();

    enemy.stats.isKnockedBack = true;
    enemy.stats.isMoving = false;
    enemy.stats.isAttacking = false;

    enemy.body.setVelocity(
      knockback.x * this.combatConfig.enemyKnockbackForce,
      knockback.y * this.combatConfig.enemyKnockbackForce
    );

    this.time.delayedCall(this.combatConfig.enemyKnockbackDuration, () => {
      if (!enemy || !enemy.active || !enemy.body) {
        return;
      }

      enemy.body.setVelocity(0);
      enemy.stats.isKnockedBack = false;
      enemy.stats.lastPos.set(enemy.x, enemy.y);
    });
  }

  killEnemy(enemy) {
    if (!enemy.active) {
      return;
    }

    this.playerStats.score += 10;
    this.enemiesAlive -= 1;

    if (enemy.hpBack) {
      enemy.hpBack.destroy();
    }

    if (enemy.hpFill) {
      enemy.hpFill.destroy();
    }

    enemy.body.enable = false;

    this.tweens.add({
      targets: enemy,
      alpha: 0,
      scale: 0.5,
      duration: 250,
      onComplete: () => {
        enemy.destroy();
      }
    });
  }

  updateEnemyHealthBar(enemy) {
    if (!enemy.hpBack || !enemy.hpFill) {
      return;
    }

    enemy.hpBack.setPosition(enemy.x, enemy.y - 34);
    enemy.hpFill.setPosition(enemy.x - 21, enemy.y - 34);

    const hpPercent = Phaser.Math.Clamp(
      enemy.stats.hp / enemy.stats.maxHp,
      0,
      1
    );

    enemy.hpFill.width = 42 * hpPercent;
  }

  // -------------------------------------------------------------------------
  // Collision
  // -------------------------------------------------------------------------

  createCollisions() {
    this.physics.add.collider(
      this.player,
      this.obstacles,
      null,
      () => !this.playerStats.isJumping,
      this
    );

    this.physics.add.collider(
      this.player,
      this.highGround,
      null,
      () => !this.playerStats.isJumping,
      this
    );

    this.physics.add.collider(
      this.enemies,
      this.obstacles,
      null,
      (enemy) => !enemy.stats?.isJumping,
      this
    );

    this.physics.add.collider(
      this.enemies,
      this.highGround,
      null,
      (enemy) => !enemy.stats?.isJumping,
      this
    );

    this.physics.add.collider(this.enemies, this.enemies);

    this.physics.add.overlap(
      this.player,
      this.potions,
      this.collectPotion,
      null,
      this
    );
  }

  // -------------------------------------------------------------------------
  // UI
  // -------------------------------------------------------------------------

  createUI() {
    const hudTextStyle = {
      fontSize: "22px",
      color: "#ffffff",
      stroke: "#000000",
      strokeThickness: 4
    };

    this.ui.waveText = this.add.text(18, 18, "Wave: 0 | Enemies: 0", hudTextStyle)
      .setScrollFactor(0)
      .setDepth(101);

    this.ui.scoreText = this.add.text(
      this.scale.width - 18,
      18,
      "Score: 0",
      hudTextStyle
    ).setOrigin(1, 0).setScrollFactor(0).setDepth(101);

    this.ui.controlsText = this.add.text(
      22,
      this.scale.height - 22,
      "Controls\nMove: WASD / Arrow Keys\nAttack: Left Click\nJump: Space\nPotion: Walk Over",
      {
        fontSize: "13px",
        color: "#ffffff",
        stroke: "#000000",
        strokeThickness: 3,
        lineSpacing: 2
      }
    ).setOrigin(0, 1).setScrollFactor(0).setDepth(101);

    this.ui.gameOverText = this.add.text(
      this.scale.width * 0.5,
      this.scale.height * 0.5,
      "",
      {
        fontSize: "48px",
        color: "#ffffff",
        stroke: "#000000",
        strokeThickness: 6,
        align: "center"
      }
    ).setOrigin(0.5).setScrollFactor(0).setDepth(200);
  }

  updateUI() {
    this.updatePlayerHealthBar();

    this.ui.scoreText.setText(`Score: ${this.playerStats.score}`);

    this.ui.waveText.setText(
      `Wave: ${this.wave} | Enemies: ${this.enemiesAlive}`
    );

    if (this.playerStats.hp <= 0) {
      this.ui.gameOverText.setText("GAME OVER\nRefresh to Restart");
      this.player.setAlpha(0.45);

      if (this.audio.move && this.audio.movePlaying) {
        this.audio.move.stop();
        this.audio.movePlaying = false;
      }
    }
  }

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------

  getRandomSpawnEdgePosition() {
    const margin = 80;
    const side = Phaser.Math.Between(0, 3);

    if (side === 0) {
      return {
        x: Phaser.Math.Between(0, this.worldConfig.width),
        y: margin
      };
    }

    if (side === 1) {
      return {
        x: Phaser.Math.Between(0, this.worldConfig.width),
        y: this.worldConfig.height - margin
      };
    }

    if (side === 2) {
      return {
        x: margin,
        y: Phaser.Math.Between(0, this.worldConfig.height)
      };
    }

    return {
      x: this.worldConfig.width - margin,
      y: Phaser.Math.Between(0, this.worldConfig.height)
    };
  }

  getRandomClearPosition() {
    return {
      x: Phaser.Math.Between(120, this.worldConfig.width - 120),
      y: Phaser.Math.Between(120, this.worldConfig.height - 120)
    };
  }
}

const config = {
  type: Phaser.AUTO,
  parent: "game-container",
  width: 960,
  height: 540,
  backgroundColor: "#1d1d1d",
  pixelArt: true,
  physics: {
    default: "arcade",
    arcade: {
      debug: false
    }
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  scene: [RPGScene]
};

new Phaser.Game(config);