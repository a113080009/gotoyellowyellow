// 黃色代表色分析：只統計 HSL 範圍內的像素。
window.YellowColorAnalysis = (() => {
  const boundaryEpsilon = 1e-10;

  function rgbToHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    const lightness = (max + min) / 2;
    let hue = 0;
    let saturation = 0;

    if (delta !== 0) {
      saturation = delta / (1 - Math.abs(2 * lightness - 1));
      if (max === r) hue = ((g - b) / delta) % 6;
      else if (max === g) hue = (b - r) / delta + 2;
      else hue = (r - g) / delta + 4;
      hue *= 60;
      if (hue < 0) hue += 360;
    }
    return { h: hue, s: saturation * 100, l: lightness * 100 };
  }

  function analyzePixels(imageData, width, height) {
    const data = imageData.data || imageData;
    let yellowCount = 0;
    let redTotal = 0;
    let greenTotal = 0;
    let blueTotal = 0;
    let saturationTotal = 0;
    let lightnessTotal = 0;

    for (let index = 0; index < data.length; index += 4) {
      if (data[index + 3] === 0) continue;
      const hsl = rgbToHsl(data[index], data[index + 1], data[index + 2]);
      if (hsl.h < 35 - boundaryEpsilon || hsl.h > 70 + boundaryEpsilon ||
          hsl.s < 20 - boundaryEpsilon || hsl.l < 15 - boundaryEpsilon ||
          hsl.l > 92 + boundaryEpsilon) continue;

      yellowCount++;
      redTotal += data[index];
      greenTotal += data[index + 1];
      blueTotal += data[index + 2];
      saturationTotal += hsl.s;
      lightnessTotal += hsl.l;
    }

    if (!yellowCount) return { color: null, s: 0, l: 0, yellowRatio: 0 };
    const hex = [redTotal, greenTotal, blueTotal]
      .map(total => Math.round(total / yellowCount).toString(16).padStart(2, "0"))
      .join("");
    const round = value => Math.round(value * 100) / 100;
    return {
      color: `#${hex}`,
      s: round(saturationTotal / yellowCount),
      l: round(lightnessTotal / yellowCount),
      yellowRatio: round(yellowCount / (width * height) * 100),
    };
  }

  function analyzeImage(image) {
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth || image.width;
    canvas.height = image.naturalHeight || image.height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context || !canvas.width || !canvas.height) throw new Error("圖片無法繪製至畫布。");
    context.drawImage(image, 0, 0);
    return analyzePixels(context.getImageData(0, 0, canvas.width, canvas.height), canvas.width, canvas.height);
  }

  function loadImage(src, crossOrigin = false) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      if (crossOrigin) image.crossOrigin = "anonymous";
      const timer = setTimeout(() => {
        image.onload = image.onerror = null;
        image.src = "";
        reject(new Error("圖片讀取逾時，請重新整理後重試。"));
      }, 20000);
      image.onload = () => { clearTimeout(timer); resolve(image); };
      image.onerror = () => { clearTimeout(timer); reject(new Error("圖片載入失敗，請確認網路或重新整理以更新圖片連結。")); };
      image.src = src;
    });
  }

  async function analyzeUrl(src) {
    return analyzeImage(await loadImage(src, /^https?:\/\//i.test(src)));
  }

  async function analyzeFile(file) {
    const url = URL.createObjectURL(file);
    try {
      return analyzeImage(await loadImage(url));
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  return { analyzePixels, analyzeImage, analyzeUrl, analyzeFile };
})();
