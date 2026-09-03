import * as THREE from './assets/vendor/three.module.min.js';

const canvas = document.querySelector('.receipt-page-curl');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (canvas && !reducedMotion) {
  // Motion model adapted from wass08/r3f-animated-book-slider-final:
  // a segmented skinned page, distributed bone rotations, an additional
  // corner fold, and time-based damped interpolation.
  const PAGE_SEGMENTS = 30;
  const SEGMENT_WIDTH = 1 / PAGE_SEGMENTS;
  // Thermal receipt stock is light but dimensionally narrow: it responds
  // quickly, bends in a compact zone near the tear, and leaves the lifted
  // portion comparatively flat instead of carrying a broad magazine wave.
  const EASING_TIME = .07;
  const FOLD_EASING_TIME = .055;
  const BEND_ZONE_BONES = 4;
  const INSIDE_CURVE_STRENGTH = .48;
  const OUTSIDE_CURVE_STRENGTH = .002;
  const TURNING_CURVE_STRENGTH = .003;

  const geometry = new THREE.BoxGeometry(1,1,.0012,PAGE_SEGMENTS,2);
  geometry.translate(.5,0,0);

  const vertex = new THREE.Vector3();
  const position = geometry.attributes.position;
  const skinIndexes = [];
  const skinWeights = [];

  for (let index = 0; index < position.count; index++) {
    vertex.fromBufferAttribute(position,index);
    const x = THREE.MathUtils.clamp(vertex.x,0,1);
    const skinIndex = Math.min(PAGE_SEGMENTS - 1,Math.max(0,Math.floor(x / SEGMENT_WIDTH)));
    const skinWeight = THREE.MathUtils.clamp(
      (x - skinIndex * SEGMENT_WIDTH) / SEGMENT_WIDTH,
      0,
      1
    );
    skinIndexes.push(skinIndex,skinIndex + 1,0,0);
    skinWeights.push(1 - skinWeight,skinWeight,0,0);
  }

  geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(skinIndexes,4));
  geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(skinWeights,4));

  const toothMaskCanvas = document.createElement('canvas');
  toothMaskCanvas.width = toothMaskCanvas.height = 256;
  const toothMaskContext = toothMaskCanvas.getContext('2d');
  toothMaskContext.fillStyle = '#fff';
  toothMaskContext.fillRect(0,0,256,256);
  toothMaskContext.globalCompositeOperation = 'destination-out';
  for (let x = 0; x < 256; x += 20) {
    toothMaskContext.beginPath();
    toothMaskContext.moveTo(x,256);
    toothMaskContext.lineTo(x + 10,245);
    toothMaskContext.lineTo(x + 20,256);
    toothMaskContext.closePath();
    toothMaskContext.fill();
  }
  const toothMask = new THREE.CanvasTexture(toothMaskCanvas);
  toothMask.minFilter = THREE.LinearFilter;
  toothMask.magFilter = THREE.LinearFilter;

  // Thermal receipt stock is not a flat swatch of white: it is matted cellulose
  // with a directional fibre lay from the roll and a fine tooth that only shows
  // under raking light. The grain is carried in the albedo rather than pushed
  // through the lights, because the stock has to stay white: any lighting rig
  // strong enough to hold pure white clips, and a clipped surface cannot show
  // texture at all. Painting it into the base colour keeps the paper white and
  // opaque while still reading as stock.
  const makePaperGrain = (base,fibreInk,fibreLift,speckle) => {
    const size = 512;
    const grainCanvas = document.createElement('canvas');
    grainCanvas.width = grainCanvas.height = size;
    const context = grainCanvas.getContext('2d');
    context.fillStyle = base;
    context.fillRect(0,0,size,size);

    let seed = 20240902;
    const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

    for (let index = 0; index < 2600; index++) {
      const fibreX = random() * size;
      const fibreY = random() * size;
      // Most fibres lie along the direction the roll travelled; the strays keep
      // the surface from reading as brushed metal.
      const angle = (random() < .78 ? Math.PI / 2 : Math.PI * random()) + (random() - .5) * .55;
      const length = 6 + random() * 26;
      context.strokeStyle = random() < .5 ? fibreLift : fibreInk;
      context.lineWidth = .6 + random() * .9;
      context.beginPath();
      context.moveTo(fibreX,fibreY);
      context.lineTo(fibreX + Math.cos(angle) * length,fibreY + Math.sin(angle) * length);
      context.stroke();
    }

    const image = context.getImageData(0,0,size,size);
    const data = image.data;
    for (let index = 0; index < data.length; index += 4) {
      const tooth = (random() - .5) * speckle;
      data[index] += tooth;
      data[index + 1] += tooth;
      data[index + 2] += tooth;
    }
    context.putImageData(image,0,0);
    return grainCanvas;
  };

  const tileGrain = (canvasSource,repeatX,repeatY) => {
    const texture = new THREE.CanvasTexture(canvasSource);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX,repeatY);
    return texture;
  };

  // Albedo grain sits in a deliberately narrow band just under white, so the
  // paper still reads as #fff at a glance and only shows its tooth up close.
  const paperAlbedo = tileGrain(makePaperGrain('#fdfdfd','rgba(120,118,110,.15)','rgba(255,255,255,.55)',5.5),3,7);
  const paperAlbedoBack = tileGrain(makePaperGrain('#fafaf9','rgba(120,118,110,.19)','rgba(255,255,255,.45)',7),3.4,7.6);
  // A separate mid-grey copy drives the relief; reusing the albedo would tie
  // fibre brightness to fibre height, which is not how paper works.
  const paperHeight = tileGrain(makePaperGrain('#808080','rgba(0,0,0,.085)','rgba(255,255,255,.10)',14),3,7);
  const paperHeightBack = tileGrain(makePaperGrain('#808080','rgba(0,0,0,.10)','rgba(255,255,255,.10)',16),3.4,7.6);

  // Tone mapping stays off for the stock itself. ACES would roll the flat run
  // of paper down to an off-white that no longer matches the CSS receipt it
  // hinges against; leaving it linear pins the unbent paper at white and lets
  // only the turned-away parts fall into shade.
  const paperFace = new THREE.MeshPhysicalMaterial({
    color:0xffffff,
    map:paperAlbedo,
    roughness:.94,
    metalness:0,
    sheen:.3,
    sheenRoughness:.95,
    sheenColor:new THREE.Color(0xffffff),
    bumpMap:paperHeight,
    bumpScale:.45,
    toneMapped:false,
    side:THREE.DoubleSide,
    alphaMap:toothMask,
    alphaTest:.34,
    transparent:false,
    opacity:1,
    depthWrite:true
  });
  // The reverse of a receipt is the uncoated side: a shade deeper, coarser
  // in its fibre, and it never picks up the thermal face's faint sheen.
  const paperBack = new THREE.MeshPhysicalMaterial({
    color:0xffffff,
    map:paperAlbedoBack,
    roughness:.97,
    metalness:0,
    sheen:.14,
    sheenRoughness:1,
    sheenColor:new THREE.Color(0xffffff),
    bumpMap:paperHeightBack,
    bumpScale:.55,
    toneMapped:false,
    side:THREE.DoubleSide,
    alphaMap:toothMask,
    alphaTest:.34,
    transparent:false,
    opacity:1,
    depthWrite:true
  });
  const paperEdge = new THREE.MeshStandardMaterial({
    color:0xf2f2f0,
    roughness:.94,
    metalness:0,
    toneMapped:false
  });
  const materials = [paperEdge,paperEdge,paperEdge,paperEdge,paperFace,paperBack];

  const bones = [];
  for (let index = 0; index <= PAGE_SEGMENTS; index++) {
    const bone = new THREE.Bone();
    bone.position.x = index === 0 ? 0 : SEGMENT_WIDTH;
    if (index > 0) bones[index - 1].add(bone);
    bones.push(bone);
  }
  const skeleton = new THREE.Skeleton(bones);
  const paperMesh = new THREE.SkinnedMesh(geometry,materials);
  paperMesh.castShadow = true;
  paperMesh.receiveShadow = true;
  paperMesh.frustumCulled = false;
  paperMesh.renderOrder = 2;
  paperMesh.add(bones[0]);
  paperMesh.bind(skeleton);

  const creaseGeometry = new THREE.BufferGeometry();
  creaseGeometry.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,0,0],3));
  const crease = new THREE.Line(
    creaseGeometry,
    new THREE.LineBasicMaterial({
      color:0x777770,
      transparent:true,
      opacity:.14,
      depthTest:false
    })
  );
  crease.renderOrder = 3;

  const scene = new THREE.Scene();
  scene.add(paperMesh,crease);
  scene.add(new THREE.HemisphereLight(0xffffff,0xd7d6d0,3.9));

  const keyLight = new THREE.DirectionalLight(0xffffff,3.15);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024,1024);
  keyLight.shadow.bias = -.00008;
  scene.add(keyLight,keyLight.target);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1,1),
    new THREE.ShadowMaterial({ color:0x171717,transparent:true,opacity:.055 })
  );
  shadowPlane.receiveShadow = true;
  shadowPlane.position.z = -3;
  shadowPlane.renderOrder = 0;
  scene.add(shadowPlane);

  const camera = new THREE.OrthographicCamera(0,1,0,1,-2000,2000);
  camera.position.z = 800;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha:true,
    antialias:true,
    premultipliedAlpha:true,
    powerPreference:'high-performance'
  });
  renderer.setClearColor(0x000000,0);
  renderer.setPixelRatio(Math.min(2,devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // Grain is sampled at glancing angles across the whole curl; without this the
  // fibres alias into moire along the bend.
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
  for (const texture of [paperAlbedo,paperAlbedoBack,paperHeight,paperHeightBack]) texture.anisotropy = maxAnisotropy;

  let viewportWidth = 0;
  let viewportHeight = 0;
  let currentSide = 'right';
  let foldState = null;
  let frame = 0;
  let lastTime = performance.now();

  const configureViewport = () => {
    const width = Math.max(1,canvas.clientWidth);
    const height = Math.max(1,canvas.clientHeight);
    if (width === viewportWidth && height === viewportHeight) return;
    viewportWidth = width;
    viewportHeight = height;
    renderer.setSize(width,height,false);
    camera.left = 0;
    camera.right = width;
    camera.top = 0;
    camera.bottom = height;
    camera.updateProjectionMatrix();

    shadowPlane.scale.set(width,height,1);
    shadowPlane.position.set(width / 2,height / 2,-3);
    keyLight.position.set(width * .3,-height * .28,Math.max(width,height) * .76);
    keyLight.target.position.set(width / 2,height * .56,0);
    keyLight.shadow.camera.left = -width;
    keyLight.shadow.camera.right = width;
    keyLight.shadow.camera.top = height;
    keyLight.shadow.camera.bottom = -height;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = Math.max(width,height) * 3;
    keyLight.shadow.camera.updateProjectionMatrix();
  };

  const dampAngle = (current,target,smoothTime,delta) => {
    const wrapped = Math.atan2(Math.sin(target - current),Math.cos(target - current));
    return current + wrapped * (1 - Math.exp(-delta / smoothTime));
  };

  const resetBones = () => {
    bones.forEach(bone => bone.rotation.set(0,0,0));
  };

  const applyPageTransform = state => {
    const { width,height,foldX,foldWidth,side } = state;
    configureViewport();
    // The WebGL surface deliberately extends past the receipt. Translate the
    // receipt-local coordinates into that larger surface so bent paper is not
    // sliced at its original left, right, or bottom bounds.
    const receiptX = -canvas.offsetLeft;
    const receiptY = -canvas.offsetTop;
    const direction = side === 'right' ? 1 : -1;
    paperMesh.position.set(receiptX + foldX,receiptY + height / 2,0);
    // x and z share a scale so the y-axis page rotations stay circular.
    paperMesh.scale.set(direction * foldWidth,height,foldWidth);

    const creasePositions = creaseGeometry.attributes.position.array;
    creasePositions[0] = receiptX + foldX;
    creasePositions[1] = receiptY;
    creasePositions[2] = 1;
    creasePositions[3] = receiptX + foldX;
    creasePositions[4] = receiptY + height;
    creasePositions[5] = 1;
    creaseGeometry.attributes.position.needsUpdate = true;
  };

  const animate = time => {
    frame = 0;
    if (!foldState) return;
    const delta = Math.min(.05,Math.max(.001,(time - lastTime) / 1000));
    lastTime = time;
    applyPageTransform(foldState);

    const direction = foldState.side === 'right' ? 1 : -1;
    const progress = THREE.MathUtils.clamp(foldState.progress,0,1);
    const targetRotation = -direction * Math.PI * progress;
    const turningTime = Math.sin(progress * Math.PI);
    let stillMoving = false;

    for (let index = 0; index < bones.length; index++) {
      const insideCurve = index < BEND_ZONE_BONES ? Math.sin(index * .2 + .25) : 0;
      const outsideCurve = index >= BEND_ZONE_BONES ? Math.cos(index * .3 + .09) : 0;
      const turningCurve = Math.sin(index * Math.PI / bones.length) * turningTime;
      const rotationTarget =
        INSIDE_CURVE_STRENGTH * insideCurve * targetRotation -
        OUTSIDE_CURVE_STRENGTH * outsideCurve * targetRotation +
        TURNING_CURVE_STRENGTH * turningCurve * targetRotation;

      const foldIntensity = index > BEND_ZONE_BONES
        ? Math.sin(index * Math.PI / bones.length - .5) * turningTime
        : 0;
      const foldTarget = THREE.MathUtils.degToRad(Math.sign(targetRotation || -direction) * .35) * foldIntensity;

      const nextY = dampAngle(bones[index].rotation.y,rotationTarget,EASING_TIME,delta);
      const nextX = dampAngle(bones[index].rotation.x,foldTarget,FOLD_EASING_TIME,delta);
      if (Math.abs(nextY - rotationTarget) > .0002 || Math.abs(nextX - foldTarget) > .0002) {
        stillMoving = true;
      }
      bones[index].rotation.y = nextY;
      bones[index].rotation.x = nextX;
    }

    paperMesh.visible = crease.visible = shadowPlane.visible = true;
    renderer.render(scene,camera);
    if (stillMoving || foldState.dragging) frame = requestAnimationFrame(animate);
  };

  const requestRender = () => {
    if (!frame) {
      lastTime = performance.now();
      frame = requestAnimationFrame(animate);
    }
  };

  addEventListener('silver:receipt-fold',event => {
    const state = event.detail;
    if (!state?.visible) {
      foldState = null;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      paperMesh.visible = crease.visible = shadowPlane.visible = false;
      renderer.clear();
      return;
    }
    if (state.side !== currentSide) {
      currentSide = state.side;
      resetBones();
    }
    foldState = state;
    applyPageTransform(state);
    requestRender();
  });
}
