import type { Route } from '../lib/router';
import { Brand, NavList, ServerSelect } from './Navigation';

export function Sidebar({ route }: { route: Route }) {
  return (
    <aside className="hidden w-60 shrink-0 flex-col md:flex">
      <div className="space-y-3.5 px-3.5 pb-4 pt-5">
        <Brand />
        <ServerSelect />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        <NavList route={route} />
      </div>
    </aside>
  );
}
