"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function createElement() {
  const listeners = {};
  return {
    textContent: "",
    dataset: {},
    attributes: {},
    classList: {
      classes: new Set(),
      add(...names) {
        names.forEach((name) => this.classes.add(name));
      },
      remove(...names) {
        names.forEach((name) => this.classes.delete(name));
      },
      contains(name) {
        return this.classes.has(name);
      },
    },
    setAttribute(name, value) {
      this.attributes[name] = value;
    },
    addEventListener(name, callback) {
      listeners[name] = callback;
    },
    dispatch(name, event = {}) {
      listeners[name]?.(event);
    },
    querySelector(selector) {
      return selector === "h2" ? this.heading : this.paragraph;
    },
  };
}

function loadGame() {
  const elements = {
    "#game-canvas": createElement(),
    "#screen-message": createElement(),
    "#start-button": createElement(),
    "#status-pill": createElement(),
    "#level-value": createElement(),
    "#ore-value": createElement(),
    "#score-value": createElement(),
    "#objective-value": createElement(),
    "#hull-value": createElement(),
    "#fuel-value": createElement(),
    "#hull-stat": createElement(),
    "#fuel-stat": createElement(),
  };

  elements["#screen-message"].heading = createElement();
  elements["#screen-message"].paragraph = createElement();
  elements["#game-canvas"].width = 960;
  elements["#game-canvas"].height = 540;
  elements["#game-canvas"].getContext = () => ({
    createRadialGradient: () => ({ addColorStop() {} }),
    fillRect() {},
    beginPath() {},
    arc() {},
    fill() {},
    stroke() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    translate() {},
    rotate() {},
    save() {},
    restore() {},
  });

  const windowObject = {
    addEventListener() {},
  };
  const context = vm.createContext({
    console,
    document: {
      querySelector(selector) {
        return elements[selector];
      },
    },
    window: windowObject,
    performance: { now: () => 0 },
    requestAnimationFrame() {},
    Math,
    Set,
    elements,
  });

  const gamePath = path.join(__dirname, "..", "game.js");
  const source = fs.readFileSync(gamePath, "utf8");
  const testExports = `
    globalThis.__gameTest = {
      getState: () => ({
        gameState,
        currentLevel,
        levelOre,
        ore,
        score,
        player,
        asteroids,
        keys,
      }),
      setState: (values) => {
        if ("gameState" in values) gameState = values.gameState;
        if ("currentLevel" in values) currentLevel = values.currentLevel;
        if ("levelOre" in values) levelOre = values.levelOre;
        if ("ore" in values) ore = values.ore;
        if ("score" in values) score = values.score;
        if ("player" in values) player = values.player;
      },
      startGame,
      startNextLevel,
      togglePause,
      endGame,
      completeLevel,
      mineAsteroid,
      update,
      updateHud,
      resetGame,
      LEVELS,
      elements,
    };
  `;
  vm.runInContext(`${source}\n${testExports}`, context, { filename: gamePath });
  return context.__gameTest;
}

function test(name, callback) {
  try {
    callback();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
}

test("starts a fresh level-one mission", () => {
  const game = loadGame();
  game.startGame();
  const state = game.getState();
  assert.equal(state.gameState, "playing");
  assert.equal(state.currentLevel, 1);
  assert.equal(state.levelOre, 0);
  assert.equal(state.player.hull, 100);
  assert.equal(game.elements["#level-value"].textContent, "1 / 3");
});

test("pauses and resumes without advancing state", () => {
  const game = loadGame();
  game.startGame();
  game.togglePause();
  assert.equal(game.getState().gameState, "paused");
  game.togglePause();
  assert.equal(game.getState().gameState, "playing");
});

test("completes a level and carries progress to the next", () => {
  const game = loadGame();
  game.startGame();
  game.setState({ score: 400, ore: 7, levelOre: 11 });
  game.getState().player.hull = 82;
  game.getState().player.fuel = 64;
  game.completeLevel();
  assert.equal(game.getState().gameState, "levelcomplete");
  assert.equal(game.elements["#start-button"].textContent, "Continue");

  game.startNextLevel();
  const state = game.getState();
  assert.equal(state.gameState, "playing");
  assert.equal(state.currentLevel, 2);
  assert.equal(state.levelOre, 0);
  assert.equal(state.score, 400);
  assert.equal(state.ore, 7);
  assert.equal(state.player.hull, 82);
  assert.equal(state.player.fuel, 64);
});

test("shows a final mission-complete state", () => {
  const game = loadGame();
  game.startGame();
  game.setState({ currentLevel: 3, levelOre: 23 });
  game.completeLevel();
  assert.equal(game.getState().gameState, "levelcomplete");
  assert.equal(game.elements["#screen-message"].heading.textContent, "Mission complete");
  assert.equal(game.elements["#start-button"].textContent, "Restart mission");
});

test("ends a breached mission and restarts cleanly", () => {
  const game = loadGame();
  game.startGame();
  game.setState({ score: 900, ore: 9 });
  game.endGame();
  assert.equal(game.getState().gameState, "gameover");
  assert.equal(game.elements["#screen-message"].heading.textContent, "Hull breached");

  game.startGame();
  const state = game.getState();
  assert.equal(state.gameState, "playing");
  assert.equal(state.currentLevel, 1);
  assert.equal(state.score, 0);
  assert.equal(state.ore, 0);
});

test("mine completion triggers a level-clear state", () => {
  const game = loadGame();
  game.startGame();
  const state = game.getState();
  state.asteroids.length = 0;
  state.asteroids.push({
    x: state.player.x,
    y: state.player.y,
    radius: 30,
    ore: 1,
  });
  game.setState({ levelOre: game.LEVELS[0].goal - 1 });
  state.player.mining = 0.999;
  state.keys.add(" ");

  game.mineAsteroid(0.001);
  assert.equal(game.getState().gameState, "levelcomplete");
  assert.equal(game.getState().levelOre, game.LEVELS[0].goal);
});

test("collision damages hull and separates the ship", () => {
  const game = loadGame();
  game.startGame();
  const state = game.getState();
  state.asteroids.length = 0;
  state.asteroids.push({
    x: state.player.x + 20,
    y: state.player.y,
    radius: 24,
    vx: 0,
    vy: 0,
    rotation: 0,
    spin: 0,
    ore: 2,
    points: [1, 1, 1, 1, 1, 1, 1, 1, 1],
  });
  state.player.vx = 0;
  state.player.vy = 0;

  game.update(0.016);
  assert.equal(game.getState().player.hull, 88);
  assert.ok(game.getState().player.x <= state.asteroids[0].x - 37);
});

test("HUD marks low hull and fuel as critical", () => {
  const game = loadGame();
  game.startGame();
  game.getState().player.hull = 20;
  game.getState().player.fuel = 15;
  game.updateHud();
  assert.equal(game.elements["#hull-stat"].dataset.level, "critical");
  assert.equal(game.elements["#fuel-stat"].dataset.level, "critical");
});
