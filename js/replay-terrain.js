// Shared by Player View and both duel cameras. Terrain comes from the
// installed client snapshot, independent of the recording or shared format.
(() => {
  "use strict";
  const size = 16, columns = 32;
  const across = 512, down = 256, indexLength = across * down;
  const chunkPixels = size * size;

  function create(buffer, sheet) {
    const bytes = new DataView(buffer);
    const count = (buffer.byteLength / 2 - indexLength) / (size * size);
    if (!Number.isInteger(count) || count < 1 || count > 65536 ||
        sheet.naturalWidth !== columns * size || !sheet.naturalHeight || sheet.naturalHeight % size)
      throw Error("Invalid terrain layout");
    const word = i => bytes.getUint16(i * 2, true);
    const tiles = sheet.naturalHeight / size * columns;
    for (let i = 0; i < buffer.byteLength / 2; i++) {
      if (word(i) >= (i < indexLength ? count : tiles)) throw Error("Invalid terrain reference");
    }

    // A view spans at most nine chunks. Keep a bounded set for two moving
    // cameras and backward scrubbing, without caching an entire world canvas.
    const cache = new Map();
    function chunk(id) {
      let image = cache.get(id);
      if (image) {
        cache.delete(id);
      } else {
        if (cache.size === 32) {
          const oldest = cache.keys().next().value;
          image = cache.get(oldest);
          cache.delete(oldest);
        } else {
          image = document.createElement("canvas");
          image.width = image.height = chunkPixels;
        }
        const ctx = image.getContext("2d", { alpha: false });
        const start = indexLength + id * size * size;
        for (let x = 0; x < size; x++) {
          for (let y = 0; y < size; y++) {
            const tile = word(start + x * size + y);
            ctx.drawImage(sheet, tile % columns * size, Math.floor(tile / columns) * size, size, size,
              x * size, y * size, size, size);
          }
        }
      }
      cache.set(id, image);
      return image;
    }

    return function draw(ctx, left, top, span) {
      // Replay canvases have an integral number of backing pixels per tile.
      // Let the canvas clip partial chunks, leaving out-of-world space blank.
      const scale = ctx.canvas.width / span;
      ctx.save();
      ctx.resetTransform();
      ctx.imageSmoothingEnabled = false;
      for (let x = Math.max(0, Math.floor(left / size)); x < across && x * size < left + span; x++) {
        for (let y = Math.max(0, Math.floor(top / size)); y < down && y * size < top + span; y++) {
          const image = chunk(word(x * down + y));
          ctx.drawImage(image, (x * size - left) * scale, (y * size - top) * scale, size * scale, size * scale);
        }
      }
      ctx.restore();
    };
  }

  async function load(revision) {
    const suffix = "?v=" + encodeURIComponent(revision);
    const sheet = new Image();
    sheet.src = "images/replay-tiles.png" + suffix;
    const [buffer] = await Promise.all([
      fetch("data/replay-terrain.bin" + suffix).then(response => {
        if (!response.ok) throw Error("Terrain unavailable");
        return new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
      }),
      sheet.decode(),
    ]);
    return create(buffer, sheet);
  }

  window.ReplayTerrain = { create, load };
})();
