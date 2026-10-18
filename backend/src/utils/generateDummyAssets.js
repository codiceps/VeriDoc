const fs = require('fs');
const path = require('path');
const { encodeRGBAtoPNG } = require('./pngEncoder');

const assetsDir = path.resolve(__dirname, '../../assets');
if (!fs.existsSync(assetsDir)) {
  fs.mkdirSync(assetsDir, { recursive: true });
}

// -------------------------------------------------------------
// 1. GENERATE WET SIGNATURE (ttd-kaprodi.png)
// Realistic dark-blue fountain pen signature with natural curve strokes
// -------------------------------------------------------------
function generateSignature() {
  const width = 360;
  const height = 160;
  const buffer = Buffer.alloc(width * height * 4); // All 0 = transparent

  function setPixel(x, y, r, g, b, a) {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const idx = (y * width + x) * 4;
    // Simple alpha blending
    const existingA = buffer[idx + 3] / 255;
    const newA = a / 255;
    const outA = newA + existingA * (1 - newA);
    if (outA > 0) {
      buffer[idx] = Math.round((r * newA + buffer[idx] * existingA * (1 - newA)) / outA);
      buffer[idx + 1] = Math.round((g * newA + buffer[idx + 1] * existingA * (1 - newA)) / outA);
      buffer[idx + 2] = Math.round((b * newA + buffer[idx + 2] * existingA * (1 - newA)) / outA);
      buffer[idx + 3] = Math.round(outA * 255);
    }
  }

  function drawThickLine(x0, y0, x1, y1, radius, color) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    const steps = Math.ceil(dist * 2);
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const cx = x0 + dx * t;
      const cy = y0 + dy * t;
      for (let ox = -radius; ox <= radius; ox++) {
        for (let oy = -radius; oy <= radius; oy++) {
          const d = Math.hypot(ox, oy);
          if (d <= radius) {
            const alpha = Math.round(color[3] * Math.max(0, 1 - (d / radius) * 0.4));
            setPixel(Math.round(cx + ox), Math.round(cy + oy), color[0], color[1], color[2], alpha);
          }
        }
      }
    }
  }

  // Draw smooth parametric bezier curve
  function drawBezier(p0, p1, p2, p3, baseRadius, color) {
    const steps = 100;
    let prevX = p0.x;
    let prevY = p0.y;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const u = 1 - t;
      const x = u*u*u*p0.x + 3*u*u*t*p1.x + 3*u*t*t*p2.x + t*t*t*p3.x;
      const y = u*u*u*p0.y + 3*u*u*t*p1.y + 3*u*t*t*p2.y + t*t*t*p3.y;
      
      // Dynamic pressure simulation
      const pressure = Math.sin(t * Math.PI) * 0.8 + 0.6;
      drawThickLine(prevX, prevY, x, y, Math.max(1, Math.round(baseRadius * pressure)), color);
      prevX = x;
      prevY = y;
    }
  }

  const inkColor = [22, 53, 138, 240]; // Royal blue ink (#16358a)

  // Initial Loop (Capital letter flourish)
  drawBezier({x: 50, y: 120}, {x: 40, y: 30}, {x: 90, y: 20}, {x: 95, y: 95}, 2.4, inkColor);
  drawBezier({x: 95, y: 95}, {x: 100, y: 130}, {x: 65, y: 135}, {x: 60, y: 100}, 2.2, inkColor);
  drawBezier({x: 60, y: 100}, {x: 55, y: 60}, {x: 120, y: 65}, {x: 130, y: 110}, 2.0, inkColor);

  // Middle quick cursive waves
  drawBezier({x: 130, y: 110}, {x: 140, y: 80}, {x: 155, y: 80}, {x: 165, y: 105}, 1.8, inkColor);
  drawBezier({x: 165, y: 105}, {x: 175, y: 75}, {x: 190, y: 75}, {x: 200, y: 105}, 1.8, inkColor);
  drawBezier({x: 200, y: 105}, {x: 210, y: 70}, {x: 230, y: 65}, {x: 240, y: 100}, 1.7, inkColor);

  // Big dramatic stroke loop
  drawBezier({x: 240, y: 100}, {x: 270, y: 25}, {x: 295, y: 40}, {x: 285, y: 115}, 2.3, inkColor);
  drawBezier({x: 285, y: 115}, {x: 275, y: 145}, {x: 220, y: 145}, {x: 210, y: 125}, 2.0, inkColor);

  // Expressive underline flourish across
  drawBezier({x: 70, y: 130}, {x: 160, y: 145}, {x: 280, y: 138}, {x: 335, y: 120}, 2.0, inkColor);
  drawBezier({x: 335, y: 120}, {x: 345, y: 116}, {x: 348, y: 122}, {x: 330, y: 125}, 1.5, inkColor);

  // Subtle ink dot
  for (let ox = -2; ox <= 2; ox++) {
    for (let oy = -2; oy <= 2; oy++) {
      if (Math.hypot(ox, oy) <= 2) {
        setPixel(320 + ox, 105 + oy, inkColor[0], inkColor[1], inkColor[2], 230);
      }
    }
  }

  const png = encodeRGBAtoPNG(width, height, buffer);
  fs.writeFileSync(path.join(assetsDir, 'ttd-kaprodi.png'), png);
  console.log('✔ Generated ttd-kaprodi.png');
}

// -------------------------------------------------------------
// 2. GENERATE OFFICIAL STAMP (stempel-kampus.png)
// Circular academic seal in authentic violet-blue ink with transparency
// -------------------------------------------------------------
function generateStamp() {
  const size = 300;
  const buffer = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const stampColor = [35, 60, 165, 215]; // Traditional violet-blue stamp (#233ca5)

  function setPixel(x, y, r, g, b, a) {
    if (x < 0 || x >= size || y < 0 || y >= size) return;
    const idx = (y * size + x) * 4;
    buffer[idx] = r;
    buffer[idx + 1] = g;
    buffer[idx + 2] = b;
    buffer[idx + 3] = a;
  }

  // Draw anti-aliased ring
  function drawRing(rInner, rOuter) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d >= rInner - 1 && d <= rOuter + 1) {
          let alpha = 1;
          if (d < rInner) alpha = 1 - (rInner - d);
          else if (d > rOuter) alpha = 1 - (d - rOuter);
          alpha = Math.max(0, Math.min(1, alpha));
          if (alpha > 0) {
            // Slight natural rubber stamp ink texture variation
            const noise = 0.85 + 0.15 * Math.sin(x * 12.3 + y * 7.7);
            const finalA = Math.round(stampColor[3] * alpha * noise);
            setPixel(x, y, stampColor[0], stampColor[1], stampColor[2], finalA);
          }
        }
      }
    }
  }

  // Double concentric rings
  drawRing(136, 142); // Outer ring (thickness ~6px)
  drawRing(118, 121); // Inner ring (thickness ~3px)
  drawRing(62, 65);   // Center medallion ring

  // Draw star / emblem in center
  function drawStar(sx, sy, rOut, rIn, points) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const d = Math.hypot(x - sx, y - sy);
        if (d <= rOut) {
          const angle = Math.atan2(y - sy, x - sx) + Math.PI / 2;
          const armAngle = (2 * Math.PI) / points;
          const relAngle = ((angle % armAngle) + armAngle) % armAngle;
          const maxR = rIn / (Math.cos(relAngle - armAngle / 2) || 1);
          if (d <= Math.min(rOut, maxR * 1.4)) {
            setPixel(x, y, stampColor[0], stampColor[1], stampColor[2], Math.round(stampColor[3] * 0.9));
          }
        }
      }
    }
  }

  // Star in the center
  drawStar(cx, cy, 32, 14, 5);

  // Left & Right Star accents
  drawStar(cx - 92, cy, 10, 4, 5);
  drawStar(cx + 92, cy, 10, 4, 5);

  // Decorative dots around the ring band to emulate Indonesian official campus stamp
  const count = 36;
  for (let i = 0; i < count; i++) {
    const th = (i * 2 * Math.PI) / count;
    const px = Math.round(cx + 128 * Math.cos(th));
    const py = Math.round(cy + 128 * Math.sin(th));
    for (let ox = -2; ox <= 2; ox++) {
      for (let oy = -2; oy <= 2; oy++) {
        if (Math.hypot(ox, oy) <= 2) {
          setPixel(px + ox, py + oy, stampColor[0], stampColor[1], stampColor[2], Math.round(stampColor[3] * 0.85));
        }
      }
    }
  }

  // Center banner lines
  for (let x = cx - 45; x <= cx + 45; x++) {
    for (let oy = -1; oy <= 1; oy++) {
      setPixel(x, cy - 38 + oy, stampColor[0], stampColor[1], stampColor[2], Math.round(stampColor[3] * 0.85));
      setPixel(x, cy + 38 + oy, stampColor[0], stampColor[1], stampColor[2], Math.round(stampColor[3] * 0.85));
    }
  }

  const png = encodeRGBAtoPNG(size, size, buffer);
  fs.writeFileSync(path.join(assetsDir, 'stempel-kampus.png'), png);
  console.log('✔ Generated stempel-kampus.png');
}

// -------------------------------------------------------------
// 3. GENERATE CAMPUS CREST LOGO (logo-kampus.png)
// Elegant academic university crest shield in navy & gold
// -------------------------------------------------------------
function generateLogo() {
  const width = 200;
  const height = 200;
  const buffer = Buffer.alloc(width * height * 4);
  const cx = width / 2;
  const cy = height / 2;

  function setPixel(x, y, r, g, b, a) {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const idx = (y * width + x) * 4;
    buffer[idx] = r;
    buffer[idx + 1] = g;
    buffer[idx + 2] = b;
    buffer[idx + 3] = a;
  }

  // Draw shield outline & fill
  for (let y = 15; y < 185; y++) {
    for (let x = 20; x < 180; x++) {
      const nx = (x - cx) / 75; // -1 to 1
      const ny = (y - 30) / 140; // 0 to 1
      
      // Academic shield curve formula
      let inside = false;
      if (ny <= 0.6) {
        inside = Math.abs(nx) <= 1.0;
      } else {
        const bottomFactor = Math.pow(Math.abs(nx), 1.8) + (ny - 0.6) / 0.4;
        inside = bottomFactor <= 1.0;
      }

      if (inside) {
        // Gold border vs Navy Blue fill
        const isBorder = (Math.abs(nx) >= 0.86) || (y <= 24) || (ny > 0.6 && Math.pow(Math.abs(nx), 1.8) + (ny - 0.6) / 0.4 >= 0.88);
        if (isBorder) {
          // Elegant Warm Gold
          setPixel(x, y, 218, 165, 32, 255);
        } else {
          // Rich Academic Navy Blue with subtle gradient
          const blueShade = Math.round(30 + ny * 25);
          setPixel(x, y, 15, blueShade, 85, 255);
        }
      }
    }
  }

  // Draw Open Book icon inside shield (white/gold)
  for (let y = 75; y < 115; y++) {
    for (let x = 60; x < 140; x++) {
      const relY = y - 75;
      const leftPage = (x >= 65 && x <= 95) && (relY >= 5 && relY <= 30);
      const rightPage = (x >= 105 && x <= 135) && (relY >= 5 && relY <= 30);
      if (leftPage || rightPage) {
        setPixel(x, y, 245, 248, 255, 255);
      }
    }
  }

  // Golden Torch / Star above the book
  for (let dy = -12; dy <= 12; dy++) {
    for (let dx = -12; dx <= 12; dx++) {
      if (Math.hypot(dx, dy) <= 10) {
        setPixel(cx + dx, 55 + dy, 245, 195, 45, 255);
      }
    }
  }

  const png = encodeRGBAtoPNG(width, height, buffer);
  fs.writeFileSync(path.join(assetsDir, 'logo-kampus.png'), png);
  console.log('✔ Generated logo-kampus.png');
}

generateSignature();
generateStamp();
generateLogo();
console.log('All dummy official assets generated successfully in backend/assets!');
