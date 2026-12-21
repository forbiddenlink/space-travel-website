/**
 * Technology 3D models: the launch vehicle, spaceport and capsule as slow-turning
 * models the visitor can drag. Built by blender-pipeline (models/space_travel/kit.py).
 *
 * Progressive enhancement, same pattern as destination-planet.js:
 * - The tab's JPG stays in the layout as the poster. It fades out only after the
 *   first model frame renders, so layout never shifts and the JPG stays the LCP image.
 * - Runs only with WebGL and without prefers-reduced-motion. Otherwise, or if WebGL
 *   or a GLB load fails, the JPGs stay as they are.
 * - three.js and each GLB load lazily: three once the stage is on screen and the visitor
 *   has interacted, each GLB the first time its tab is chosen.
 */
let THREE, OrbitControls, GLTFLoader

const canvas = document.getElementById('tech-canvas')
const stage = canvas?.closest('.tech-stage')
const main = document.querySelector('.grid-container--technology')

const MODELS = {
  'vehicle-image': '/models/technology/launch-vehicle.glb',
  'spaceport-image': '/models/technology/spaceport.glb',
  'capsule-image': '/models/technology/space-capsule.glb',
}

function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')))
  } catch {
    return false
  }
}

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

if (canvas && stage && main && !reduce && hasWebGL()) {
  // Boot once the stage is on screen AND the visitor has interacted (pointer, touch, scroll,
  // key). three.js is ~180 KB gzipped plus shader compile; loading it during page load cost
  // a ~0.9 s long task (4x CPU) and dropped Lighthouse performance. The JPG covers until then.
  let visible = false
  let interacted = false
  let started = false
  const INPUTS = ['pointerdown', 'pointermove', 'touchstart', 'wheel', 'scroll', 'keydown']
  const maybeStart = () => {
    if (started || !visible || !interacted) return
    started = true
    io.disconnect()
    const start = () =>
      boot().catch((err) => {
        console.warn('[tech-model] 3D unavailable, keeping images', err)
        fallback()
      })
    if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 500 })
    else setTimeout(start, 50)
  }
  const onInput = () => {
    for (const type of INPUTS) window.removeEventListener(type, onInput, true)
    interacted = true
    maybeStart()
  }
  for (const type of INPUTS)
    window.addEventListener(type, onInput, { capture: true, passive: true })
  const io = new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting)
    maybeStart()
  })
  io.observe(main.querySelector(':scope > picture:not([hidden])') || main)
}

function fallback() {
  main.classList.remove('has-model')
  stage.hidden = true
}

function selectedId() {
  const tab =
    main.querySelector('[role="tab"][aria-selected="true"]') ||
    main.querySelector('[role="tab"][data-image]')
  return tab ? tab.getAttribute('data-image') : 'vehicle-image'
}

async function boot() {
  THREE = await import('three')
  ;({ OrbitControls } = await import('three/addons/controls/OrbitControls.js'))
  ;({ GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'))

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 5000)

  // sunrise key from the right, cool fill from the void, matching the page's palette
  scene.add(new THREE.HemisphereLight(0xdfe6f5, 0x0a0f1c, 1.4))
  const key = new THREE.DirectionalLight(0xffe2cc, 2.4)
  key.position.set(3, 4, 3)
  scene.add(key)
  const rim = new THREE.DirectionalLight(0xff6a2b, 1.2)
  rim.position.set(-4, 1.5, -3)
  scene.add(rim)

  const controls = new OrbitControls(camera, canvas)
  controls.enableZoom = false
  controls.enablePan = false
  controls.enableDamping = true
  controls.dampingFactor = 0.06
  controls.rotateSpeed = 0.6
  controls.autoRotate = true
  controls.autoRotateSpeed = 0.6
  controls.minPolarAngle = Math.PI * 0.2
  controls.maxPolarAngle = Math.PI * 0.62

  const loader = new GLTFLoader()
  const cache = new Map() // id -> Promise<Object3D>
  let current = null
  let shown = null
  let framed = false

  function load(id) {
    if (!cache.has(id)) {
      cache.set(
        id,
        loader.loadAsync(MODELS[id]).then((gltf) => {
          const root = gltf.scene
          // centre on the vertical axis, sit the base on y = 0
          const box = new THREE.Box3().setFromObject(root)
          const c = box.getCenter(new THREE.Vector3())
          root.position.set(-c.x, -box.min.y, -c.z)
          const g = new THREE.Group()
          g.add(root)
          const size = box.getSize(new THREE.Vector3())
          g.userData.height = size.y
          g.userData.radius = Math.hypot(size.x, size.z) / 2
          return g
        })
      )
    }
    return cache.get(id)
  }

  function frame(model) {
    const aspect = camera.aspect
    const h = model.userData.height
    const r = model.userData.radius
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const dist = Math.max(h / 2 / tan, r / (tan * aspect)) * 1.18 + r
    controls.target.set(0, h / 2, 0)
    // keep the visitor's current viewing angle across tab changes; start front-right, slightly up
    const dir = framed
      ? camera.position.clone().sub(controls.target)
      : new THREE.Vector3(0.55, 0.18, 1)
    framed = true
    camera.position.copy(controls.target).add(dir.normalize().multiplyScalar(dist))
    camera.near = dist / 100
    camera.far = dist * 10
    camera.updateProjectionMatrix()
    controls.update()
  }

  async function show(id) {
    if (!MODELS[id]) return
    current = id
    const model = await load(id)
    if (current !== id) return // a newer tab won the race
    if (shown) scene.remove(shown)
    shown = model
    scene.add(model)
    frame(model)
    renderer.render(scene, camera)
    // first frame is on screen: the 3D view takes over from the JPG poster
    main.classList.add('has-model')
  }

  main.querySelectorAll('[role="tab"][data-image]').forEach((tab) => {
    tab.addEventListener('click', () => {
      const id = tab.getAttribute('data-image')
      resize() // tabs.js has already swapped which picture is visible
      if (id !== current)
        show(id).catch((err) => {
          console.warn('[tech-model] load failed, keeping images', err)
          fallback()
        })
    })
  })

  // The stage shares the grid cell with the pictures, but the visible picture is smaller than
  // the cell and its size differs per tab, so pin the stage to that picture's box.
  function place() {
    const pic = main.querySelector(':scope > picture:not([hidden])')
    if (!pic) return
    stage.style.margin = '0'
    const s = stage.getBoundingClientRect()
    const p = pic.getBoundingClientRect()
    stage.style.marginLeft = `${p.left - s.left}px`
    stage.style.marginTop = `${p.top - s.top}px`
    stage.style.width = `${p.width}px`
    stage.style.height = `${p.height}px`
  }

  function resize() {
    place()
    const w = stage.clientWidth
    const h = stage.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    if (shown) frame(shown)
    else camera.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(main)
  for (const pic of main.querySelectorAll(':scope > picture')) ro.observe(pic)
  resize()

  // render loop runs only while the stage is on screen and the tab is visible
  let raf = 0
  let running = false
  let onScreen = true
  const loop = () => {
    if (!running) return
    controls.update()
    renderer.render(scene, camera)
    raf = requestAnimationFrame(loop)
  }
  const sync = () => {
    const want = onScreen && !document.hidden
    if (want && !running) {
      running = true
      raf = requestAnimationFrame(loop)
    } else if (!want && running) {
      running = false
      cancelAnimationFrame(raf)
    }
  }
  const vis = new IntersectionObserver((entries) => {
    onScreen = entries.some((e) => e.isIntersecting)
    sync()
  })
  vis.observe(main)
  document.addEventListener('visibilitychange', sync)

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    running = false
    cancelAnimationFrame(raf)
    fallback()
  })

  await show(selectedId())
  sync()

  window.addEventListener(
    'pagehide',
    () => {
      running = false
      cancelAnimationFrame(raf)
      ro.disconnect()
      vis.disconnect()
      controls.dispose()
      for (const p of cache.values()) {
        p.then((g) =>
          g.traverse((o) => {
            if (o.geometry) o.geometry.dispose()
            if (o.material) o.material.dispose()
          })
        ).catch(() => {})
      }
      renderer.dispose()
    },
    { once: true }
  )
}
