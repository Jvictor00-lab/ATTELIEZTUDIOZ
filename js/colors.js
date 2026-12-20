/**
 * Color Utilities for Ateliê
 */

// Convert RGB to HEX
export function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
}

// Parse HEX to RGB
export function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    return clean.split('').map(c => parseInt(c + c, 16));
  }
  return [parseInt(clean.slice(0, 2), 16), parseInt(clean.slice(2, 4), 16), parseInt(clean.slice(4, 6), 16)];
}

// Convert RGB to HSL
export function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
}

// Convert HSL to RGB
export function hslToRgb(h, s, l) {
  h /= 360; s /= 100; l /= 100;
  const hue2rgb = (p, q, t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1/6) return p + (q - p) * 6 * t;
    if (t < 1/2) return q;
    if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
    return p;
  };

  let r, g, b;
  if (s === 0) {
    r = g = b = l;
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1/3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1/3);
  }
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

// Convert HSL to HEX
export function hslToHex(h, s, l) {
  const [r, g, b] = hslToRgb(h, s, l);
  return rgbToHex(r, g, b);
}

// Get all color formats
export function getColorFormats(hex) {
  const [r, g, b] = hexToRgb(hex);
  const [h, s, l] = rgbToHsl(r, g, b);
  return {
    hex: hex.toUpperCase(),
    rgb: `rgb(${r}, ${g}, ${b})`,
    hsl: `hsl(${h}, ${s}%, ${l}%)`
  };
}

// Parse color string to HEX
export function parseColor(str) {
  const s = str.trim().toLowerCase();

  // HEX
  let m = s.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (m) {
    let h = m[1];
    if (h.length === 3) h = [...h].map(c => c + c).join('');
    return '#' + h.toUpperCase();
  }

  // RGB / RGBA
  m = s.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)[\s,]*[\d.]*\s*\)$/);
  if (m) {
    const [r, g, b] = m.slice(1).map(Number);
    if (Math.max(r, g, b) <= 255) return rgbToHex(r, g, b);
  }

  // HSL / HSLA
  m = s.match(/^hsla?\(\s*([\d.]+)[\s,]+([\d.]+)%?[\s,]+([\d.]+)%?[\s,]*[\d.]*\s*\)$/);
  if (m) {
    const [h, s, l] = m.slice(1).map(Number);
    if (h <= 360 && s <= 100 && l <= 100) {
      const [r, g, b] = hslToRgb(h, s, l);
      return rgbToHex(r, g, b);
    }
  }

  return null;
}

// Generate color variations
export function generateVariations(hex, count = 5) {
  const [r, g, b] = hexToRgb(hex);
  const [h, s, l] = rgbToHsl(r, g, b);
  const variations = [];

  for (let i = 0; i < count; i++) {
    const newL = Math.min(95, Math.max(5, l + (i - 2) * 15));
    const [nr, ng, nb] = hslToRgb(h, s, newL);
    variations.push(rgbToHex(nr, ng, nb));
  }
  return variations;
}

// Generate complementary colors
export function getComplementary(hex) {
  const [r, g, b] = hexToRgb(hex);
  const [h, s, l] = rgbToHsl(r, g, b);
  const compH = (h + 180) % 360;
  const [cr, cg, cb] = hslToRgb(compH, s, l);
  return rgbToHex(cr, cg, cb);
}

// Generate triadic colors
export function getTriadic(hex) {
  const [r, g, b] = hexToRgb(hex);
  const [h, s, l] = rgbToHsl(r, g, b);
  return [
    hex,
    ...[120, 240].map(offset => {
      const [nr, ng, nb] = hslToRgb((h + offset) % 360, s, l);
      return rgbToHex(nr, ng, nb);
    })
  ];
}

// Generate analogous colors
export function getAnalogous(hex, count = 5, angle = 30) {
  const [r, g, b] = hexToRgb(hex);
  const [h, s, l] = rgbToHsl(r, g, b);
  const colors = [];

  for (let i = 0; i < count; i++) {
    const offset = (i - Math.floor(count / 2)) * angle;
    const [nr, ng, nb] = hslToRgb((h + offset + 360) % 360, s, l);
    colors.push(rgbToHex(nr, ng, nb));
  }
  return colors;
}

// Extract dominant colors from image
export async function extractColors(file, colorCount = 6) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    // Timeout for image loading (10 seconds)
    const timeoutId = setTimeout(() => {
      reject(new Error('Timeout ao carregar a imagem'));
    }, 10000);

    reader.onload = (e) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      
      img.onload = () => {
        clearTimeout(timeoutId);
        try {
          const canvas = document.createElement('canvas');
          const size = 150;
          canvas.width = canvas.height = size;
          const ctx = canvas.getContext('2d');
          
          // Fill with white first to handle transparent images
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, size, size);
          
          ctx.drawImage(img, 0, 0, size, size);
          const imageData = ctx.getImageData(0, 0, size, size).data;

          // Simple color quantization using clustering
          const colorMap = new Map();
          for (let i = 0; i < imageData.length; i += 4) {
            const alpha = imageData[i + 3];
            if (alpha < 128) continue;

            // Quantize to reduce color space (16 levels per channel = 4096 colors)
            const r = imageData[i] >> 4 << 4;
            const g = imageData[i + 1] >> 4 << 4;
            const b = imageData[i + 2] >> 4 << 4;
            const key = `${r},${g},${b}`;
            colorMap.set(key, (colorMap.get(key) || 0) + 1);
          }

          // Sort by frequency
          const sorted = [...colorMap.entries()].sort((a, b) => b[1] - a[1]);
          const colors = [];

          for (const [key, count] of sorted) {
            const [r, g, b] = key.split(',').map(Number);
            const hex = rgbToHex(r, g, b);

            // Skip very light/white colors (likely background)
            const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            if (luminance > 0.95) continue;

            // Check if too similar to existing colors
            const tooSimilar = colors.some(existing => {
              const [er, eg, eb] = hexToRgb(existing.h);
              const dist = Math.sqrt((r - er) ** 2 + (g - eg) ** 2 + (b - eb) ** 2);
              return dist < 50; // Slightly lower threshold for better variety
            });

            if (!tooSimilar) {
              colors.push({h: hex, n: `Cor ${colors.length + 1}`});
              if (colors.length >= colorCount) break;
            }
          }

          // Ensure we have at least some colors
          if (colors.length === 0) {
            colors.push({h: '#8B7CF6', n: 'Cor 1'});
          }

          resolve(colors);
        } catch (err) {
          clearTimeout(timeoutId);
          reject(err);
        }
      };
      
      img.onerror = () => {
        clearTimeout(timeoutId);
        reject(new Error('Falha ao carregar a imagem. Tente outro arquivo.'));
      };
      
      img.src = e.target.result;
    };
    
    reader.onerror = () => {
      clearTimeout(timeoutId);
      reject(new Error('Erro ao ler o arquivo'));
    };
    
    reader.readAsDataURL(file);
  });
}

// Color contrast ratio (WCAG)
export function getContrastRatio(hex1, hex2) {
  const getLuminance = (hex) => {
    const [r, g, b] = hexToRgb(hex).map(v => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  const l1 = getLuminance(hex1);
  const l2 = getLuminance(hex2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

// Get accessible text color for background
export function getTextColor(hex) {
  const contrastWhite = getContrastRatio(hex, '#FFFFFF');
  const contrastBlack = getContrastRatio(hex, '#000000');
  return contrastWhite > contrastBlack ? '#FFFFFF' : '#000000';
}

// Check if color is dark
export function isDark(hex) {
  const [r, g, b] = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.5;
}