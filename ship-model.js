// Turns the ship page stills into 3D models you can drag. The still stays until the model has
// drawn its first frame, and stays for good without WebGL or with reduced motion.
// three.js loads only once a still is on screen AND the visitor has interacted with the page.
const stages = [...document.querySelectorAll('.stage')]
const hasWebGL = () => {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}

if (!matchMedia('(prefers-reduced-motion: reduce)').matches && hasWebGL()) {
  const seen = new Set()
  let interacted = false
  const start = (stage) => {
    if (stage.dataset.started) return
    stage.dataset.started = 'true'
    boot(stage).catch((err) => {
      console.warn('[ship-model] 3D unavailable, keeping the still', err)
      stage.classList.remove('is-live')
      stage.querySelector('canvas').hidden = true
    })
  }
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue
      seen.add(e.target)
      io.unobserve(e.target)
      if (interacted) start(e.target)
    }
  })
  for (const stage of stages) io.observe(stage)
  const inputs = ['pointerdown', 'pointermove', 'touchstart', 'wheel', 'scroll', 'keydown']
  const wake = () => {
    for (const type of inputs) removeEventListener(type, wake, true)
    interacted = true
    for (const stage of seen) start(stage)
  }
  for (const type of inputs) addEventListener(type, wake, { capture: true, passive: true })
}

async function boot(stage) {
  const [THREE, { OrbitControls }, { GLTFLoader }] = await Promise.all([
    // Naming each export here lets the build drop the parts of three.js the page never uses.
    import('three').then(
      ({
        ACESFilmicToneMapping,
        Box3,
        DirectionalLight,
        Group,
        HemisphereLight,
        PerspectiveCamera,
        Scene,
        Vector3,
        WebGLRenderer,
      }) => ({
        ACESFilmicToneMapping,
        Box3,
        DirectionalLight,
        Group,
        HemisphereLight,
        PerspectiveCamera,
        Scene,
        Vector3,
        WebGLRenderer,
      })
    ),
    import('three/addons/controls/OrbitControls.js'),
    import('three/addons/loaders/GLTFLoader.js'),
  ])
  const canvas = stage.querySelector('canvas')
  const { model } = stage.dataset
  const gltf = await new GLTFLoader().loadAsync(`/models/technology/${model}.glb`)
  canvas.hidden = false

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight(0xdfe6f5, 0x0a0f1c, 1.4))
  const key = new THREE.DirectionalLight(0xffe2cc, 2.6)
  key.position.set(-3, 3, 3)
  const rim = new THREE.DirectionalLight(0x7fa8ff, 1.2)
  rim.position.set(4, 1.5, -3)
  scene.add(key, rim)

  // Centre the model, and lay the rocket on the same slant as its still.
  const box = new THREE.Box3().setFromObject(gltf.scene)
  gltf.scene.position.sub(box.getCenter(new THREE.Vector3()))
  const spin = new THREE.Group()
  spin.add(gltf.scene)
  if (model === 'launch-vehicle') spin.rotation.z = -1.12
  scene.add(spin)
  const size = box.getSize(new THREE.Vector3())
  const reach = Math.max(size.x, size.y, size.z)

  const camera = new THREE.PerspectiveCamera(32, 4 / 3, reach / 100, reach * 20)
  camera.position.set(-0.5, 0.22, 0.85).multiplyScalar(reach * 2)
  const controls = new OrbitControls(camera, canvas)
  controls.enableZoom = false
  controls.enablePan = false
  controls.enableDamping = true
  controls.autoRotate = true
  controls.autoRotateSpeed = 0.6
  controls.minPolarAngle = Math.PI * 0.2
  controls.maxPolarAngle = Math.PI * 0.62
  // A finger moving up or down should still scroll the page.
  canvas.style.touchAction = 'pan-y'
  canvas.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -0.15, ArrowRight: 0.15 }[e.key]
    if (!step) return
    e.preventDefault()
    spin.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), step)
  })

  const resize = () => {
    renderer.setSize(stage.clientWidth, stage.clientHeight, false)
    camera.aspect = stage.clientWidth / stage.clientHeight
    camera.updateProjectionMatrix()
  }
  new ResizeObserver(resize).observe(stage)
  resize()

  let onScreen = true
  const sync = () => {
    renderer.setAnimationLoop(
      onScreen && !document.hidden
        ? () => {
            controls.update()
            renderer.render(scene, camera)
          }
        : null
    )
  }
  new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting
    sync()
  }).observe(stage)
  document.addEventListener('visibilitychange', sync)
  canvas.addEventListener('webglcontextlost', () => {
    renderer.setAnimationLoop(null)
    stage.classList.remove('is-live')
  })

  controls.update()
  renderer.render(scene, camera)
  stage.classList.add('is-live')
  sync()
}
