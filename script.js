(() => {
  const FRAME_COUNT = 240;
  const FRAME_DIR = "./Subject_turns_wearing_glasses_1ca16783-png-frames";
  const SMOOTHING_SPEED = 12; // Time-normalized damping factor for 60Hz/120Hz+ smoothness

  const canvas = document.getElementById("frame-canvas");
  const ctx = canvas.getContext("2d", { alpha: false });

  const frames = new Array(FRAME_COUNT).fill(null);
  let targetProgress = 0;
  let currentProgress = 0;
  let lastDrawnIndex = -1;
  let lastTimestamp = performance.now();

  function framePath(index) {
    const padded = String(index + 1).padStart(3, "0");
    return `${FRAME_DIR}/ezgif-frame-${padded}.png`;
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    lastDrawnIndex = -1;
    const currentIndex = Math.min(
      FRAME_COUNT - 1,
      Math.max(0, Math.round(currentProgress * (FRAME_COUNT - 1)))
    );
    drawFrame(currentIndex);
  }

  function findNearestLoadedIndex(targetIndex) {
    if (frames[targetIndex]) return targetIndex;
    for (let offset = 1; offset < FRAME_COUNT; offset++) {
      if (targetIndex - offset >= 0 && frames[targetIndex - offset]) {
        return targetIndex - offset;
      }
      if (targetIndex + offset < FRAME_COUNT && frames[targetIndex + offset]) {
        return targetIndex + offset;
      }
    }
    return -1;
  }

  function drawFrame(index) {
    const resolvedIndex = findNearestLoadedIndex(index);
    if (resolvedIndex === -1 || resolvedIndex === lastDrawnIndex) return;

    const img = frames[resolvedIndex];
    if (!img) return;

    const cw = window.innerWidth;
    const ch = window.innerHeight;
    const iw = img.width;
    const ih = img.height;

    // Cover-fit calculation so the frame fills the viewport seamlessly
    const scale = Math.max(cw / iw, ch / ih);
    const drawW = iw * scale;
    const drawH = ih * scale;
    const offsetX = (cw - drawW) * 0.5;
    const offsetY = (ch - drawH) * 0.5;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

    lastDrawnIndex = resolvedIndex;
  }

  function updateTargetFromScroll() {
    const maxScroll =
      document.documentElement.scrollHeight - window.innerHeight;
    if (maxScroll <= 0) {
      targetProgress = 0;
      return;
    }
    const scrolled = Math.min(Math.max(window.scrollY, 0), maxScroll);
    targetProgress = scrolled / maxScroll;
  }

  function animate(now) {
    const dt = Math.min((now - lastTimestamp) / 1000, 0.1);
    lastTimestamp = now;

    const diff = targetProgress - currentProgress;
    if (Math.abs(diff) > 0.00005) {
      const factor = 1 - Math.exp(-SMOOTHING_SPEED * dt);
      currentProgress += diff * factor;
    } else {
      currentProgress = targetProgress;
    }

    const frameIndex = Math.min(
      FRAME_COUNT - 1,
      Math.max(0, Math.round(currentProgress * (FRAME_COUNT - 1)))
    );

    drawFrame(frameIndex);
    requestAnimationFrame(animate);
  }

  async function loadFrame(index) {
    const img = new Image();
    img.decoding = "async";
    img.src = framePath(index);

    try {
      await img.decode();
      if (typeof createImageBitmap === "function") {
        frames[index] = await createImageBitmap(img);
      } else {
        frames[index] = img;
      }
      if (index === 0 && lastDrawnIndex === -1) {
        drawFrame(0);
      }
    } catch {
      if (img.complete && img.naturalWidth > 0) {
        frames[index] = img;
      }
    }
  }

  async function preloadAllFrames() {
    await loadFrame(0);

    const BATCH_SIZE = 12;
    for (let start = 1; start < FRAME_COUNT; start += BATCH_SIZE) {
      const batch = [];
      for (let i = start; i < Math.min(start + BATCH_SIZE, FRAME_COUNT); i++) {
        batch.push(loadFrame(i));
      }
      await Promise.all(batch);
    }
  }

  window.addEventListener("scroll", updateTargetFromScroll, { passive: true });
  window.addEventListener("resize", resizeCanvas, { passive: true });

  resizeCanvas();
  updateTargetFromScroll();
  preloadAllFrames();
  requestAnimationFrame(animate);
})();
