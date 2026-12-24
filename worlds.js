// Old links pointed at tabs on this page (/destination#mars). Each world now has its own page.
import { WORLD_IDS } from './timetable.js'

const id = location.hash.slice(1).toLowerCase()
if (WORLD_IDS.includes(id)) location.replace(`/destination-${id}`)
