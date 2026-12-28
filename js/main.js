window.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("gameCanvas");
  const fpsEl = document.getElementById("fpsCounter");
  const statusEl = document.getElementById("gameStatus");

  const game = new Game(canvas, fpsEl, statusEl);
  game.start();
});
