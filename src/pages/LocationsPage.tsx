import { Locations } from './Banners';

/** States & Cities: the list the app's State dropdowns use, plus banner targeting. */
export function LocationsPage() {
  return (
    <>
      <h1 className="page-title">States & Cities</h1>
      <p className="muted page-sub">
        Add, rename, deactivate or delete states. The app's State dropdowns show the active states; deactivate a state to hide it without losing its cities or banners.
      </p>
      <Locations />
    </>
  );
}
