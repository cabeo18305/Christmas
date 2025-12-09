import * as THREE from "https://esm.sh/three@0.151.3"
import { OrbitControls } from "https://esm.sh/three@0.151.3/addons/controls/OrbitControls.js"
import { OutlineEffect } from "https://esm.sh/three@0.151.3/addons/effects/OutlineEffect.js"
import { GLTFLoader } from "https://esm.sh/three@0.151.3/examples/jsm/loaders/GLTFLoader.js"

const _VS = `
uniform float pointMultiplier;
attribute float size;
attribute float angle;
attribute vec4 aColor;
varying vec4 vColor;
varying vec2 vAngle;
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = size * pointMultiplier / gl_Position.w;
  vAngle = vec2(cos(angle), sin(angle));
  vColor = aColor;
}`;

const _FS = `
uniform sampler2D diffuseTexture;
varying vec4 vColor;
varying vec2 vAngle;
void main() {
  vec2 coords = (gl_PointCoord - 0.5) * mat2(vAngle.x, vAngle.y, -vAngle.y, vAngle.x) + 0.5;
  gl_FragColor = texture2D(diffuseTexture, coords) * vColor;
}`;

function getLinearSpline(lerp) {
  const points = [];
  const _lerp = lerp;
  function addPoint(t, d) {
    points.push([t, d]);
  }

  function getValueAt(t) {
    let p1 = 0;
    for (let i = 0; i < points.length; i++) {
      if (points[i][0] >= t) {
        break;
      }
      p1 = i;
    }

    const p2 = Math.min(points.length - 1, p1 + 1);
    if (p1 == p2) {
      return points[p1][1];
    }

    return _lerp(
      (t - points[p1][0]) / (
        points[p2][0] - points[p1][0]),
      points[p1][1], points[p2][1]);
  }
  return { addPoint, getValueAt };
}

function getParticleSystem(params) {
  const { camera, emitter, parent, rate, texture } = params;
  const uniforms = {
    diffuseTexture: {
      value: new THREE.TextureLoader().load(texture)
    },
    pointMultiplier: {
      value: window.innerHeight / (2.0 * Math.tan(30.0 * Math.PI / 180.0))
    }
  };
  const _material = new THREE.ShaderMaterial({
    uniforms: uniforms,
    vertexShader: _VS,
    fragmentShader: _FS,
    blending: THREE.AdditiveBlending,
    depthTest: true,
    depthWrite: false,
    transparent: true,
    vertexColors: true
  });

  let _particles = [];

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
  geometry.setAttribute('size', new THREE.Float32BufferAttribute([], 1));
  geometry.setAttribute('aColor', new THREE.Float32BufferAttribute([], 4));
  geometry.setAttribute('angle', new THREE.Float32BufferAttribute([], 1));

  const _points = new THREE.Points(geometry, _material);

  parent.add(_points);

  const alphaSpline = getLinearSpline((t, a, b) => {
    return a + t * (b - a);
  });
  alphaSpline.addPoint(0.0, 0.0);
  alphaSpline.addPoint(0.6, 1.0);
  alphaSpline.addPoint(1.0, 0.0);

  const colorSpline = getLinearSpline((t, a, b) => {
    const c = a.clone();
    return c.lerp(b, t);
  });
  colorSpline.addPoint(0.0, new THREE.Color(0xFFFFFF));
  colorSpline.addPoint(1.0, new THREE.Color(0xff8080));

  const sizeSpline = getLinearSpline((t, a, b) => {
    return a + t * (b - a);
  });
  sizeSpline.addPoint(0.0, 0.0);
  sizeSpline.addPoint(1.0, 1.0);
  const radius = 0.5;
  const maxLife = 1.5;
  const maxSize = 3.0;
  let gdfsghk = 0.0;
  function _AddParticles(timeElapsed) {
    gdfsghk += timeElapsed;
    const n = Math.floor(gdfsghk * rate);
    gdfsghk -= n / rate;
    for (let i = 0; i < n; i += 1) {
      const life = (Math.random() * 0.75 + 0.25) * maxLife;
      _particles.push({
        position: new THREE.Vector3(
          (Math.random() * 1.5 - 1) * radius,
          (Math.random() * .125 - 1) * radius,
          (Math.random() * 1.5 - 1) * radius).add(emitter.position),
        size: (Math.random() * 0.5 + 0.5) * maxSize,
        colour: new THREE.Color(),
        alpha: 1.0,
        life: life,
        maxLife: life,
        rotation: Math.random() * 2.0 * Math.PI,
        rotationRate: Math.random() * 0.01 - 0.005,
        velocity: new THREE.Vector3(0, 1.5, 0),
      });
    }
  }

  function _UpdateGeometry() {
    const positions = [];
    const sizes = [];
    const colours = [];
    const angles = [];

    for (let p of _particles) {
      positions.push(p.position.x, p.position.y, p.position.z);
      colours.push(p.colour.r, p.colour.g, p.colour.b, p.alpha);
      sizes.push(p.currentSize);
      angles.push(p.rotation);
    }

    geometry.setAttribute(
      'position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute(
      'size', new THREE.Float32BufferAttribute(sizes, 1));
    geometry.setAttribute(
      'aColor', new THREE.Float32BufferAttribute(colours, 4));
    geometry.setAttribute(
      'angle', new THREE.Float32BufferAttribute(angles, 1));

    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.size.needsUpdate = true;
    geometry.attributes.aColor.needsUpdate = true;
    geometry.attributes.angle.needsUpdate = true;
  }
  _UpdateGeometry();

  function _UpdateParticles(timeElapsed) {
    for (let p of _particles) {
      p.life -= timeElapsed;
    }

    _particles = _particles.filter(p => {
      return p.life > 0.0;
    });

    for (let p of _particles) {
      const t = 1.0 - p.life / p.maxLife;
      p.rotation += p.rotationRate;
      p.alpha = alphaSpline.getValueAt(t);
      p.currentSize = p.size * sizeSpline.getValueAt(t);
      p.colour.copy(colorSpline.getValueAt(t));

      p.position.add(p.velocity.clone().multiplyScalar(timeElapsed));

      const drag = p.velocity.clone();
      drag.multiplyScalar(timeElapsed * 0.1);
      drag.x = Math.sign(p.velocity.x) * Math.min(Math.abs(drag.x), Math.abs(p.velocity.x));
      drag.y = Math.sign(p.velocity.y) * Math.min(Math.abs(drag.y), Math.abs(p.velocity.y));
      drag.z = Math.sign(p.velocity.z) * Math.min(Math.abs(drag.z), Math.abs(p.velocity.z));
      p.velocity.sub(drag);
    }

    _particles.sort((a, b) => {
      const d1 = camera.position.distanceTo(a.position);
      const d2 = camera.position.distanceTo(b.position);

      if (d1 > d2) {
        return -1;
      }
      if (d1 < d2) {
        return 1;
      }
      return 0;
    });
  }

  function update(timeElapsed) {
    _AddParticles(timeElapsed);
    _UpdateParticles(timeElapsed);
    _UpdateGeometry();
  }
  return { update };
}

export { getParticleSystem };

const canvas = document.querySelector('canvas.webgl')
const scene = new THREE.Scene()
const gltfLoader = new GLTFLoader()
const textureLoader = new THREE.TextureLoader()
const sizes = {
    width: window.innerWidth,
    height: window.innerHeight
}
const camera = new THREE.PerspectiveCamera(10, sizes.width / sizes.height, 0.1, 1000)
const controls = new OrbitControls(camera, canvas)
const minPan = new THREE.Vector3( -5, -2, -5 )
const maxPan = new THREE.Vector3( 5, 2, 5 )
let clock = new THREE.Clock()
let mixer
let giftBoxMesh = null
let pictureFrame = null
let pictureTexture = null
const raycaster = new THREE.Raycaster()
const mouse = new THREE.Vector2()

const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    alpha: true,
    antialias: true,
})

const effect = new OutlineEffect( renderer, {
    defaultThickness: 0.0014,
  defaultColor: new THREE.Color(0x202020).toArray(),
  defaultAlpha: 1,
  defaultVisible: true
} )
renderer.setSize(sizes.width, sizes.height)

const getLights = () => {
    const ambientLight = new THREE.AmbientLight("#ffffff", .9)
    scene.add(ambientLight)
    
    
    const light = new THREE.DirectionalLight( '#ffffff' )
    scene.add( light )
    light.position.set(-2,5,0)
    light.intensity = .35
}

const getControls = () => {
controls.enableDamping = true;
controls.enableZoom = true;
controls.enablePan = false; 

controls.minPolarAngle = Math.PI / 5;
controls.maxPolarAngle = Math.PI / 2;

if (sizes.width < 768) {
  controls.minDistance = 18;
  controls.maxDistance = 35;
} else {
  controls.minDistance = 20;
  controls.maxDistance = 47;
}
}


const getModels = () => {
gltfLoader.load(
'https://rawcdn.githack.com/ricardoolivaalonso/threejs-journey01/e3cfc35a8270972a21435ad885da2bab54ec2d11/model.glb',
(gltf) => {
gltf.scene.traverse(child => {
  child.material = bakedMaterial;
  // Tìm và log tọa độ của chữ "merry christmas"
  if (child.name && (child.name.toLowerCase().includes('merry') || 
                     child.name.toLowerCase().includes('christmas') ||
                     child.name.toLowerCase().includes('text'))) {
    const worldPosition = new THREE.Vector3();
    child.getWorldPosition(worldPosition);
    console.log('Tọa độ của "' + child.name + '":', {
      x: worldPosition.x,
      y: worldPosition.y,
      z: worldPosition.z,
      localPosition: {
        x: child.position.x,
        y: child.position.y,
        z: child.position.z
      }
    });
  }
});
scene.add(gltf.scene);
scene.position.set(0, -.3, 0);
}
);

gltfLoader.load(
'https://rawcdn.githack.com/ricardoolivaalonso/threejs-journey01/e3cfc35a8270972a21435ad885da2bab54ec2d11/model2.glb',
(gltf) => {
gltf.scene.traverse(child => {
  // Tìm và log tọa độ của chữ "merry christmas"
  if (child.name && (child.name.toLowerCase().includes('merry') || 
                     child.name.toLowerCase().includes('christmas') ||
                     child.name.toLowerCase().includes('text'))) {
    const worldPosition = new THREE.Vector3();
    child.getWorldPosition(worldPosition);
    console.log('Tọa độ của "' + child.name + '":', {
      x: worldPosition.x,
      y: worldPosition.y,
      z: worldPosition.z,
      localPosition: {
        x: child.position.x,
        y: child.position.y,
        z: child.position.z
      }
    });
  }
  
  if (child.material) {
    if (child.material.name === 'GiftBox' || child.name.toLowerCase().includes('gift')) {
      child.material = new THREE.MeshPhysicalMaterial({
        color: 0xffff00,  
        roughness: 0.5,
        metalness: 0.3,
        reflectivity: 0.7,
        side: THREE.DoubleSide
      });
      // Lưu reference đến hộp quà để có thể click
      if (child.isMesh) {
        giftBoxMesh = child;
        giftBoxMesh.userData.isGiftBox = true;
      }
    }

    if (child.material.name == 'SnowSimple') child.material = snowMaterial;
    if (child.material.name == 'Window') child.material = windowMaterial;
    if (child.material.name == 'NeonBase') child.material = neonBaseMaterial;
    if (child.material.name == 'Neon.001') child.material = neonMaterial2;
    if (child.material.name == 'Neon') child.material = neonMaterial;
    if (child.material.name == 'Fire') child.material = fireMaterial;
  }
});

const animations = gltf.animations;
mixer = new THREE.AnimationMixer(gltf.scene);
animations.forEach(clip => mixer.clipAction(clip).play());

scene.add(gltf.scene);
scene.position.set(0, -.3, 0);
}
);
};


const getCamera = () => {
const aspect = sizes.width / sizes.height;
const fov = sizes.width < 768 ? 22 : 10;
camera.fov = fov;
camera.aspect = aspect;
camera.updateProjectionMatrix();

if (sizes.width < 768) {
  camera.position.set(15, 8, 25);
} else {
  camera.position.set(35, 8, 36);
}

scene.add(camera);
}

const bakedTexture = textureLoader.load('https://rawcdn.githack.com/ricardoolivaalonso/threejs-journey01/e3cfc35a8270972a21435ad885da2bab54ec2d11/baked.jpg')
bakedTexture.flipY = false

const bakedMaterial = new THREE.MeshStandardMaterial({ 
    map: bakedTexture,
    side: THREE.DoubleSide,
    roughness: .5,
})

const snowMaterial = new THREE.MeshPhysicalMaterial({ 
    color: 0xeeeeee,
    roughness: .6,
    metalness: .1,
    reflectivity: .75,
})

const windowMaterial = new THREE.MeshBasicMaterial({ 
    color: 0xFFDCC2,
    side: THREE.DoubleSide,
})

const neonBaseMaterial = new THREE.MeshStandardMaterial({ 
    emissive: 0xffffff,
    side: THREE.DoubleSide,
})

const neonMaterial = new THREE.ShaderMaterial({
    uniforms: {
        time: { value: 1.0 }, 
        delay: { value: 1.0 }, 
        colorSpeed: { value: 5.0 }, 
        baseColor: { value: new THREE.Color(0xaa00ff) },
        finalColor: { value: new THREE.Color(0xffccff) }
    },
    vertexShader: document.getElementById( 'vertexshaderCandle' ).textContent,
    fragmentShader: document.getElementById( 'fragmentshaderCandle' ).textContent,
})

const neonMaterial2 = new THREE.ShaderMaterial({
    uniforms: {
        time: { value: 1.0 }, 
        delay: { value: 1.0 }, 
        colorSpeed: { value: 5.0 }, 
        baseColor: { value: new THREE.Color(0xe39f9f) },
        finalColor: { value: new THREE.Color(0xffffff) }
    },
    vertexShader: document.getElementById( 'vertexshaderCandle' ).textContent,
    fragmentShader: document.getElementById( 'fragmentshaderCandle' ).textContent,
})

const fireMaterial = new THREE.MeshPhongMaterial({ 
    color: 0xffdab9,
    side: THREE.DoubleSide,
})
fireMaterial.userData.outlineParameters = { thickness: 0 }

const geometry = new THREE.BoxGeometry(1, .01, .5)
const material = new THREE.MeshStandardMaterial({ color: 0xffffff })

const cube = new THREE.Mesh(geometry, material)
cube.position.y = -2.2
cube.position.z = -1.6
cube.position.x = .1
scene.add(cube)

// Tạo khung ảnh Giáng Sinh trên tường
const createPictureFrame = () => {
  const frameGroup = new THREE.Group();
  
  // Kích thước khung - thu nhỏ cho cân đối
  const frameWidth = 0.9;
  const frameHeight = 0.9;
  const frameDepth = 0.1;
  const borderWidth = 0.08; // Thu nhỏ viền
  
  // Màu Giáng Sinh: đỏ và xanh lá
  const redColor = 0xC41E3A; // Đỏ Giáng Sinh
  const greenColor = 0x228B22; // Xanh lá
  const goldColor = 0xFFD700; // Vàng cho trang trí
  
  // Khung trên - màu đỏ với viền vàng
  const topFrame = new THREE.Mesh(
    new THREE.BoxGeometry(frameWidth, borderWidth, frameDepth),
    new THREE.MeshStandardMaterial({ 
      color: redColor, 
      roughness: 0.4,
      metalness: 0.3
    })
  );
  topFrame.position.set(0, frameHeight / 2 - borderWidth / 2, 0);
  frameGroup.add(topFrame);
  
  // Viền vàng trên khung trên - thu nhỏ
  const topGoldTrim = new THREE.Mesh(
    new THREE.BoxGeometry(frameWidth + 0.03, 0.02, frameDepth + 0.01),
    new THREE.MeshStandardMaterial({ 
      color: goldColor,
      roughness: 0.2,
      metalness: 0.8,
      emissive: goldColor,
      emissiveIntensity: 0.2
    })
  );
  topGoldTrim.position.set(0, frameHeight / 2, 0);
  frameGroup.add(topGoldTrim);
  
  // Khung dưới - màu đỏ
  const bottomFrame = new THREE.Mesh(
    new THREE.BoxGeometry(frameWidth, borderWidth, frameDepth),
    new THREE.MeshStandardMaterial({ 
      color: redColor, 
      roughness: 0.4,
      metalness: 0.3
    })
  );
  bottomFrame.position.set(0, -frameHeight / 2 + borderWidth / 2, 0);
  frameGroup.add(bottomFrame);
  
  // Viền vàng dưới khung dưới - thu nhỏ
  const bottomGoldTrim = new THREE.Mesh(
    new THREE.BoxGeometry(frameWidth + 0.03, 0.02, frameDepth + 0.01),
    new THREE.MeshStandardMaterial({ 
      color: goldColor,
      roughness: 0.2,
      metalness: 0.8,
      emissive: goldColor,
      emissiveIntensity: 0.2
    })
  );
  bottomGoldTrim.position.set(0, -frameHeight / 2, 0);
  frameGroup.add(bottomGoldTrim);
  
  // Khung trái - màu xanh lá
  const leftFrame = new THREE.Mesh(
    new THREE.BoxGeometry(borderWidth, frameHeight, frameDepth),
    new THREE.MeshStandardMaterial({ 
      color: greenColor, 
      roughness: 0.4,
      metalness: 0.2
    })
  );
  leftFrame.position.set(-frameWidth / 2 + borderWidth / 2, 0, 0);
  frameGroup.add(leftFrame);
  
  // Khung phải - màu xanh lá
  const rightFrame = new THREE.Mesh(
    new THREE.BoxGeometry(borderWidth, frameHeight, frameDepth),
    new THREE.MeshStandardMaterial({ 
      color: greenColor, 
      roughness: 0.4,
      metalness: 0.2
    })
  );
  rightFrame.position.set(frameWidth / 2 - borderWidth / 2, 0, 0);
  frameGroup.add(rightFrame);
  
  // Trang trí quả châu ở 4 góc - nhỏ hơn
  const ornamentGeometry = new THREE.SphereGeometry(0.05, 16, 16);
  const ornamentMaterial = new THREE.MeshStandardMaterial({
    color: goldColor,
    roughness: 0.2,
    metalness: 0.9,
    emissive: goldColor,
    emissiveIntensity: 0.3
  });
  
  // Quả châu góc trên trái
  const ornamentTL = new THREE.Mesh(ornamentGeometry, ornamentMaterial);
  ornamentTL.position.set(-frameWidth / 2, frameHeight / 2, frameDepth / 2 + 0.03);
  frameGroup.add(ornamentTL);
  
  // Quả châu góc trên phải
  const ornamentTR = new THREE.Mesh(ornamentGeometry, ornamentMaterial);
  ornamentTR.position.set(frameWidth / 2, frameHeight / 2, frameDepth / 2 + 0.03);
  frameGroup.add(ornamentTR);
  
  // Quả châu góc dưới trái
  const ornamentBL = new THREE.Mesh(ornamentGeometry, ornamentMaterial);
  ornamentBL.position.set(-frameWidth / 2, -frameHeight / 2, frameDepth / 2 + 0.03);
  frameGroup.add(ornamentBL);
  
  // Quả châu góc dưới phải
  const ornamentBR = new THREE.Mesh(ornamentGeometry, ornamentMaterial);
  ornamentBR.position.set(frameWidth / 2, -frameHeight / 2, frameDepth / 2 + 0.03);
  frameGroup.add(ornamentBR);
  
  // Trang trí lá thường xuân ở góc trên (đơn giản hóa) - thu nhỏ
  const hollyGeometry = new THREE.ConeGeometry(0.08, 0.15, 6);
  const hollyMaterial = new THREE.MeshStandardMaterial({
    color: greenColor,
    side: THREE.DoubleSide
  });
  
  // Thêm một vài lá thường xuân ở góc trên - thu nhỏ
  for (let i = 0; i < 3; i++) {
    const holly = new THREE.Mesh(hollyGeometry, hollyMaterial);
    holly.scale.set(0.5, 0.5, 0.5);
    holly.position.set(
      (i - 1) * 0.08,
      frameHeight / 2 + 0.06,
      frameDepth / 2 + 0.02
    );
    holly.rotation.z = (i - 1) * 0.3;
    holly.rotation.x = Math.PI / 2;
    frameGroup.add(holly);
  }
  
  // Thêm quả châu nhỏ ở giữa trên - thu nhỏ
  const centerOrnament = new THREE.Mesh(
    new THREE.SphereGeometry(0.03, 16, 16),
    ornamentMaterial
  );
  centerOrnament.position.set(0, frameHeight / 2 + 0.09, frameDepth / 2 + 0.03);
  frameGroup.add(centerOrnament);
  
  // Tạo mặt phẳng cho ảnh
  const pictureGeometry = new THREE.PlaneGeometry(frameWidth - borderWidth * 2, frameHeight - borderWidth * 2);
  
  // Texture mặc định (màu trắng nhạt) - sẽ được thay thế bằng ảnh IMG_7224.PNG
  const defaultCanvas = document.createElement('canvas');
  defaultCanvas.width = 256;
  defaultCanvas.height = 256;
  const ctx = defaultCanvas.getContext('2d');
  ctx.fillStyle = '#f5f5f0';
  ctx.fillRect(0, 0, 256, 256);
  const defaultTexture = new THREE.CanvasTexture(defaultCanvas);
  pictureTexture = defaultTexture;
  
  const pictureMaterial = new THREE.MeshStandardMaterial({
    map: pictureTexture,
    side: THREE.DoubleSide
  });
  
  pictureFrame = new THREE.Mesh(pictureGeometry, pictureMaterial);
  pictureFrame.position.set(0, 0, frameDepth / 2 + 0.01);
  frameGroup.add(pictureFrame);
  
  // Đặt vị trí khung trên tường - cùng tọa độ với chữ "merry christmas"
  // Tọa độ từ console: x: ~1.18-1.19, y: ~0.89-1.14, z: -1.9785
  // Sử dụng tọa độ trung tâm của chữ
  // Để di chuyển sang trái: giảm giá trị x
  // Để di chuyển sang phải: tăng giá trị x
  // Để di chuyển lên: tăng giá trị y
  // Để di chuyển xuống: giảm giá trị y
  frameGroup.position.set(0, 1.02, -1.63);
  // Xoay khung 180 độ để quay đúng mặt về phía tường
  frameGroup.rotation.y = Math.PI;
  
  scene.add(frameGroup);
  
  return frameGroup;
}

// Hàm load ảnh cố định vào khung
const loadImageToFrame = (imagePath) => {
  const img = new Image();
  img.crossOrigin = 'anonymous'; // Cho phép load ảnh từ local
  img.onload = () => {
    // Tạo canvas để resize ảnh với chất lượng cao
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    // Tăng độ phân giải texture để ảnh sắc nét hơn
    const targetSize = 1024; // Tăng từ 512 lên 1024
    
    // Kích thước khung ảnh (không tính border) - vuông
    // Cập nhật theo kích thước khung mới: 0.9 - 0.08 * 2 = 0.74
    const frameSize = 0.9 - 0.08 * 2; // 0.74
    
    canvas.width = targetSize;
    canvas.height = targetSize;
    
    // Sử dụng contain mode - ảnh sẽ fit toàn bộ vào khung, không bị crop
    // Có thể có khoảng trống nhưng sẽ không mất phần nào của ảnh
    const imgAspect = img.width / img.height;
    const frameAspect = 1; // Khung vuông
    
    let drawWidth, drawHeight, offsetX = 0, offsetY = 0;
    
    if (imgAspect > frameAspect) {
      // Ảnh rộng hơn khung - fit theo chiều cao
      drawHeight = targetSize;
      drawWidth = drawHeight * imgAspect;
      offsetX = (targetSize - drawWidth) / 2;
    } else {
      // Ảnh cao hơn khung - fit theo chiều rộng
      drawWidth = targetSize;
      drawHeight = drawWidth / imgAspect;
      offsetY = (targetSize - drawHeight) / 2;
    }
    
    // Vẽ nền trắng nhạt trước
    ctx.fillStyle = '#f5f5f0';
    ctx.fillRect(0, 0, targetSize, targetSize);
    
    // Lưu trạng thái canvas
    ctx.save();
    
    // Xoay ảnh 180 độ để sửa lỗi bị lộn ngược
    // Di chuyển đến trung tâm của vùng vẽ ảnh
    ctx.translate(offsetX + drawWidth / 2, offsetY + drawHeight / 2);
    // Xoay 180 độ
    ctx.rotate(Math.PI);
    // Di chuyển lại để vẽ từ góc trên trái
    ctx.translate(-drawWidth / 2, -drawHeight / 2);
    
    // Vẽ ảnh với chất lượng cao (smooth scaling)
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      img,
      0,
      0,
      drawWidth,
      drawHeight
    );
    
    // Khôi phục trạng thái canvas
    ctx.restore();
    
    // Tạo texture từ canvas với filtering tốt hơn
    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    texture.flipY = false;
    // Cải thiện chất lượng texture
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    
    if (pictureFrame) {
      pictureFrame.material.map = texture;
      pictureFrame.material.needsUpdate = true;
      pictureTexture = texture;
    }
  };
  img.onerror = () => {
    console.warn('Không thể load ảnh IMG_7224.PNG. Đảm bảo file nằm trong thư mục gốc của project.');
  };
  // Load ảnh từ thư mục gốc
  img.src = imagePath;
};

// Tạo khung ảnh để bàn trên ghế
const createTabletopFrame = () => {
  const frameGroup = new THREE.Group();
  
  // Kích thước khung để bàn - nhỏ hơn khung trên tường
  const frameWidth = 0.5;
  const frameHeight = 0.6;
  const frameDepth = 0.08;
  const borderWidth = 0.06;
  
  // Màu Giáng Sinh: đỏ và xanh lá
  const redColor = 0xC41E3A;
  const greenColor = 0x228B22;
  const goldColor = 0xFFD700;
  
  // Khung trên - màu đỏ
  const topFrame = new THREE.Mesh(
    new THREE.BoxGeometry(frameWidth, borderWidth, frameDepth),
    new THREE.MeshStandardMaterial({ 
      color: redColor, 
      roughness: 0.4,
      metalness: 0.3
    })
  );
  topFrame.position.set(0, frameHeight / 2 - borderWidth / 2, 0);
  frameGroup.add(topFrame);
  
  // Khung dưới - màu đỏ
  const bottomFrame = new THREE.Mesh(
    new THREE.BoxGeometry(frameWidth, borderWidth, frameDepth),
    new THREE.MeshStandardMaterial({ 
      color: redColor, 
      roughness: 0.4,
      metalness: 0.3
    })
  );
  bottomFrame.position.set(0, -frameHeight / 2 + borderWidth / 2, 0);
  frameGroup.add(bottomFrame);
  
  // Khung trái - màu xanh lá
  const leftFrame = new THREE.Mesh(
    new THREE.BoxGeometry(borderWidth, frameHeight, frameDepth),
    new THREE.MeshStandardMaterial({ 
      color: greenColor, 
      roughness: 0.4,
      metalness: 0.2
    })
  );
  leftFrame.position.set(-frameWidth / 2 + borderWidth / 2, 0, 0);
  frameGroup.add(leftFrame);
  
  // Khung phải - màu xanh lá
  const rightFrame = new THREE.Mesh(
    new THREE.BoxGeometry(borderWidth, frameHeight, frameDepth),
    new THREE.MeshStandardMaterial({ 
      color: greenColor, 
      roughness: 0.4,
      metalness: 0.2
    })
  );
  rightFrame.position.set(frameWidth / 2 - borderWidth / 2, 0, 0);
  frameGroup.add(rightFrame);
  
  // Trang trí quả châu ở 4 góc - nhỏ hơn
  const ornamentMaterial = new THREE.MeshStandardMaterial({
    color: goldColor,
    roughness: 0.2,
    metalness: 0.9,
    emissive: goldColor,
    emissiveIntensity: 0.3
  });
  const ornamentGeometry = new THREE.SphereGeometry(0.025, 16, 16);
  
  const ornamentTL = new THREE.Mesh(ornamentGeometry, ornamentMaterial);
  ornamentTL.position.set(-frameWidth / 2, frameHeight / 2, frameDepth / 2 + 0.02);
  frameGroup.add(ornamentTL);
  
  const ornamentTR = new THREE.Mesh(ornamentGeometry, ornamentMaterial);
  ornamentTR.position.set(frameWidth / 2, frameHeight / 2, frameDepth / 2 + 0.02);
  frameGroup.add(ornamentTR);
  
  const ornamentBL = new THREE.Mesh(ornamentGeometry, ornamentMaterial);
  ornamentBL.position.set(-frameWidth / 2, -frameHeight / 2, frameDepth / 2 + 0.02);
  frameGroup.add(ornamentBL);
  
  const ornamentBR = new THREE.Mesh(ornamentGeometry, ornamentMaterial);
  ornamentBR.position.set(frameWidth / 2, -frameHeight / 2, frameDepth / 2 + 0.02);
  frameGroup.add(ornamentBR);
  
  // Tạo mặt phẳng cho ảnh
  const pictureGeometry = new THREE.PlaneGeometry(frameWidth - borderWidth * 2, frameHeight - borderWidth * 2);
  
  // Texture mặc định
  const defaultCanvas = document.createElement('canvas');
  defaultCanvas.width = 256;
  defaultCanvas.height = 256;
  const ctx = defaultCanvas.getContext('2d');
  ctx.fillStyle = '#f5f5f0';
  ctx.fillRect(0, 0, 256, 256);
  const defaultTexture = new THREE.CanvasTexture(defaultCanvas);
  
  const pictureMaterial = new THREE.MeshStandardMaterial({
    map: defaultTexture,
    side: THREE.DoubleSide
  });
  
  const tabletopPictureFrame = new THREE.Mesh(pictureGeometry, pictureMaterial);
  tabletopPictureFrame.position.set(0, 0, frameDepth / 2 + 0.01);
  frameGroup.add(tabletopPictureFrame);
  
  // Đặt vị trí trên ghế (trước ống khói)
  // Vị trí ước lượng: ghế thường ở bên trái, cao khoảng -1.5 đến -1.8
  frameGroup.position.set(0.38, -0.1, -1.65);
  // Nghiêng khung một chút để trông tự nhiên hơn
  frameGroup.rotation.x = -0.2; // Nghiêng về phía sau một chút
  frameGroup.rotation.y = 1; 
  frameGroup.rotation.z =0.12;// Xoay một chút về phía camera
  
  scene.add(frameGroup);
  
  return { frameGroup, pictureFrame: tabletopPictureFrame };
};

// Tạo khung ảnh
createPictureFrame();

// Tạo khung ảnh để bàn
const tabletopFrame = createTabletopFrame();

// Load ảnh IMG_7224.PNG cố định vào khung sau khi khung được tạo
// Đường dẫn tương đối từ index.html (trong Gift_3DBox-main/) đến file ở thư mục gốc
loadImageToFrame('../IMG_9346.jpg');

// Load ảnh vào khung để bàn (có thể dùng ảnh khác hoặc cùng ảnh)
const loadImageToTabletopFrame = (imagePath) => {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    const targetSize = 512;
    const frameWidth = 0.5 - 0.06 * 2; // 0.38
    const frameHeight = 0.6 - 0.06 * 2; // 0.48
    const frameAspect = frameWidth / frameHeight;
    
    canvas.width = targetSize;
    canvas.height = targetSize * (frameHeight / frameWidth);
    
    const imgAspect = img.width / img.height;
    let drawWidth, drawHeight, offsetX = 0, offsetY = 0;
    
    if (imgAspect > frameAspect) {
      drawHeight = canvas.height;
      drawWidth = drawHeight * imgAspect;
      offsetX = (canvas.width - drawWidth) / 2;
    } else {
      drawWidth = canvas.width;
      drawHeight = drawWidth / imgAspect;
      offsetY = (canvas.height - drawHeight) / 2;
    }
    
    ctx.fillStyle = '#f5f5f0';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    ctx.save();
    ctx.translate(offsetX + drawWidth / 2, offsetY + drawHeight / 2);
    ctx.rotate(Math.PI);
    ctx.translate(-drawWidth / 2, -drawHeight / 2);
    
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, drawWidth, drawHeight);
    ctx.restore();
    
    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    texture.flipY = false;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    
    if (tabletopFrame && tabletopFrame.pictureFrame) {
      tabletopFrame.pictureFrame.material.map = texture;
      tabletopFrame.pictureFrame.material.needsUpdate = true;
    }
  };
  img.onerror = () => {
    console.warn('Không thể load ảnh cho khung để bàn.');
  };
  img.src = imagePath;
};

// Load ảnh vào khung để bàn (cùng ảnh hoặc có thể thay đổi)
loadImageToTabletopFrame('../IMG_7224.PNG');

// Xử lý click vào hộp quà
const handleClick = (event) => {
  // Tính toán vị trí chuột trong không gian normalized
  mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
  
  // Cập nhật raycaster
  raycaster.setFromCamera(mouse, camera);
  
  // Kiểm tra tất cả các mesh trong scene
  const intersects = raycaster.intersectObjects(scene.children, true);
  
  for (let i = 0; i < intersects.length; i++) {
    const object = intersects[i].object;
    
    // Kiểm tra nếu click vào hộp quà
    if (object.userData.isGiftBox || 
        (object.material && object.material.color && object.material.color.getHex() === 0xffff00) ||
        object.name.toLowerCase().includes('gift')) {
      showLetter();
      break;
    }
  }
};

// Hàm hiển thị thư
const showLetter = () => {
  const letterModal = document.getElementById('letterModal');
  if (letterModal) {
    letterModal.style.display = 'flex';
  }
};

// Đóng modal thư - đặt vào window để có thể gọi từ HTML
window.closeLetter = () => {
  const letterModal = document.getElementById('letterModal');
  if (letterModal) {
    letterModal.style.display = 'none';
  }
};

// Thêm event listener cho click
canvas.addEventListener('click', handleClick);
canvas.addEventListener('touchend', (event) => {
  event.preventDefault();
  const touch = event.changedTouches[0];
  if (touch) {
    const clickEvent = {
      clientX: touch.clientX,
      clientY: touch.clientY
    };
    handleClick(clickEvent);
  }
});

const fireEffect = getParticleSystem({
    camera,
    emitter: cube,
    parent: scene,
    rate: 200,
    texture: 'https://rawcdn.githack.com/ricardoolivaalonso/threejs-journey01/e3cfc35a8270972a21435ad885da2bab54ec2d11/fire.png'
})

const tick = () => {
    window.requestAnimationFrame(tick)
    let delta = clock.getDelta()
    if ( mixer ) mixer.update( delta )

    neonMaterial.uniforms.time.value += 0.075
    neonMaterial2.uniforms.time.value += 0.09
    fireEffect.update(0.016)
    controls.update()
    controls.target.clamp( minPan, maxPan )

    renderer.render(scene, camera)
  effect.render(scene, camera)
}

window.addEventListener('resize', () => {
sizes.width = window.innerWidth;
sizes.height = window.innerHeight;

camera.aspect = sizes.width / sizes.height;
camera.updateProjectionMatrix();

renderer.setSize(sizes.width, sizes.height);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

getControls();
getCamera();
});

getModels()
getLights()
getControls()
getCamera()
tick()