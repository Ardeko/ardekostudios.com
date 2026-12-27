// WebGL2 yardımcıları: program, dilimli doku yükleme, dokuya çizim.

const bekle = () => new Promise((r) => setTimeout(r, 0));

/** Derleme sürerken ana iş parçacığını bekletmeyen program. `hazir()` bitince bağlanmış nesneyi verir. */
export function program(gl, tepe, parca) {
  const paralel = gl.getExtension('KHR_parallel_shader_compile');
  const p = gl.createProgram();
  const golgeler = [[gl.VERTEX_SHADER, tepe], [gl.FRAGMENT_SHADER, parca]].map(([tur, kaynak]) => {
    const g = gl.createShader(tur);
    gl.shaderSource(g, kaynak);
    gl.compileShader(g);
    gl.attachShader(p, g);
    return g;
  });
  gl.linkProgram(p);
  let u = null;
  return {
    async hazir() {
      if (u) return;
      while (paralel && !gl.isContextLost() && !gl.getProgramParameter(p, paralel.COMPLETION_STATUS_KHR)) {
        await new Promise((r) => setTimeout(r, 12));
      }
      if (gl.isContextLost()) throw new Error('WebGL bağlamı kayboldu');
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        const gunluk = golgeler.map((g) => gl.getShaderInfoLog(g)).join('\n') + gl.getProgramInfoLog(p);
        throw new Error(`Gölgelendirici derlenemedi: ${gunluk}`);
      }
      golgeler.forEach((g) => gl.deleteShader(g));
      u = {};
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) {
        const { name } = gl.getActiveUniform(p, i);
        u[name] = gl.getUniformLocation(p, name);
      }
    },
    kullan() { gl.useProgram(p); return u; },
    sil() { gl.deleteProgram(p); },
  };
}

export function doku(gl, en, boy, { srgb = false, kademe = false, tekrar = gl.CLAMP_TO_EDGE } = {}) {
  const t = gl.createTexture();
  const n = kademe ? Math.floor(Math.log2(Math.max(en, boy))) + 1 : 1;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, n, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, en, boy);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, kademe ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, tekrar);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, tekrar);
  return {
    t, en, boy,
    kademele() { if (kademe) { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); } },
    sil() { gl.deleteTexture(t); },
  };
}

/** Sıkıştırılmış görseli ana iş parçacığı dışında açar. */
export async function ac(blob, enBuyukBoy) {
  const secenek = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
  let resim = await createImageBitmap(blob, secenek);
  if (enBuyukBoy && resim.height > enBuyukBoy) {
    const o = enBuyukBoy / resim.height;
    const kucuk = await createImageBitmap(blob, {
      ...secenek, resizeWidth: Math.round(resim.width * o), resizeHeight: enBuyukBoy, resizeQuality: 'high',
    });
    resim.close();
    resim = kucuk;
  }
  return resim;
}

const DILIM = 460000; // piksel

/** Görseli yatay dilimler halinde yükler; her dilimden sonra sırayı sayfaya bırakır. */
export async function yukle(gl, resim, secenek, surer) {
  const d = doku(gl, resim.width, resim.height, secenek);
  const satir = Math.ceil(DILIM / resim.width);
  for (let y = 0; y < resim.height; y += satir) {
    gl.bindTexture(gl.TEXTURE_2D, d.t);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, resim.width, Math.min(satir, resim.height - y), gl.RGBA, gl.UNSIGNED_BYTE, resim);
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    await bekle();
    if (!surer()) { d.sil(); return null; }
  }
  resim.close?.();
  d.kademele();
  return d;
}

/** Tam ekran üçgeni bir dokuya çizer. */
export function dokuyaCiz(gl, tampon, hedef, prog, dokular, ayarla) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, tampon);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, hedef.t, 0);
  gl.viewport(0, 0, hedef.en, hedef.boy);
  const u = prog.kullan();
  bagla(gl, u, dokular);
  if (u.uBoy) gl.uniform2f(u.uBoy, hedef.en, hedef.boy);
  ayarla?.(u);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}

export function bagla(gl, u, dokular) {
  let i = 0;
  for (const ad in dokular) {
    if (!u[ad]) continue;
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, dokular[ad].t);
    gl.uniform1i(u[ad], i++);
  }
  gl.activeTexture(gl.TEXTURE0);
}
