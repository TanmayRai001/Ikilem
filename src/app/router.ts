import { useEffect, useState } from 'react';

/**
 * Minimal hash router. Routes are intentionally few; the scroll-driven
 * landing → simulation transition will replace the explicit entry link later.
 */
export type Route = '/' | '/profile' | '/simulation' | '/retrospective';
const ROUTES: Route[] = ['/', '/profile', '/simulation', '/retrospective'];

const read = (): Route => {
  // Plain #name hashes (#profile, #simulation); legacy #/name still accepted.
  const name = window.location.hash.replace(/^#\/?/, '');
  const path = name && name !== 'home' ? `/${name}` : '/';
  return (ROUTES as string[]).includes(path) ? (path as Route) : '/';
};

export function navigate(route: Route) {
  if (read() === route) return;
  window.location.hash = route === '/' ? 'home' : route.slice(1);
}

export function useRoute(): Route {
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => {
      setRoute(read());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
