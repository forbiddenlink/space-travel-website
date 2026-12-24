# How the timetable works, and where the facts come from

The company, crew, ship, launch site, fares and tickets are fictional. Everything below is not.

## Positions and distances

`timetable.js` places Earth, Mars, Jupiter and Saturn with the approximate orbital elements that
JPL publishes for 1800 to 2050 ([JPL Solar System Dynamics](https://ssd.jpl.nasa.gov/planets/approx_pos.html)).
It solves Kepler's equation for each planet and takes the straight-line distance from Earth.

- Europa uses Jupiter's position and Titan uses Saturn's. The error is under 0.3%.
- The Moon uses its mean distance, 384,400 km.
- Signal delay is distance divided by the speed of light, one way.

Nine distances were compared with JPL Horizons. They agreed to about 0.1%.

## Departures

A flight follows a Hohmann transfer: half an ellipse that touches Earth's orbit at one end and the
target's orbit at the other. It costs the least energy, so it is slow.

1. Flight time is half the period of that ellipse, from Kepler's third law.
2. The ship arrives on the far side of the Sun from where it left. A window is the day when the
   planet will also be there after the flight time.
3. `nextDeparture` checks each day and returns the one with the smallest miss.

Limits: real missions leave within a few weeks of these dates, because real orbits are tilted and
not quite circular. A test checks the dates against three Mars launches (2011, 2013 and 2020).
The Moon travels with Earth, so it has no window. Its three-day flight is typical of crewed trips.

## Skies and seasons

`sky.js` calculates these.

- Earth's phase from the Moon is the opposite of the Moon's phase from Earth. It counts mean
  29.53-day months from a known new Moon, so it can be about half a day out.
- Mars dust season is southern spring and summer, solar longitude 180 to 360 degrees
  ([Climate of Mars](https://en.wikipedia.org/wiki/Climate_of_Mars)).

## Facts on the pages

| Page | Fact | Source |
| --- | --- | --- |
| Moon | 127 °C in full Sun, about -130 °C in darkness | [NASA Moon facts](https://science.nasa.gov/moon/facts/) |
| Moon | Sunset takes about an hour | The Sun is 0.53° wide and moves 0.51° an hour there |
| Moon | Earth looks almost four times as wide as the Moon | Ratio of the two diameters, 12,742 / 3,474 |
| Mars | 24 h 39 min day | [NASA Mars fact sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/marsfact.html) |
| Mars | -153 to 20 °C, blue sunsets, hazy sky | [NASA Mars facts](https://science.nasa.gov/mars/facts/) |
| Europa | 5.4 Sv a day, -160 °C at the equator, -220 °C at the poles, two to three times Earth's ocean water | [Europa](https://en.wikipedia.org/wiki/Europa_(moon)) |
| Europa | 20 km of ice over 100 km of water | Mid-range estimates; the real figures are unknown |
| Europa | Eclipse of almost three hours | Jupiter's width divided by Europa's orbital speed |
| Europa | Jupiter is 23 times as wide as our Moon | Jupiter's radius and Europa's distance: 12.2° against 0.52° |
| Titan | 15 days 22 hours, -179 °C, air pressure 60% higher than ours, haze hides the surface | [NASA Titan facts](https://science.nasa.gov/saturn/moons/titan/facts/) |
| Titan | Two and a half hours down, damp ground, haze and channels | [Huygens](https://en.wikipedia.org/wiki/Huygens_(spacecraft)) |
| Titan | Slow, large raindrops, 1.6 m/s | [Lorenz, The life, death and afterlife of a raindrop on Titan](https://kar.kent.ac.uk/19865/) |
| Titan | Millimetre-scale ripples | [Ligeia Mare from Cassini](https://sri.com/publication/ocean-space-pubs/surface-of-ligeia-mare-titan-from-cassini-altimeter-and-radiometer-analysis) |
| Ship | 3.4 turns a minute gives Mars weight | Spin gravity at a 30 m radius: 3.8 m/s² |
| Crew | 2 cm/s moves the arrival about 300 km | 0.02 m/s over the remaining 175 days |

Weight on each world is the ratio of surface gravities: 0.165, 0.38, 0.134 and 0.138.

## Pictures

`scripts/art/` renders the worlds and ship in Blender. The Moon, Mars, Earth, Jupiter and Saturn
maps are from [Solar System Scope](https://www.solarsystemscope.com/textures/), CC BY 4.0. The
Europa map is the public-domain Voyager and Galileo mosaic. Titan is painted as haze, because
that is all you would see. The source maps are too large for this repo.
