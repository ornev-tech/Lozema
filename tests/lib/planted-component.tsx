/** Belongs to no page of the library, and `tone` has no words there. library.test.ts proves with it that such a component is found. */
export function PlantedComponent({ plantedTone = 'calm' }: { plantedTone?: 'calm' | 'loud' }) {
  return <p>{plantedTone}</p>;
}
