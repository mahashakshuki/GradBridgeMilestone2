import { useEffect, useMemo, useRef, useState } from 'react';
import Globe from 'react-globe.gl';
import { MeshPhongMaterial } from 'three';
import { feature } from 'topojson-client';
import atlas from 'world-atlas/countries-110m.json';

// The atlas has zero-area polygons (one point repeated) that the hexagon library rejects.
const hasArea = ([ring]) => new Set(ring.map(String)).size > 2;
const LAND = feature(atlas, atlas.objects.countries).features.map((country) => (
  country.geometry.type === 'MultiPolygon'
    ? { ...country, geometry: { ...country.geometry, coordinates: country.geometry.coordinates.filter(hasArea) } }
    : country
));
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Rotating globe: one pin per city, with arcs from home to the best matches. */
export default function Globe3D({ home, pins, arcs, focus, onSelect }) {
  const box = useRef(null);
  const globe = useRef(null);
  const [size, setSize] = useState(0);
  const material = useMemo(() => new MeshPhongMaterial({ color: '#111a4a', emissive: '#0b1136', shininess: 12 }), []);
  const select = useRef(onSelect);
  useEffect(() => { select.current = onSelect; }, [onSelect]);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize(Math.round(entry.contentRect.width)));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const ready = () => {
    const controls = globe.current.controls();
    controls.enableZoom = false;
    controls.autoRotate = !calm();
    controls.autoRotateSpeed = 0.6;
    globe.current.pointOfView({ lat: 32, lng: 5, altitude: 1.9 });
  };

  // Turn towards whichever result the visitor is pointing at.
  useEffect(() => {
    const controls = globe.current?.controls();
    if (!controls) return;
    controls.autoRotate = !focus && !calm();
    if (focus) globe.current.pointOfView({ lat: focus.lat, lng: focus.lng, altitude: 1.6 }, calm() ? 0 : 1100);
  }, [focus]);

  const makePin = (pin) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `globe-pin ${pin.best ? 'globe-pin-best' : ''}`;
    button.textContent = pin.label;
    button.title = pin.title;
    button.onclick = () => select.current(pin.id);
    return button;
  };

  return (
    <div ref={box} className="globe-box">
      {size > 0 && (
        <Globe
          ref={globe} width={size} height={size} onGlobeReady={ready}
          backgroundColor="rgba(0,0,0,0)" globeMaterial={material}
          atmosphereColor="#8f7bff" atmosphereAltitude={0.22}
          hexPolygonsData={LAND} hexPolygonResolution={3} hexPolygonMargin={0.4}
          hexPolygonColor={() => 'rgba(127, 224, 255, 0.65)'}
          arcsData={arcs} arcColor={(arc) => ['#7fe0ff', arc.color]} arcStroke={(arc) => arc.stroke}
          arcDashLength={0.45} arcDashGap={0.25} arcDashAnimateTime={calm() ? 0 : 1800} arcAltitudeAutoScale={0.45}
          ringsData={[home]} ringColor={() => '#7fe0ff'} ringMaxRadius={5} ringRepeatPeriod={900}
          htmlElementsData={pins} htmlElement={makePin} htmlAltitude={0.02}
        />
      )}
    </div>
  );
}
