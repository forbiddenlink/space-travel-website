import { resolve } from 'path'
import { defineConfig } from 'vite'
import { SITE_URL } from './site.config.js'

// Replaces %SITE_URL% in HTML so the live host is defined once in site.config.js.
const siteUrl = () => ({
  name: 'site-url',
  transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%SITE_URL%', SITE_URL) },
})

export default defineConfig({
  build: {
    modulePreload: {
      // technology.html's only module work (the 3D viewer) waits for a visitor interaction, so
      // its <link rel="modulepreload"> tags only compete with the LCP image (~0.1 s, -2 Lighthouse).
      resolveDependencies: (_url, deps, { hostId, hostType }) =>
        hostType === 'html' && hostId.endsWith('technology.html') ? [] : deps,
    },
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        destination: resolve(__dirname, 'destination.html'),
        crew: resolve(__dirname, 'crew.html'),
        technology: resolve(__dirname, 'technology.html'),
        designSystem: resolve(__dirname, 'design-system.html'),
        notFound: resolve(__dirname, '404.html'),
        // Destination sub-pages
        destinationMars: resolve(__dirname, 'destination-mars.html'),
        destinationEuropa: resolve(__dirname, 'destination-europa.html'),
        destinationTitan: resolve(__dirname, 'destination-titan.html'),
        // Crew sub-pages
        crewPilot: resolve(__dirname, 'crew-pilot.html'),
        crewEngineer: resolve(__dirname, 'crew-engineer.html'),
        crewSpecialist: resolve(__dirname, 'crew-specialist.html'),
        // Technology sub-pages
        technologyVehicle: resolve(__dirname, 'technology-vehicle.html'),
        technologySpaceport: resolve(__dirname, 'technology-spaceport.html'),
        technologyCapsule: resolve(__dirname, 'technology-capsule.html'),
      },
    },
  },
  plugins: [siteUrl()],
})
