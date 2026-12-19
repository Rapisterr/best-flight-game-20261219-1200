// input-controls.js — keyboard stick and throttle, mouse drag steering,
// and the one-shot keys (cargo drop, camera, pause, reset).

export function newControls() {
  return { pitch: 0, roll: 0, rudder: 0, throttleDelta: 0,
           dropPressed: false, cameraPressed: false, pausePressed: false, resetPressed: false };
}

export function attachInput(canvas, controls) {
  const keys = new Set();
  let mouseDown = false, mouseX = 0, mouseY = 0, dragX = 0, dragY = 0;
  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      if (e.code === 'Space') controls.dropPressed = true;
      if (e.code === 'KeyC') controls.cameraPressed = true;
      if (e.code === 'KeyP') controls.pausePressed = true;
      if (e.code === 'KeyR') controls.resetPressed = true;
    }
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('pointerdown', (e) => { mouseDown = true; mouseX = e.clientX; mouseY = e.clientY; });
  addEventListener('pointerup', () => { mouseDown = false; dragX = 0; dragY = 0; });
  addEventListener('pointermove', (e) => {
    if (!mouseDown) return;
    dragX = Math.max(-1, Math.min(1, (e.clientX - mouseX) / 160));
    dragY = Math.max(-1, Math.min(1, (e.clientY - mouseY) / 160));
  });

  return function pollControls() {
    controls.pitch = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0) - dragY;
    controls.roll = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0) + dragX;
    controls.rudder = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    controls.throttleDelta = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    controls.pitch = Math.max(-1, Math.min(1, controls.pitch));
    controls.roll = Math.max(-1, Math.min(1, controls.roll));
  };
}
