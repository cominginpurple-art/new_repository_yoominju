// HAPA KRISTIN — lens interaction for layout v2
(() => {
  const poster = document.querySelector(".poster");
  const model = poster.querySelector(".model");
  const eyeFrame = poster.querySelector("#eye-frame");
  const buttons = [...poster.querySelectorAll(".color-button")];
  const popup = poster.querySelector(".window-content");
  const detail = poster.querySelector(".detail-eye");
  const product = poster.querySelector(".product-content");
  const background = poster.querySelector(".background");
  const objects = [...poster.querySelectorAll(".objects img")];
  const baseSrc = model.getAttribute("src");
  const detailSrc = detail.getAttribute("src");
  const frames = ["open", "quarter", "half", "threequarter", "closed"].map(
    (n) => `assets/eyes/aligned/${n}.png`,
  );
  const themes = {
    black: {
      name: "Teary Black",
      ko: "티어리 블랙",
      desc: "눈빛을 또렷하고 촉촉하게 만들어주는 차분한 딥 블랙 렌즈",
      tint: null,
      filter: "sepia(0) hue-rotate(0deg) saturate(1)",
      ink: "#514368",
      glow: "#b49dfd",
    },
    beige: {
      name: "Sweet Beige",
      ko: "스위트 베이지",
      desc: "부드러운 베이지빛으로 눈매에 따뜻한 분위기를 더해주는 렌즈",
      tint: [151, 132, 114],
      filter: "sepia(0.65) hue-rotate(0deg) saturate(0.75)",
      ink: "#725641",
      glow: "#d9bd97",
    },
    green: {
      name: "Lucky Green",
      ko: "럭키 그린",
      desc: "은은한 세이지 그린으로 맑고 차분한 눈빛을 연출하는 렌즈",
      tint: [127, 139, 116],
      filter: "sepia(0.65) hue-rotate(54deg) saturate(0.65)",
      ink: "#53664d",
      glow: "#a9c5a3",
    },
    pink: {
      name: "Baby Pink",
      ko: "베이비 핑크",
      desc: "부드러운 로즈 핑크빛으로 사랑스러운 분위기를 더해주는 렌즈",
      tint: [153, 127, 139],
      filter: "sepia(0.6) hue-rotate(-75deg) saturate(0.8)",
      ink: "#88566e",
      glow: "#e4b1d0",
    },
  };
  const keys = Object.keys(themes);
  const backgrounds = Object.fromEntries(
    keys.map((k) => [k, `assets/background/${k}.png`]),
  );
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const load = (src) =>
    new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => {
        if (im.decode) im.decode().then(() => resolve(im), reject);
        else resolve(im);
      };
      im.onerror = () => reject(new Error("Cannot load " + src));
      im.src = src;
    });
  // Pixel coordinates are based on the original 630 x 922 aligned model.
  const iris = [
    [315, 456, 22, 20],
    [498, 464, 22, 20],
  ];
  const masks = [
    iris,
    [
      [315, 460, 21, 18],
      [498, 468, 21, 18],
    ],
    [
      [315, 460, 20, 14],
      [498, 470, 20, 14],
    ],
    [
      [315, 462, 19, 8],
      [498, 471, 19, 8],
    ],
    [],
  ];
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  function tintImage(im, regions, color) {
    const canvas = document.createElement("canvas");
    canvas.width = im.naturalWidth;
    canvas.height = im.naturalHeight;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(im, 0, 0);
    for (const [cx, cy, rx, ry] of regions) {
      const x0 = Math.max(0, Math.floor(cx - rx)),
        y0 = Math.max(0, Math.floor(cy - ry));
      const w = Math.min(canvas.width - x0, Math.ceil(2 * rx + 1)),
        h = Math.min(canvas.height - y0, Math.ceil(2 * ry + 1));
      const data = ctx.getImageData(x0, y0, w, h),
        p = data.data;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4,
            r = p[i],
            g = p[i + 1],
            b = p[i + 2];
          const d = Math.hypot((x + x0 - cx) / rx, (y + y0 - cy) / ry);
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          // Exclude skin, white sclera, catchlights, and the darkest pupil.
          const skin = clamp((r - g - 12) / 23),
            light = clamp((190 - lum) / 65);
          const strength =
            clamp((1 - d) / 0.3) *
            clamp((lum - 25) / 45) *
            light *
            (1 - skin) *
            0.38;
          if (!strength || !p[i + 3]) continue;
          const mean = 0.299 * color[0] + 0.587 * color[1] + 0.114 * color[2];
          for (let c = 0; c < 3; c++) {
            const target = lum * 1.08 + (color[c] - mean) * 0.75 + 3;
            p[i + c] = clamp(
              p[i + c] * (1 - strength) + target * strength,
              0,
              255,
            );
          }
        }
      ctx.putImageData(data, x0, y0);
    }
    return canvas.toDataURL("image/png");
  }
  let selected = "black",
    busy = false;
  const variants = { black: { model: baseSrc, frames, detail: detailSrc } };
  // Generate variants in memory; original PNG files are never overwritten.
  const ready = Promise.all([
    load(baseSrc),
    ...frames.map(load),
    load(detailSrc),
    ...keys.map((k) => load(`assets/lens/${k}.png`)),
    ...keys.map((k) => load(backgrounds[k])),
  ])
    .then((images) => {
      const [base, ...rest] = images;
      const fs = rest.slice(0, 5),
        closeup = rest[5];
      for (const key of keys.slice(1)) {
        const c = themes[key].tint;
        variants[key] = {
          model: tintImage(base, iris, c),
          frames: fs.map((im, i) =>
            i === 4 ? frames[4] : tintImage(im, masks[i], c),
          ),
          detail: tintImage(closeup, [[153, 149, 64, 57]], c),
        };
      }
      return Promise.all(
        keys
          .slice(1)
          .flatMap((k) => [
            variants[k].model,
            ...variants[k].frames,
            variants[k].detail,
          ])
          .map(load),
      );
    })
    .catch((err) => {
      console.error("Lens preload failed:", err);
      return false;
    });
  // Theme filters are applied only to decorations, never the model or eye whites.
  if (background) {
    background.style.filter = "none";
    background.style.backgroundImage = `url("${backgrounds.black}")`;
  }
  // One duration and easing for both the background and decorative objects.
  const themeDuration = 1200;
  const themeTiming = `${themeDuration}ms ease-in-out`;
  objects.forEach((im) => {
    im.style.transition = `filter ${themeTiming}`;
    im.style.filter = themes.black.filter;
  });
  const windowBar = poster.querySelector(".window-bar");
  if (windowBar) windowBar.style.transition = `background ${themeTiming}`;

  // All four backgrounds have already loaded in `ready` before a click.
  // Prepare the overlay without awaiting anything during the actual switch.
  function prepareBackground(key) {
    if (!background) return null;
    background.style.filter = "none";
    const layer = document.createElement("div");
    layer.className = "background-fade";
    Object.assign(layer.style, {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      backgroundImage: `url("${backgrounds[key]}")`,
      backgroundSize: "cover",
      backgroundPosition: "center",
      backgroundRepeat: "no-repeat",
      pointerEvents: "none",
      opacity: "0",
      transition: `opacity ${themeTiming}`,
    });
    background.appendChild(layer);
    // Commit starting styles so both transitions start in the same update.
    layer.getBoundingClientRect();
    return layer;
  }
  function finishBackground(layer, key) {
    if (!layer) return Promise.resolve();
    return new Promise((resolve) => {
      let timer;
      const finish = () => {
        clearTimeout(timer);
        layer.removeEventListener("transitionend", onEnd);
        background.style.backgroundImage = `url("${backgrounds[key]}")`;
        layer.remove();
        resolve();
      };
      const onEnd = (e) => {
        if (e.target === layer && e.propertyName === "opacity") finish();
      };
      layer.addEventListener("transitionend", onEnd);
      timer = setTimeout(finish, themeDuration + 100);
    });
  }
  const css = document.createElement("style");
  css.textContent = `.poster[data-lens] .color-button.active {box-shadow:0 0 .35cqw .1cqw #fff,0 0 .9cqw .24cqw var(--lens-glow),inset 0 0 .85cqw #fff;} .poster[data-lens] .color-button.active::after {background:var(--lens-glow);color:var(--lens-ink);} .poster:not([data-lens="black"]) :is(.main-title,.information>h1,.brand,.brand-logo,.brand-mark,.slogan,.sub-title,.title-subtitle,.tagline,.product-content,.color-button,.window-content p,.marquee-track span) {color:var(--lens-ink);}`;
  document.head.append(css);
  function applyTheme(key) {
    const t = themes[key],
      v = variants[key];
    const layer = prepareBackground(key);
    poster.dataset.lens = key;
    poster.style.setProperty("--lens-glow", t.glow);
    poster.style.setProperty("--lens-ink", t.ink);
    // Start the background and object transitions synchronously.
    if (layer) layer.style.opacity = "1";
    objects.forEach((im) => (im.style.filter = t.filter));
    const backgroundDone = finishBackground(layer, key);
    model.src = v.model;
    model.alt = t.name + " model";
    detail.src = v.detail;
    detail.alt = t.name + " lens preview";
    popup.querySelector("img").src = `assets/lens/${key}.png`;
    popup.querySelector("img").alt = t.name + " lens";
    popup.querySelector("p").textContent = t.name;
    product.querySelector("h2").textContent = t.name;
    product.querySelector(".korean-name").textContent = t.ko;
    product.querySelector(".description").textContent = t.desc;
    buttons.forEach((b, i) => {
      b.classList.toggle("active", keys[i] === key);
      b.setAttribute("aria-pressed", String(keys[i] === key));
    });
    selected = key;
    return backgroundDone;
  }
  async function blink(key) {
    if (busy) return;
    busy = true;
    buttons.forEach((b) => (b.disabled = true));
    try {
      const loaded = await ready;
      if (loaded === false) return;
      const old = variants[selected];
      eyeFrame.src = old.frames[1];
      eyeFrame.style.opacity = "1";
      for (let i = 1; i < frames.length; i++) {
        eyeFrame.src = old.frames[i];
        await wait(130);
      }
      // Switch while the eyelids are fully closed.
      const themeDone = applyTheme(key);
      await wait(150);
      const next = variants[key];
      for (let i = frames.length - 2; i >= 1; i--) {
        eyeFrame.src = next.frames[i];
        await wait(150);
      }
      eyeFrame.style.opacity = "0";
      // Keep buttons locked until the crossfade is complete, without extending the blink.
      await themeDone;
    } catch (err) {
      console.error("Lens transition failed:", err);
    } finally {
      eyeFrame.style.opacity = "0";
      busy = false;
      buttons.forEach((b) => (b.disabled = false));
    }
  }
  buttons.forEach((button, i) => {
    if (!keys[i]) return;
    button.disabled = false;
    button.setAttribute("aria-pressed", String(i === 0));
    button.addEventListener("click", () => blink(keys[i]));
  });
})();
